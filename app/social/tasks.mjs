// Arvela Social — Görevler (0.15): liste, pano, takvim, görev paneli, yorum, dosya, hatırlatma ve günlük özet.
// Türev Hub ve Türev Performans'taki görev modelinin uyarlamasıdır. Onaylayıcı (müşteri) görevleri görmez.
import { route, send, redirect, need, needUsable, audit } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout } from './ui.mjs';
import { esc, nn, int, clip, HttpError, fmtDateTime, fromLocalInput, imageType, dayKey } from './lib.mjs';
import { titleOf, withDone } from './galeri.mjs';
import { mailHtml, sendMail } from './notify.mjs';
import { STATUS, PRIO, OPEN, TABS, FILES, isOpen, tabsFor, dueInfo, canEdit, canDelete, pageBack, refOf, pageLabel, parseSteps, snoozed, moveDay, changes } from './tasks-core.mjs';
import { members, getTask, listTasks, counts, load, alerts, setPeople, hist } from './tasks-data.mjs';
import * as V from './tasks-view.mjs';

const get = async (ctx, id) => { need(ctx, 'owner', 'editor'); const t = await getTask(ctx, id); if (!t) throw new HttpError(404, 'Görev bulunamadı ya da görme yetkiniz yok.'); return t; };
const getEdit = async (ctx, id) => { needUsable(ctx); const t = await get(ctx, id); if (!canEdit(t, ctx.user)) throw new HttpError(403, 'İzlediğiniz görevi yalnız sorumlusu ya da veren değiştirebilir.'); return t; };
const panelHtml = (title, body) => `<div class="pan-h"><h2 id="pan-h" tabindex="-1">${esc(title)}</h2><button type="button" class="pan-x" data-pan-close aria-label="Kapat">✕</button></div><div class="pan-b">${body}</div>`;
const sendPanel = (res, title, body) => send(res, 200, panelHtml(title, body), 'text/html; charset=utf-8', { 'X-Panel': '1', 'Cache-Control': 'no-store' });
async function showPanel(ctx, res, id, back) { const t = await get(ctx, id); sendPanel(res, t.title, V.detail(ctx, t, { ...await parts(ctx, t), back, panel: true })); }
async function parts(ctx, t) {
  const [users, comments, files, history] = await Promise.all([members(ctx), all('SELECT author, body, created_at FROM task_comments WHERE task_id=$1 ORDER BY id LIMIT 200', [t.id]), all('SELECT id, name, size FROM task_files WHERE task_id=$1 ORDER BY id', [t.id]),
    ctx.user.role === 'owner' ? all('SELECT * FROM task_history WHERE task_id=$1 AND workspace_id=$2 ORDER BY id DESC LIMIT 60', [t.id, ctx.ws.id]) : []]);
  return { users, comments, files, history };
}
// İşlem panelden geldiyse panelin yeni hâli, sayfadan geldiyse kısa bildirimle geri dönüş
const finish = (ctx, res, id, code) => ctx.req.headers['x-panel'] === '1' ? showPanel(ctx, res, id, pageBack(ctx.body.back)) : redirect(res, withDone(pageBack(ctx.body.back), code));

// Görevin bağlandığı kayıt: adres sunucuda çözülür, başka çalışma alanının kaydına bağlanamaz
async function resolveRef(ctx, path) {
  const r = refOf(path); if (!r) return null;
  if (r.type === 'gonderi') { const p = await one('SELECT id, title, caption, brand_id FROM posts WHERE id=$1 AND workspace_id=$2', [r.id, ctx.ws.id]); return p && { ...r, label: titleOf(p, 80), brand_id: p.brand_id }; }
  if (r.type === 'marka') { const b = (ctx.brands || []).find(x => x.id === r.id); return b && { ...r, label: b.name, brand_id: b.id }; }
  return { ...r, label: pageLabel(r.path), brand_id: ctx.brand?.id || null };
}
const pickPeople = (ctx, users, cur = []) => { const ok = new Set([...users.map(u => u.id), ...cur]); const x = [...new Set([].concat(ctx.body.kisi ?? []).map(int))].filter(i => ok.has(i)); return x.length ? x : cur.length ? cur : [users.find(u => u.id === ctx.user.id)?.id || users[0]?.id].filter(Boolean); };
const when = (v, label) => { if (!v) return null; const d = fromLocalInput(v); if (!d || Number.isNaN(+d)) throw new HttpError(400, `${label} geçersiz.`); return d; };
function readFields(ctx) {
  const b = ctx.body; const title = clip(nn(b.title), 250); if (!title) throw new HttpError(400, 'Görev başlığı gerekli.'); const brand = int(b.brand_id);
  return { title, notes: clip(nn(b.notes), 20000), priority: Object.hasOwn(PRIO, String(b.priority)) ? b.priority : 'normal', due_at: when(b.due_at, 'Son tarih'), remind_at: when(b.remind_at, 'Hatırlatma zamanı'),
    ...('brand_id' in b ? { brand_id: (ctx.brands || []).some(x => x.id === brand) ? brand : null } : {}) };
}
async function checkFiles(ctx, have = 0) { const f = (ctx.files || []).filter(x => x.field === 'files'); if (have + f.length > 30 || f.length > FILES.count) throw new HttpError(400, `Bir seferde en çok ${FILES.count}, görevde en çok 30 dosya olabilir.`);
  if (f.length) { const used = (await one('SELECT COALESCE(sum(x.size),0)::float n FROM task_files x JOIN tasks t ON t.id=x.task_id WHERE t.workspace_id=$1', [ctx.ws.id])).n; if (used + f.reduce((a, x) => a + x.data.length, 0) > FILES.totalMb * 1048576) throw new HttpError(400, `Görev dosyaları için ${FILES.totalMb} MB alanınız doldu. Eski dosyaları silin.`); }
  return f; }
async function saveFiles(ctx, t, files) {
  for (const x of files) await q('INSERT INTO task_files (task_id, user_id, name, mime, size, bytes) VALUES ($1,$2,$3,$4,$5,$6)', [t.id, ctx.user.id, clip(String(x.name).replace(/[\u0000-\u001f\\/]/g, '_'), 160) || 'dosya', imageType(x.data), x.data.length, x.data]);
  if (files.length) await hist(t, ctx.user, 'dosya', { neu: files.map(x => x.name).join(', ') });
}

// ---------- Bildirimler: yalnız hâlâ görevi görebilen, e-postası açık ekip üyeleri ----------
const mailTo = (wsId, ids, exceptId = 0) => all(`SELECT id, email, name FROM users WHERE workspace_id=$1 AND active AND NOT mail_off AND role IN ('owner','editor') AND id = ANY($2::int[]) AND id<>$3`, [wsId, ids.filter(Boolean), exceptId || 0]);
async function tell(t, ids, exceptId, subject, title, lines) {
  try { for (const u of await mailTo(t.workspace_id, [...new Set(ids)], exceptId)) await sendMail(u.email, subject, mailHtml(title, lines, ['Görevi aç', `/gorev/${t.id}`]), 'gorev'); } catch (e) { console.error('görev bildirimi:', e.message); }
}
const dueLine = (t) => t.due_at ? `Son tarih: ${fmtDateTime(t.due_at)}` : '';
const assigned = (ctx, t, ids) => tell(t, ids, ctx.user.id, `Yeni görev: ${t.title}`, `${ctx.user.name} size bir görev verdi`, [t.title, dueLine(t), t.priority !== 'normal' ? `Öncelik: ${PRIO[t.priority][0]}` : '', t.ref_label ? `Bağlı olduğu yer: ${t.ref_label}` : '', clip(t.notes, 500)]);
const people = (t, role) => (t.people || []).filter(p => !role || p.role === role).map(p => p.id);

export async function setStatus(ctx, t, st, note) {
  if (!Object.hasOwn(STATUS, String(st))) throw new HttpError(400, 'Durum geçersiz.');
  const wait = st === 'bekliyor' ? clip(nn(note), 200) ?? t.wait_note : null; if (st === t.status && wait === t.wait_note) return;
  await q(`UPDATE tasks SET status=$1, wait_note=$2, done_at=CASE WHEN $3 THEN NULL WHEN status=$1 THEN done_at ELSE now() END, done_by=CASE WHEN $3 THEN NULL ELSE $4::int END, updated_at=now() WHERE id=$5`, [st, wait, OPEN.includes(st), ctx.user.id, t.id]);
  await hist(t, ctx.user, 'durum', { old: STATUS[t.status][0], neu: STATUS[st][0] + (wait ? `: ${wait}` : '') });
  if (st === 'bitti' && t.status !== 'bitti') tell(t, [t.created_by, ...people(t, 'izleyen')], ctx.user.id, `Tamamlandı: ${t.title}`, `${ctx.user.name} görevi tamamladı`, [t.title, t.ref_label ? `Bağlı olduğu yer: ${t.ref_label}` : '']);
}
async function setDue(ctx, t, d, action) {
  if (!d) throw new HttpError(400, 'Tarih geçersiz.');
  await q('UPDATE tasks SET due_at=$1, overdue_at=NULL, updated_at=now() WHERE id=$2', [d, t.id]); await hist(t, ctx.user, action, { field: 'Son tarih', old: t.due_at ? fmtDateTime(t.due_at) : null, neu: fmtDateTime(d) });
}

export function register() {
  // ---------- Görevler sayfası ----------
  route('GET', '/gorevler', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); const s = ctx.url.searchParams; const owner = ctx.user.role === 'owner';
    const [users, n] = await Promise.all([members(ctx), counts(ctx)]); const team = users.length > 1; const ok = tabsFor({ owner, team }).map(t => t[0]);
    const g = ok.includes(s.get('g')) ? s.get('g') : team ? 'bana' : 'hepsi'; const v = ['pano', 'takvim'].includes(s.get('v')) && g !== 'gecmis' ? s.get('v') : 'liste';
    const f = { q: clip(nn(s.get('q')), 80), kisi: int(s.get('kisi')), oncelik: Object.hasOwn(PRIO, s.get('oncelik') || '') ? s.get('oncelik') : null, marka: int(s.get('marka')), durum: OPEN.includes(s.get('durum')) ? s.get('durum') : null };
    const link = (o) => { const p = new URLSearchParams(); for (const [k, x] of Object.entries({ g, v: v === 'liste' ? '' : v, ...f, ...o })) if (x) p.set(k, x); return '/gorevler?' + p; };
    const back = ctx.url.pathname + ctx.url.search; const nf = [f.kisi, f.oncelik, f.marka, f.durum, f.q].filter(Boolean).length; const month = /^20\d{2}-(0[1-9]|1[0-2])$/.test(s.get('ay') || '') ? s.get('ay') : dayKey(new Date()).slice(0, 7);
    let body;
    if (g === 'gecmis') { const h = await all('SELECT * FROM task_history WHERE workspace_id=$1 ORDER BY id DESC LIMIT 150', [ctx.ws.id]); body = h.length ? `<section class="card">${V.historyList(h, true)}</section>` : V.empty('📜', 'Henüz kayıt yok', 'Görevler değiştikçe burada görünür.', false); }
    else if (v === 'takvim') {
      const first = new Date(month + '-01T00:00:00Z'); const start = new Date(first - ((first.getUTCDay() + 6) % 7) * 864e5); const next = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1)); const weeks = Math.ceil((next - start) / 6048e5);
      const days = Array.from({ length: weeks * 7 }, (_, i) => new Date(+start + i * 864e5).toISOString().slice(0, 10)); const shift = (k) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + k, 1)).toISOString().slice(0, 7);
      const list = await listTasks(ctx, g, { ...f, from: `${days[0]}T00:00:00+03:00`, to: new Date(Date.parse(days.at(-1) + 'T00:00:00+03:00') + 864e5).toISOString() }, 500);
      body = `<div class="row tc-n"><a class="btn ghost sm" href="${esc(link({ ay: shift(-1) }))}" aria-label="Önceki ay">‹</a><h2>${first.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2><a class="btn ghost sm" href="${esc(link({ ay: shift(1) }))}" aria-label="Sonraki ay">›</a></div>${list.length ? '' : '<p class="muted">Bu ay için tarihli görev yok.</p>'}${V.calendar(ctx, list, days, month)}`;
    } else {
      let list = await listTasks(ctx, g, f);
      if (v === 'pano' && g !== 'tamam') list = [...list, ...(await listTasks(ctx, 'tamam', { ...f, durum: null, kisi: g === 'bana' ? ctx.user.id : f.kisi }, 60)).filter(t => t.status === 'bitti' && new Date() - new Date(t.done_at) < 7 * 864e5)];
      body = v === 'pano' ? V.board(ctx, list) : list.length ? `<section class="card">${V.rows(ctx, list, back)}</section>${list.length === 200 ? '<p class="muted">İlk 200 görev gösteriliyor. Daraltmak için süzün.</p>' : ''}`
        : nf ? V.empty('🔎', 'Bu süzgeçle görev bulunamadı', 'Süzgeçleri temizleyip yeniden bakın.', false) : g === 'geciken' ? V.empty('🎉', 'Geciken görev yok', 'Her şey zamanında gidiyor.', false) : g === 'tamam' ? V.empty('✅', 'Henüz biten görev yok', 'Bitirdiğiniz görevler burada toplanır.', false)
        : V.empty('📋', g === 'bana' ? 'Size atanan açık görev yok' : 'Açık görev yok', 'Unutulmasını istemediğiniz işi yazın, kişi ve tarih verin; zamanı gelince hatırlatırız.');
    }
    const kpi = (num, label, href, tone = '') => `<a href="${href}" class="${num ? tone : ''}"><b>${num}</b><span>${label}</span></a>`; const mine = team ? `&kisi=${ctx.user.id}` : ''; const lateBulk = g === 'geciken' && n.geciken > 1 && ctx.lim.usable;
    const sel = (name, label, map, cur) => `<label>${label}<select name="${name}"><option value="">Hepsi</option>${map.map(([k, l]) => `<option value="${k}"${String(cur) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    const ld = owner && team && g === 'hepsi' && v === 'liste' ? await load(ctx) : null;
    send(res, 200, layout(ctx, 'Görevler', `<div class="page-head"><div><h1>Görevler</h1><p>${n.geciken ? `<b>${n.geciken} göreviniz</b> gecikti` : n.bugun ? `<b>${n.bugun} göreviniz</b> bugün bitmeli` : n.acik ? `${n.acik} açık göreviniz var, geciken yok` : 'Açık göreviniz yok'}.</p></div>${ctx.lim.usable ? '<a class="btn gold" href="/gorev/yeni" data-panel>+ Görev ekle</a>' : ''}</div>
<nav class="tk-k" aria-label="Görev özeti">${kpi(n.acik, 'Açık görevim', team ? '/gorevler?g=bana' : '/gorevler?g=hepsi')}${kpi(n.geciken, 'Geciken', `/gorevler?g=geciken${mine}`, 'red')}${kpi(n.bugun, 'Bugün bitmeli', `/gorevler?g=bugun${mine}`, 'gold')}${team ? kpi(n.verdigim, 'Verdiğim', '/gorevler?g=verdigim') : ''}${kpi(n.bitti, '7 günde bitirdiğim', `/gorevler?g=tamam${mine}`)}</nav>
${V.tabs(ctx, g, team, { bana: n.acik, verdigim: n.verdigim })}
${g === 'gecmis' ? '' : `<div class="tk-bar2"><div class="seg" role="group" aria-label="Görünüm">${[['liste', 'Liste'], ['pano', 'Pano'], ['takvim', 'Takvim']].map(([k, l]) => `<a href="${esc(link({ v: k === 'liste' ? '' : k }))}"${k === v ? ' class="on" aria-current="true"' : ''}>${l}</a>`).join('')}</div>
<details class="tk-f"${nf ? ' open' : ''}><summary class="btn ghost sm">Süz${nf ? ` (${nf})` : ''}</summary><form method="get" action="/gorevler"><input type="hidden" name="g" value="${g}">${v === 'liste' ? '' : `<input type="hidden" name="v" value="${v}">`}<label>Ara<input name="q" maxlength="80" value="${esc(f.q || '')}"></label>${team && g !== 'bana' ? sel('kisi', 'Sorumlu', users.map(u => [u.id, u.name]), f.kisi) : ''}${sel('oncelik', 'Öncelik', Object.entries(PRIO).map(([k, p]) => [k, `${p[1]} ${p[0]}`]), f.oncelik)}${g === 'tamam' ? '' : sel('durum', 'Durum', OPEN.map(k => [k, `${STATUS[k][1]} ${STATUS[k][0]}`]), f.durum)}${ctx.brands.length > 1 ? sel('marka', 'Marka', ctx.brands.map(b => [b.id, b.name]), f.marka) : ''}<button>Uygula</button>${nf ? `<a href="/gorevler?g=${g}${v === 'liste' ? '' : `&v=${v}`}">Temizle</a>` : ''}</form></details>
${lateBulk ? `<form method="post" action="/gorevler/tasi" data-confirm="Gecikmiş ${n.geciken} göreviniz yarın 10:00'a taşınsın mı?">${V.hidden(ctx, back)}<button class="ghost sm">⏭️ Gecikenlerimi yarına al</button></form>` : ''}</div>`}
${body}${ld ? V.teamLoad(ld) : ''}`, '/gorevler'));
  });
  route('GET', '/gorevler/uyari', async (ctx, res) => { const kapali = new Set(String(ctx.url.searchParams.get('kapali') || '').split(',')); const key = (t) => `${t.id}|${t.due_at ? +new Date(t.due_at) : ''}|${t.remind_at ? +new Date(t.remind_at) : ''}`;
    const x = ctx.user.role === 'approver' ? [] : (await alerts(ctx)).filter(t => !kapali.has(key(t))); send(res, 200, x.length ? V.alertCard(ctx, x[0], x.length - 1) : '', 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' }); });
  route('POST', '/gorevler/tasi', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const d = moveDay(new Date('2000-01-01T10:00:00+03:00'), dayKey(Date.now() + 864e5));
    for (const t of await listTasks(ctx, 'geciken', { kisi: ctx.user.id })) await setDue(ctx, t, d, 'ertele'); redirect(res, withDone(pageBack(ctx.body.back), 'ertelendi'));
  });

  // ---------- Ekleme: her sayfadan (Ctrl+G), açık sayfaya bağlanır ----------
  const formData = async (ctx, from) => { need(ctx, 'owner', 'editor'); needUsable(ctx); const back = pageBack(from); const users = await members(ctx); return { ref: await resolveRef(ctx, back), back, users, me: users.find(u => u.id === ctx.user.id)?.id || users[0]?.id }; };
  route('GET', '/gorev/yeni/panel', async (ctx, res) => sendPanel(res, 'Yeni görev', V.newForm(ctx, await formData(ctx, ctx.url.searchParams.get('back')))));
  route('GET', '/gorev/yeni', async (ctx, res) => send(res, 200, layout(ctx, 'Yeni görev', `<div class="page-head"><h1>Yeni görev</h1></div><div class="card" style="max-width:640px">${V.newForm(ctx, await formData(ctx, ctx.url.searchParams.get('back')))}</div>`, '/gorevler')));
  for (const tail of ['', '/panel']) route('GET', '/gonderi/:id/gorev' + tail, async (ctx, res, p) => { // gönderi panelinden: görev gönderiye bağlanır
    const d = await formData(ctx, `/gonderi/${p.id}`); if (tail) d.back = pageBack(ctx.url.searchParams.get('back'), d.back); const body = V.newForm(ctx, d); return tail ? sendPanel(res, 'Yeni görev', body) : send(res, 200, layout(ctx, 'Yeni görev', `<div class="page-head"><h1>Yeni görev</h1></div><div class="card" style="max-width:640px">${body}</div>`, '/gorevler')); });
  route('POST', '/gorev/yeni', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const f = readFields(ctx); const files = await checkFiles(ctx); const ids = pickPeople(ctx, await members(ctx)); const ref = ctx.body.bagla === '1' ? await resolveRef(ctx, ctx.body.ref) : null;
    const t = await one(`INSERT INTO tasks (workspace_id, brand_id, title, notes, priority, due_at, remind_at, ref_type, ref_id, ref_url, ref_label, checklist, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [ctx.ws.id, ref?.brand_id || ('brand_id' in f ? f.brand_id : ctx.brand?.id || null), f.title, f.notes, f.priority, f.due_at, f.remind_at, ref?.type || null, ref?.id || null, ref?.path || null, ref?.label || null, JSON.stringify(parseSteps(ctx.body.checklist)), ctx.user.id]);
    await setPeople(t.id, 'sorumlu', ids); await hist(t, ctx.user, 'ekle'); await saveFiles(ctx, t, files); assigned(ctx, t, ids); redirect(res, withDone(pageBack(ctx.body.back), 'gorevEklendi'));
  });

  // ---------- Görev ----------
  route('GET', '/gorev/:id/panel', async (ctx, res, p) => showPanel(ctx, res, p.id, pageBack(ctx.url.searchParams.get('back'))));
  route('GET', '/gorev/:id', async (ctx, res, p) => { const t = await get(ctx, p.id); send(res, 200, layout(ctx, t.title, `<div class="page-head"><div><p style="margin:0"><a href="/gorevler">Görevler</a></p><h1>${esc(t.title)}</h1><p>${STATUS[t.status][1]} ${STATUS[t.status][0]} · ${esc(dueInfo(t)[0])}</p></div></div>${V.detail(ctx, t, { ...await parts(ctx, t), back: `/gorev/${t.id}`, panel: false })}`, '/gorevler')); });
  route('POST', '/gorev/:id', async (ctx, res, p) => {
    const t = await getEdit(ctx, p.id); const f = readFields(ctx); const cur = people(t, 'sorumlu'); const users = await members(ctx); const ids = users.length > 1 ? pickPeople(ctx, users, cur) : cur; const ch = changes(t, f); const same = (a, b) => (a ? +new Date(a) : 0) === (b ? +new Date(b) : 0);
    await q(`UPDATE tasks SET title=$1, notes=$2, priority=$3, due_at=$4, remind_at=$5, brand_id=$6, overdue_at=CASE WHEN $7 THEN overdue_at END, reminded_at=CASE WHEN $8 THEN reminded_at END, updated_at=now() WHERE id=$9`,
      [f.title, f.notes, f.priority, f.due_at, f.remind_at, 'brand_id' in f ? f.brand_id : t.brand_id, same(t.due_at, f.due_at), same(t.remind_at, f.remind_at), t.id]);
    for (const [k, a, b] of ch) await hist(t, ctx.user, 'alan', { field: k, old: a, neu: b });
    const added = ids.filter(i => !cur.includes(i)); if (added.length || ids.length !== cur.length) { await setPeople(t.id, 'sorumlu', ids); const nm = (l) => (t.people || []).concat(users).filter((u, i, a) => l.includes(u.id) && a.findIndex(z => z.id === u.id) === i).map(u => u.name).join(', '); await hist(t, ctx.user, 'kisi', { old: nm(cur), neu: nm(ids) }); assigned(ctx, { ...t, ...f }, added); }
    redirect(res, withDone(pageBack(ctx.body.back), 'kaydet'));
  });
  route('POST', '/gorev/:id/durum', async (ctx, res, p) => { const t = await getEdit(ctx, p.id); const st = ctx.body.durum; await setStatus(ctx, t, st, ctx.body.neden); await finish(ctx, res, t.id, st === 'bitti' ? 'gorevBitti' : 'gorevDurum'); });
  route('POST', '/gorev/:id/ertele', async (ctx, res, p) => { const t = await getEdit(ctx, p.id); if (!isOpen(t)) throw new HttpError(400, 'Kapalı görev ertelenmez.'); await setDue(ctx, t, snoozed(t.due_at, int(ctx.body.saat)), 'ertele'); await finish(ctx, res, t.id, 'ertelendi'); });
  route('POST', '/gorev/:id/tasi', async (ctx, res, p) => { // pano ve takvimde sürükle-bırak
    const t = await getEdit(ctx, p.id); if (ctx.body.durum) await setStatus(ctx, t, ctx.body.durum); else await setDue(ctx, t, moveDay(t.due_at, ctx.body.gun), 'alan'); send(res, 200, '{"ok":true}', 'application/json'); });
  route('POST', '/gorev/:id/kontrol', async (ctx, res, p) => {
    const t = await getEdit(ctx, p.id); const list = [...(t.checklist || [])]; const i = int(ctx.body.i); const yeni = clip(nn(ctx.body.yeni), 200);
    if (yeni) { if (list.length >= 40) throw new HttpError(400, 'En çok 40 adım eklenebilir.'); list.push({ t: yeni, d: 0 }); }
    else if (!list[i] || list[i].t !== String(ctx.body.t ?? '')) throw new HttpError(409, 'Liste bu arada değişti. Sayfayı yenileyin.');
    else if (ctx.body.is === 'sil') list.splice(i, 1); else list[i] = { ...list[i], d: list[i].d ? 0 : 1 };
    // Aynı anda iki kişi değiştirirse ikincisi öncekini ezmez
    if (!await one('UPDATE tasks SET checklist=$1, updated_at=now() WHERE id=$2 AND checklist=$3::jsonb RETURNING id', [JSON.stringify(list), t.id, JSON.stringify(t.checklist || [])])) throw new HttpError(409, 'Liste bu arada değişti. Sayfayı yenileyin.'); await hist(t, ctx.user, 'kontrol', yeni ? { neu: yeni } : ctx.body.is === 'sil' ? { old: ctx.body.t } : { neu: `${list[i].d ? '✓' : '↩'} ${ctx.body.t}` });
    await finish(ctx, res, t.id, 'kaydet');
  });
  route('POST', '/gorev/:id/yorum', async (ctx, res, p) => {
    needUsable(ctx); const t = await get(ctx, p.id); const body = clip(nn(ctx.body.body), 5000); const files = await checkFiles(ctx, t.nfile); if (!body && !files.length) throw new HttpError(400, 'Yorum ya da dosya ekleyin.');
    await saveFiles(ctx, t, files);
    if (body) { await q('INSERT INTO task_comments (task_id, user_id, author, body) VALUES ($1,$2,$3,$4)', [t.id, ctx.user.id, ctx.user.name, body]); await hist(t, ctx.user, 'yorum', { neu: clip(body, 200) }); tell(t, [t.created_by, ...people(t)], ctx.user.id, `Yorum: ${t.title}`, `${ctx.user.name} göreve yorum yazdı`, [t.title, clip(body, 800)]); }
    await finish(ctx, res, t.id, 'kaydet');
  });
  route('POST', '/gorev/:id/izle', async (ctx, res, p) => {
    needUsable(ctx); const t = await get(ctx, p.id); const on = people(t, 'izleyen').includes(ctx.user.id);
    await q(on ? `DELETE FROM task_people WHERE task_id=$1 AND user_id=$2 AND role='izleyen'` : `INSERT INTO task_people (task_id, user_id, role) VALUES ($1,$2,'izleyen') ON CONFLICT DO NOTHING`, [t.id, ctx.user.id]);
    if (on && !await getTask(ctx, t.id)) return ctx.req.headers['x-panel'] === '1' ? sendPanel(res, 'İzleme bırakıldı', '<p>Bu görevi artık görmüyorsunuz.</p>') : redirect(res, '/gorevler'); // yalnız izleyen kişi bırakınca görev kapsamından çıkar
    await finish(ctx, res, t.id, 'kaydet');
  });
  route('GET', '/gorev/:id/dosya/:fid', async (ctx, res, p) => {
    const t = await get(ctx, p.id); const x = await one('SELECT name, mime, bytes FROM task_files WHERE id=$1 AND task_id=$2', [p.fid, t.id]); if (!x) throw new HttpError(404, 'Dosya bulunamadı.');
    // Yalnız içeriği doğrulanmış görseller tarayıcıda açılır; diğerleri indirilir
    send(res, 200, x.bytes, x.mime || 'application/octet-stream', { 'Content-Disposition': `${x.mime ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(x.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`, 'Cache-Control': 'private, no-store' });
  });
  route('POST', '/gorev/:id/dosya/:fid/sil', async (ctx, res, p) => { const t = await getEdit(ctx, p.id); const x = await one('DELETE FROM task_files WHERE id=$1 AND task_id=$2 RETURNING name', [p.fid, t.id]); if (x) await hist(t, ctx.user, 'dosya', { old: x.name }); await finish(ctx, res, t.id, 'kaydet'); });
  route('POST', '/gorev/:id/sil', async (ctx, res, p) => {
    needUsable(ctx); const t = await get(ctx, p.id); if (!canDelete(t, ctx.user)) throw new HttpError(403, 'Görevi yalnız veren kişi ya da hesap sahibi silebilir.');
    await hist(t, ctx.user, 'sil', { old: t.title }); await q('DELETE FROM tasks WHERE id=$1 AND workspace_id=$2', [t.id, ctx.ws.id]); await audit(ctx, 'task.delete', { id: t.id });
    const b = pageBack(ctx.body.back); redirect(res, withDone(b.startsWith('/gorev/') ? '/gorevler' : b, 'gorevSilindi'));
  });
}

// ---------- Zamanlı işler (notify.mjs zamanlayıcısı): her hatırlatma ve gecikme bir kez, özet günde bir kez ----------
export async function tasksDue(now = new Date()) {
  const T = now.toISOString(); const LIVE = `status = ANY($2) AND workspace_id IN (SELECT id FROM workspaces WHERE status<>'askida')`; const box = new Map(); let n = 0;
  const collect = async (t, action, label, extra = []) => { await hist(t, null, action); n++;
    const ids = (await all(`SELECT user_id FROM task_people WHERE task_id=$1 AND role='sorumlu'`, [t.id])).map(x => x.user_id);
    for (const u of await mailTo(t.workspace_id, [...new Set([...ids, ...extra])])) { const b = box.get(u.id) || { u, items: [] }; b.items.push([label, t]); box.set(u.id, b); } };
  for (const t of await all(`UPDATE tasks SET reminded_at=$1 WHERE remind_at <= $1 AND reminded_at IS NULL AND ${LIVE} RETURNING *`, [T, OPEN])) await collect(t, 'hatirlat', 'Hatırlatma');
  for (const t of await all(`UPDATE tasks SET overdue_at=$1 WHERE due_at <= $1 AND overdue_at IS NULL AND ${LIVE} RETURNING *`, [T, OPEN])) await collect(t, 'gecikti', 'Süresi doldu', [t.created_by]);
  // Kişi başına tek e-posta: aynı anda dolan görevler bir arada gider, ortak e-posta sınırı tükenmez
  for (const { u, items } of box.values()) { const [label, t] = items[0]; const many = items.length > 1;
    await sendMail(u.email, many ? `${items.length} göreviniz ilgi bekliyor` : `${label}: ${t.title}`, mailHtml(many ? 'Görevleriniz ilgi bekliyor' : label === 'Hatırlatma' ? 'Görev hatırlatması' : 'Görevin son tarihi geçti', items.slice(0, 30).map(([l, x]) => `${l}: ${x.title}${x.due_at ? ` (${fmtDateTime(x.due_at)})` : ''}`), many ? ['Görevlerimi aç', '/gorevler'] : ['Görevi aç', `/gorev/${t.id}`]), 'gorev'); }
  return n;
}
// Günlük özet: 08:30–12:00 arası, bugün biten ya da gecikmiş görevi olana
export async function tasksDigest(now = new Date()) {
  const ist = new Date(+now + 3 * 3600e3); const m = ist.getUTCHours() * 60 + ist.getUTCMinutes(); if (m < 510 || m >= 720) return 0; const day = ist.toISOString().slice(0, 10); let n = 0;
  const who = await all(`UPDATE users u SET task_digest=$1::date WHERE u.active AND NOT u.mail_off AND u.role IN ('owner','editor') AND (u.task_digest IS NULL OR u.task_digest < $1::date) AND EXISTS (SELECT 1 FROM tasks t JOIN task_people p ON p.task_id=t.id AND p.user_id=u.id AND p.role='sorumlu' JOIN workspaces w ON w.id=t.workspace_id
    WHERE t.workspace_id=u.workspace_id AND w.status<>'askida' AND t.status = ANY($2) AND t.due_at < ($1::date + 1)::timestamp AT TIME ZONE 'Europe/Istanbul') RETURNING u.id, u.email, u.name, u.workspace_id`, [day, OPEN]);
  for (const u of who) {
    const list = await all(`SELECT t.* FROM tasks t JOIN task_people p ON p.task_id=t.id AND p.user_id=$1 AND p.role='sorumlu' WHERE t.workspace_id=$2 AND t.status = ANY($3) AND t.due_at < ($4::date + 1)::timestamp AT TIME ZONE 'Europe/Istanbul' ORDER BY t.due_at LIMIT 25`, [u.id, u.workspace_id, OPEN, day]);
    const late = list.filter(t => new Date(t.due_at) < now).length;
    await sendMail(u.email, `Bugünün görevleri: ${list.length}${late ? ` (${late} geciken)` : ''}`, mailHtml(`Günaydın ${u.name.split(' ')[0]}, bugün ${list.length} göreviniz var`, list.map(t => `• ${t.title} (${dueInfo(t, now)[0]})`), ['Görevlerimi aç', '/gorevler']), 'gorev'); n++;
  }
  return n;
}
