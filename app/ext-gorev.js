// Arvela OS — görevler modülü (0.42): her sayfadan görev ekleme (Ctrl+G), kayda bağlama, birden çok sorumlu, izleyen,
// saatli teslim, erteleme, bekleme nedeni, dosya, geçmiş; liste / pano / takvim; gecikme bildirimi ve günlük özet.
// Var olan tasks tablosunu genişletir: aşama akışı (ext-flow), Claude taslakları (ext-ai), kontrol listesi ve
// hatırlatmalar (ext-suggest) olduğu gibi çalışır. Kurallar gorev-kural.js'te, stil ve istemci betiği gorev-ui.js'te.
import { checkFile, FILES_PER } from './ext-decisions.js';
import { likeArg } from './ext-work.js';
import { t, locale } from './i18n.js';
import * as K from './gorev-kural.js';
import { registerGorevPlan } from './ext-gorev-plan.js';

export const DOSYA_SINIRI = 20;
// İstanbul'un bugünü ve görevin gecikip gecikmediği (saat yoksa gün sonu).
const BUGUN = `(now() AT TIME ZONE 'Europe/Istanbul')::date`;
const GEC = `(t.status<>'bitti' AND (t.stage_no IS NULL OR t.ready_at IS NOT NULL) AND t.due_date + COALESCE(t.due_time, '23:59'::time) < now() AT TIME ZONE 'Europe/Istanbul')`;
const ACIK = `(t.status<>'bitti' AND (t.stage_no IS NULL OR t.ready_at IS NOT NULL))`;
const benim = (n) => `(t.assignee_id=$${n} OR EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$${n} AND x.rol='sorumlu'))`;

export async function migrateGorev({ q, one }) {
  const ilk = !(await one(`SELECT 1 FROM information_schema.columns WHERE table_name='tasks' AND column_name='gecikme_bildirildi'`));
  await q('ALTER TABLE tasks ALTER COLUMN project_id DROP NOT NULL'); // projesiz görev
  for (const c of ['due_time TIME', 'creator_id INT REFERENCES users(id) ON DELETE SET NULL', 'client_id INT REFERENCES clients(id) ON DELETE CASCADE', 'ref_type TEXT', 'ref_id INT', 'ref_url TEXT', 'ref_label TEXT',
    'etiket TEXT', 'sistem BOOLEAN NOT NULL DEFAULT false', 'bekliyor TEXT', 'done_at TIMESTAMPTZ', 'gecikme_bildirildi TIMESTAMPTZ']) await q(`ALTER TABLE tasks ADD COLUMN IF NOT EXISTS ${c}`);
  await q(`CREATE TABLE IF NOT EXISTS task_people (task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rol TEXT NOT NULL CHECK (rol IN ('sorumlu','izleyen')), created_at TIMESTAMPTZ DEFAULT now(), PRIMARY KEY (task_id, user_id))`);
  await q(`CREATE TABLE IF NOT EXISTS task_files (id SERIAL PRIMARY KEY, agency_id INT NOT NULL, task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INT REFERENCES users(id) ON DELETE SET NULL,
    name TEXT NOT NULL, mime TEXT NOT NULL, size INT NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  // Bitiş anı ve gecikme bildirimi veritabanında tutulur: durum sayfadan, akıştan ya da API'den değişse de doğru kalır.
  await q(`CREATE OR REPLACE FUNCTION gorev_izi() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.status='bitti' THEN NEW.done_at := COALESCE(NEW.done_at, now()); NEW.bekliyor := NULL; ELSE NEW.done_at := NULL; END IF;
    IF TG_OP='UPDATE' AND (NEW.due_date IS DISTINCT FROM OLD.due_date OR NEW.due_time IS DISTINCT FROM OLD.due_time) THEN NEW.gecikme_bildirildi := NULL; END IF;
    RETURN NEW; END $$`);
  await q('CREATE OR REPLACE TRIGGER gorev_izi BEFORE INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION gorev_izi()');
  for (const c of ['gorev_ozet BOOLEAN NOT NULL DEFAULT false', 'gorev_ozet_gun DATE']) await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${c}`);
  await q('CREATE INDEX IF NOT EXISTS task_people_user ON task_people(user_id, rol)');
  await q('CREATE INDEX IF NOT EXISTS task_files_task ON task_files(task_id)');
  await q('CREATE INDEX IF NOT EXISTS tasks_ref ON tasks(agency_id, ref_type, ref_id)');
  await q(`CREATE INDEX IF NOT EXISTS audit_gorev ON audit((detail->>'id')) WHERE action LIKE 'task.%'`);
  // Modül ilk açıldığında eski gecikmeler için toplu bildirim gitmesin.
  if (ilk) await q(`UPDATE tasks SET gecikme_bildirildi=now() WHERE due_date < CURRENT_DATE AND status<>'bitti'`);
}

export function registerGorev(d) {
  const { route, all, one, q, need, layout, h, badge, csrfField, HttpError, int, nn, opts, redirect, send, STAFF, TK_ST, ROLE, audit, sendMail, APP_URL } = d;
  const kok = String(APP_URL || '').replace(/\/+$/, '');
  const EKIP = [...STAFF, 'freelancer'];
  const secenek = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${Array.isArray(v) ? v.join(' ') : v}</option>`).join('');
  const ekip = (a) => all(`SELECT id, name, role FROM users WHERE agency_id=$1 AND active AND role<>'client' ORDER BY name`, [a]);
  const ad1 = (s) => String(s || '').trim().split(/\s+/)[0];
  const harf = (s) => String(s || '').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toLocaleUpperCase('tr');
  const saatli = (x) => new Date(x).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' });
  const qp = (ctx, k) => ctx.url.searchParams.get(k) || '';
  const boyutYaz = (n) => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  const SECIM = `t.*, to_char(t.due_date,'YYYY-MM-DD') due_d, to_char(t.due_time,'HH24:MI') due_h, p.name project, COALESCE(p.client_id, t.client_id) cid, c.name client,
    (SELECT COALESCE(json_agg(json_build_object('id', u.id, 'ad', u.name) ORDER BY (u.id=t.assignee_id) DESC, u.name), '[]') FROM users u WHERE u.id=t.assignee_id OR u.id IN (SELECT x.user_id FROM task_people x WHERE x.task_id=t.id AND x.rol='sorumlu')) kisiler,
    (SELECT count(*) FROM task_comments k WHERE k.task_id=t.id)::int notlar, (SELECT count(*) FROM task_files k WHERE k.task_id=t.id)::int dosyalar,
    (SELECT count(*) FROM task_checklist k WHERE k.task_id=t.id)::int madde, (SELECT count(*) FROM task_checklist k WHERE k.task_id=t.id AND k.done)::int madde_ok`;
  const KAYNAK = `FROM tasks t LEFT JOIN projects p ON p.id=t.project_id LEFT JOIN clients c ON c.id=COALESCE(p.client_id, t.client_id)`;
  const SIRA = `ORDER BY t.due_date NULLS LAST, t.due_time NULLS LAST, array_position(ARRAY['acil','yuksek','normal','dusuk'], t.priority), t.id`;

  // Tek görev, yetkisiyle: görev sayfası ve bütün görev işlemleri buradan geçer.
  async function gorev(ctx, id) {
    const x = await one(`SELECT ${SECIM}, EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$3 AND x.rol='sorumlu') ortak ${KAYNAK} WHERE t.id=$1 AND t.agency_id=$2`, [id, ctx.user.agency_id, ctx.user.id]);
    if (!x) throw new HttpError(404, 'Görev bulunamadı.');
    if (!K.yetki(ctx.user, x).gor) throw new HttpError(403, 'Bu görev size atanmamış.');
    x.client_id = x.cid; x.assignee = x.kisiler.find(k => k.id === x.assignee_id)?.ad || null; return x;
  }
  // Sayfa adresinden kayıt: yalnız kişinin açabildiği kayıtlar (teklif ve fatura yalnız yöneticide).
  async function refCoz(ctx, yol) {
    const r = K.yoldanRef(yol); const a = ctx.user.agency_id; if (!r) return null;
    if (['teklif', 'fatura'].includes(r.tur) && ctx.user.role !== 'admin') return null;
    if (r.tur === 'sayfa') return { ...r, ad: K.SAYFA[r.url] };
    const S = { musteri: 'SELECT name ad, id client_id FROM clients', aday: 'SELECT name ad, id client_id FROM clients', proje: 'SELECT name ad, client_id FROM projects', teklif: `SELECT '#' || id || ' · ' || title ad, client_id FROM quotes`,
      fatura: 'SELECT number ad, client_id FROM invoices', paket: 'SELECT title ad, NULL::int client_id FROM work_packages', karar: 'SELECT title ad, client_id FROM approvals', katalog: `SELECT code || ' · ' || name ad, NULL::int client_id FROM services` }[r.tur];
    const x = await one(`${S} WHERE id=$1 AND agency_id=$2`, [r.id, a]); return x ? { ...r, ...x } : null;
  }
  const kisiSec = async (ctx, body, on) => { const ids = Object.keys(body).filter(k => k.startsWith(on) && /^\d+$/.test(k.slice(on.length)) && body[k]).map(k => Number(k.slice(on.length)));
    return ids.length ? (await all(`SELECT id, role FROM users WHERE id=ANY($1::int[]) AND agency_id=$2 AND active AND role<>'client'`, [ids, ctx.user.agency_id])) : []; };
  const dosyaBak = (ham) => {
    const l = (ham || []).filter(f => f.data?.length); if (l.length > FILES_PER) throw new HttpError(400, `Bir seferde en çok ${FILES_PER} dosya gönderebilirsiniz.`);
    return l.map(f => { const c = checkFile(f); if (!c || c.error) throw new HttpError(400, c?.error || 'Dosya okunamadı.'); return c; });
  };
  async function dosyaEkle(ctx, id, temiz) {
    if (!temiz.length) return 0;
    const n = (await one('SELECT count(*)::int n FROM task_files WHERE task_id=$1', [id])).n; if (n + temiz.length > DOSYA_SINIRI) throw new HttpError(400, `Bir görevde en çok ${DOSYA_SINIRI} dosya olabilir.`);
    for (const f of temiz) await q('INSERT INTO task_files (agency_id, task_id, user_id, name, mime, size, data) VALUES ($1,$2,$3,$4,$5,$6,$7)', [ctx.user.agency_id, id, ctx.user.id, f.name, f.mime, f.size, f.data]);
    return temiz.length;
  }

  // ---------- satır, sekme ve form parçaları ----------
  const kisiRozet = (l) => l.length ? `<span class="g-kis" title="${h(l.map(x => x.ad).join(', '))}">${l.slice(0, 3).map(x => `<i aria-hidden="true">${h(harf(x.ad))}</i>`).join('')}<span>${h(ad1(l[0].ad))}${l.length > 1 ? ` +${l.length - 1}` : ''}</span></span>` : '<span class="g-kis yok">Atanmadı</span>';
  const oncelik = (x) => x.priority !== 'normal' && K.ONCELIK[x.priority] ? `<span role="img" aria-label="${K.ONCELIK[x.priority][1]}" title="${K.ONCELIK[x.priority][1]}">${K.ONCELIK[x.priority][0]}</span> ` : '';
  const refAc = (ctx, x) => ctx.user.role === 'admin' || (ctx.user.role === 'staff' && !['teklif', 'fatura'].includes(x.ref_type));
  const refYaz = (x) => x.ref_type && x.ref_label ? `${K.REF_AD[x.ref_type]?.[0] || '🔗'} ${h(x.ref_label)}` : '';
  const vadeCip = (x) => { const v = K.vade(x); return `<span class="chipd${v.ton === 'bad' ? ' late' : v.ton === 'warn' ? ' g-bugun' : ''}">${h(v.yaz)}</span>`; };
  const geri = (ctx) => h(ctx.url.pathname + ctx.url.search);
  const erteleMenu = (ctx, x) => `<details class="tb-new g-er"><summary aria-label="${h(t`Ertele: ${x.title}`)}" title="Ertele">⏰</summary><div class="tb-menu"><form method="post" action="/gorev/${x.id}/ertele">${csrfField(ctx)}<input type="hidden" name="back" value="${geri(ctx)}">${Object.entries(K.ERTELE).map(([k, v]) => `<button class="ghost" name="adim" value="${k}">${v}</button>`).join('')}</form></div></details>`;
  const tik = (ctx, x) => `<form class="g-tik" method="post" action="/gorev/${x.id}/durum">${csrfField(ctx)}<input type="hidden" name="back" value="${geri(ctx)}"><button class="chkbox${x.status === 'bitti' ? ' on' : ''}" name="status" value="${x.status === 'bitti' ? 'yapilacak' : 'bitti'}" aria-label="${h(x.status === 'bitti' ? t`Yeniden aç: ${x.title}` : t`Bitti işaretle: ${x.title}`)}">${x.status === 'bitti' ? '✓' : ''}</button></form>`;
  function satir(ctx, x, { sec = false, sade = false } = {}) {
    const ekipten = STAFF.includes(ctx.user.role); const bekler = K.sirasiYok(x);
    const alt = [!sade && x.project ? `📁 ${h(x.project)}` : '', !sade && ekipten && x.client && !x.project ? `👤 ${h(x.client)}` : '', !sade && ekipten && x.ref_type !== 'musteri' ? refYaz(x) : '', x.bekliyor ? `<b class="g-bek">⏳ ${h(x.bekliyor)}</b>` : '',
      x.madde ? `☑️ ${x.madde_ok}/${x.madde}` : '', x.notlar ? `💬 ${x.notlar}` : '', x.dosyalar ? `📎 ${x.dosyalar}` : '', x.etiket ? `#${h(x.etiket.replace(/, /g, ' #'))}` : ''].filter(Boolean).join(' · ');
    return `<div class="r g-r${K.vade(x).ton === 'bad' && !bekler ? ' is-late' : ''}${x.status === 'bitti' ? ' g-ok' : ''}">${sec ? `<input class="g-sec" type="checkbox" form="toplu" name="g_${x.id}" value="1" aria-label="${h(t`Seç: ${x.title}`)}">` : ''}${bekler ? '<span class="g-kilit" title="Önceki aşama bitince sıra buna gelir">🔒</span>' : tik(ctx, x)}
<div class="rt"><a class="t" href="/gorev/${x.id}">${oncelik(x)}${x.sistem ? '<span role="img" aria-label="Sistem işi" title="Sistem işi">🛠️</span> ' : ''}${x.seri_id ? '<span role="img" aria-label="Tekrarlayan görev" title="Tekrarlayan görev">🔁</span> ' : ''}${h(x.title)}</a>${alt ? `<span class="rs">${alt}</span>` : ''}</div>
<div class="ra">${kisiRozet(x.kisiler || [])}${x.status !== 'bitti' && x.status !== 'yapilacak' ? badge(TK_ST[x.status], 'warn') : ''}${x.due_d || !bekler ? vadeCip(x) : ''}${ekipten && x.status !== 'bitti' && !bekler ? erteleMenu(ctx, x) : ''}</div></div>`;
  }

  const sistem = (a) => ({ user: { id: null, agency_id: a, role: 'api', name: 'Arvela OS' } });
  const kisiKutu = (ctx, k, on, sel) => `<label class="g-kisi"><input type="checkbox" name="${on}${k.id}" value="1"${sel ? ' checked' : ''}><i aria-hidden="true">${h(harf(k.name))}</i><span>${k.id === ctx.user.id ? 'Ben' : h(k.name)}${k.role === 'freelancer' ? ' <small>Freelancer</small>' : ''}</span></label>`;
  // Yeni görev formu: hem penceredeki hem /gorevler/yeni sayfasındaki form.
  async function form(ctx, { yol = '', gun = '', kisi = null }) {
    const a = ctx.user.agency_id; const [kisiler, projeler, ref] = await Promise.all([ekip(a), all(`SELECT p.id, p.name, p.client_id, c.name client FROM projects p JOIN clients c ON c.id=p.client_id WHERE p.agency_id=$1 AND p.status<>'tamamlandi' ORDER BY c.name, p.name`, [a]), refCoz(ctx, yol)]);
    const cid = ref?.client_id; const prj = ref?.tur === 'proje' ? ref.id : null; const ilk = projeler.filter(p => p.client_id === cid), diger = projeler.filter(p => p.client_id !== cid);
    const po = (l) => l.map(p => `<option value="${p.id}"${p.id === prj ? ' selected' : ''}>${h(p.client)} › ${h(p.name)}</option>`).join('');
    const sirali = [...kisiler.filter(k => k.id === ctx.user.id), ...kisiler.filter(k => k.id !== ctx.user.id)]; const secili = kisi || ctx.user.id;
    const kutu = (k, on, sel) => kisiKutu(ctx, k, on, sel);
    return `<form class="g-form" method="post" action="/gorevler/yeni" enctype="multipart/form-data">${csrfField(ctx)}<input type="hidden" name="back" value="${h(K.guvenliYol(yol))}">
<label>Ne yapılacak?<input name="title" required maxlength="200" autocomplete="off" placeholder="Örn. Ana sayfa görselini yenile" autofocus></label>
<fieldset><legend>Kim yapacak?</legend>${kisiler.length > 8 ? '<input type="search" data-g-ara placeholder="Kişi ara" aria-label="Kişi ara">' : ''}<div class="g-kisiler">${sirali.map(k => kutu(k, 'k_', k.id === secili)).join('')}</div></fieldset>
<fieldset><legend>Ne zamana?</legend><div class="g-hizli">${K.hizliTarih().map(([ad, g, s]) => `<button type="button" class="ghost" data-g-tarih="${g}" data-g-saat="${s}">${ad}</button>`).join('')}</div>
<div class="g-iki"><label>Tarih<input type="date" name="due_date" value="${h(K.tarihMi(gun) || '')}"></label><label>Saat<input type="time" name="due_time"></label><label>Hatırlat<select name="hatirlat">${secenek({ '': K.HATIRLAT[''], 0: K.HATIRLAT[0], 15: K.HATIRLAT[15], 60: K.HATIRLAT[60], 180: K.HATIRLAT[180], 1440: K.HATIRLAT[1440], 2880: K.HATIRLAT[2880] }, '')}</select></label><label>Öncelik<select name="priority">${secenek(K.ONCELIK, 'normal')}</select></label><label>Tekrarla${plan.tekrarSec('Tekrar yok')}</label></div></fieldset>
${ref ? `<label class="chk g-bagla"><input type="checkbox" name="bagla" value="${h(ref.url)}" checked><span>${K.REF_AD[ref.tur][0]} ${K.REF_AD[ref.tur][1]}: <b>${h(ref.ad)}</b><small>Görev bu sayfaya bağlansın, burada da görünsün</small></span></label>` : ''}
<details class="g-ek"><summary>Açıklama, kontrol listesi, dosya ve diğerleri</summary><div class="g-form">
<label>Açıklama<textarea name="description" rows="3" maxlength="8000" placeholder="Kapsam, bağlantı, kabul ölçütü"></textarea></label>
<label>Kontrol listesi<textarea name="maddeler" rows="3" placeholder="Her satıra bir adım"></textarea></label>
<label>Dosyalar<input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.docx,.xlsx,.pptx,.zip,.txt,.csv"><small>En çok ${FILES_PER} dosya, her biri 8 MB. Pencereye sürükleyip bırakabilirsiniz.</small></label>
<label>Proje<select name="project_id"><option value="">Projesiz</option>${ilk.length ? `<optgroup label="Bu müşterinin projeleri">${po(ilk)}</optgroup><optgroup label="Diğer projeler">${po(diger)}</optgroup>` : po(diger)}</select></label>
<label>Etiketler<input name="etiket" maxlength="120" placeholder="seo, reklam"></label>
<fieldset><legend>İzleyenler</legend><div class="g-kisiler">${sirali.filter(k => k.role !== 'freelancer').map(k => kutu(k, 'i_', false)).join('')}</div></fieldset>
<label class="chk"><input type="checkbox" name="sistem" value="1"> 🛠️ Sistem geliştirme işi (hata ya da yeni özellik)</label></div></details>
<div class="g-son"><button class="gold">Görevi ekle</button><span class="muted">Ctrl + Enter kaydeder</span></div></form>`;
  }
  const plan = registerGorevPlan({ ...d, ekip, secenek, kisiSec, kisiKutu, gorev, sistem });
  route('GET', '/gorevler/form', async (ctx, res) => { need(ctx, ...STAFF); send(res, 200, await form(ctx, { yol: qp(ctx, 'yol'), gun: qp(ctx, 'gun') }), { 'Cache-Control': 'no-store' }); });
  route('GET', '/gorevler/yeni', async (ctx, res) => {
    need(ctx, ...STAFF); send(res, 200, layout(ctx, 'Yeni görev', `<nav class="crumb"><a href="/gorevler">Görevler</a></nav><div class="page-head"><h1>Yeni görev</h1></div><section class="card g-sayfa">${await form(ctx, { yol: qp(ctx, 'yol'), gun: qp(ctx, 'gun') })}</section>`, '/gorevler'));
  });
  route('POST', '/gorevler/yeni', async (ctx, res) => {
    need(ctx, ...STAFF); const b = ctx.body; const a = ctx.user.agency_id; const baslik = nn(b.title); if (!baslik) throw new HttpError(400, 'Görev adı gerekli.');
    const dosyalar = dosyaBak(ctx.files); if (b.tekrar && !Object.hasOwn(K.TEKRAR, b.tekrar)) throw new HttpError(400, 'Tekrar aralığını seçin.'); if (b.tekrar && !K.tarihMi(b.due_date)) throw new HttpError(400, 'Tekrar için önce bir tarih seçin.');
    const ref = b.bagla ? await refCoz(ctx, b.bagla) : null; const pid = int(b.project_id);
    const prj = pid ? await one('SELECT id, client_id FROM projects WHERE id=$1 AND agency_id=$2', [pid, a]) : null; if (pid && !prj) throw new HttpError(400, 'Proje bulunamadı.');
    const g = K.tarihMi(b.due_date), s = g ? K.saatMi(b.due_time) : null; const kisiler = await kisiSec(ctx, b, 'k_'), izleyen = (await kisiSec(ctx, b, 'i_')).filter(x => x.role !== 'freelancer');
    const asil = kisiler.find(x => x.id === ctx.user.id) && kisiler.length === 1 ? ctx.user.id : kisiler.find(x => x.id !== ctx.user.id)?.id || null;
    const bag = ref && ref.tur !== 'proje' ? ref : null; // proje bağı project_id'dir
    const r = await one(`INSERT INTO tasks (agency_id, project_id, client_id, title, description, assignee_id, due_date, due_time, priority, creator_id, ref_type, ref_id, ref_url, ref_label, etiket, sistem)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING id`, [a, prj?.id || (ref?.tur === 'proje' ? ref.id : null), prj ? null : ref?.client_id || null, baslik.slice(0, 200), nn(b.description)?.slice(0, 8000) || null, asil, g, s,
      K.ONCELIK[b.priority] ? b.priority : 'normal', ctx.user.id, bag?.tur || null, bag?.id || null, bag?.url || null, bag?.ad?.slice(0, 160) || null, K.etiketler(b.etiket) || null, b.sistem === '1']);
    for (const x of kisiler) if (x.id !== asil) await kisiYaz(r.id, x.id, 'sorumlu');
    for (const x of izleyen) if (!kisiler.some(k => k.id === x.id)) await kisiYaz(r.id, x.id, 'izleyen');
    for (const [i, m] of K.maddeler(b.maddeler).entries()) await q('INSERT INTO task_checklist (task_id, body, sort) VALUES ($1,$2,$3)', [r.id, m, i + 1]);
    const hat = K.hatirlatAn(g, s, b.hatirlat); if (hat) await q(`INSERT INTO reminders (agency_id, task_id, project_id, title, due_at, repeat_days, cond, created_by) VALUES ($1,$2,$3,$4,$5,0,'gorev_bitmediyse',$6)`, [a, r.id, prj?.id || null, baslik.slice(0, 160), hat, ctx.user.id]);
    await dosyaEkle(ctx, r.id, dosyalar); if (b.tekrar) await plan.seriKur(ctx, r.id, b.tekrar, b.hatirlat);
    await audit(ctx, 'task.create', { id: r.id, project: prj?.id || null });
    if (ctx.req?.headers['x-gorev']) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(JSON.stringify({ id: r.id, url: `/gorev/${r.id}` })); }
    const y = K.guvenliYol(b.back); redirect(res, /^\/gorevler\/(yeni|form)/.test(y) ? `/gorev/${r.id}` : y);
  });
  const kisiYaz = (tid, uid, rol) => q('INSERT INTO task_people (task_id, user_id, rol) VALUES ($1,$2,$3) ON CONFLICT (task_id, user_id) DO UPDATE SET rol=EXCLUDED.rol', [tid, uid, rol]);

  // ---------- liste, pano, takvim ----------
  const SURE = { gecikti: ['🚨', 'Geciken', GEC], bugun: ['☀️', 'Bugün', `(${ACIK} AND t.due_date=${BUGUN})`], hafta: ['📅', '7 gün içinde', `(${ACIK} AND t.due_date BETWEEN ${BUGUN} AND ${BUGUN} + 7)`],
    tarihsiz: ['📌', 'Tarihsiz', `(${ACIK} AND t.due_date IS NULL)`], biten: ['🎉', 'Son 7 günde biten', `(t.status='bitti' AND t.done_at > now() - interval '7 days')`] };
  route('GET', '/gorevler', async (ctx, res) => {
    need(ctx, ...EKIP); const fl = ctx.user.role === 'freelancer'; const a = ctx.user.agency_id; const u = ctx.user;
    const kim = fl ? 'ben' : ['ben', 'verdigim', 'izledigim', 'hepsi', 'atanmadi'].includes(qp(ctx, 'kim')) || int(qp(ctx, 'kim')) ? qp(ctx, 'kim') : 'ben';
    const eski = qp(ctx, 'durum'); const sure = SURE[qp(ctx, 'sure')] ? qp(ctx, 'sure') : eski === 'gecikti' ? 'gecikti' : ''; const durum = TK_ST[eski] || eski === 'hepsi' ? eski : '';
    const s = qp(ctx, 'q').trim(), onc = K.ONCELIK[qp(ctx, 'oncelik')] ? qp(ctx, 'oncelik') : '', mus = fl ? null : int(qp(ctx, 'musteri')), tur = ['sistem', 'bagli', 'proje', 'bekliyor'].includes(qp(ctx, 'tur')) ? qp(ctx, 'tur') : '';
    const gorunum = ['liste', 'pano', 'takvim'].includes(qp(ctx, 'gorunum')) ? qp(ctx, 'gorunum') : 'liste'; const bugun = K.istanbul().d; const ay = /^\d{4}-(0[1-9]|1[0-2])$/.test(qp(ctx, 'ay')) ? qp(ctx, 'ay') : bugun.slice(0, 7);
    const link = (o) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ kim: kim === 'ben' ? '' : kim, sure, durum, q: s, oncelik: onc, musteri: mus || '', tur, gorunum: gorunum === 'liste' ? '' : gorunum, ay: gorunum === 'takvim' && ay !== bugun.slice(0, 7) ? ay : '', ...o })) if (v) p.set(k, v); const x = p.toString(); return '/gorevler' + (x ? '?' + x : ''); };
    // Kapsam (kimin işi) sayaçlarda da geçerlidir; diğer süzgeçler yalnız listeyi daraltır.
    const args = [a]; const ek = (v) => { args.push(v); return args.length; }; const kapsam = ['t.agency_id=$1'];
    if (kim === 'ben') kapsam.push(benim(ek(u.id))); else if (kim === 'verdigim') kapsam.push(`t.creator_id=$${ek(u.id)}`);
    else if (kim === 'izledigim') kapsam.push(`EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$${ek(u.id)} AND x.rol='izleyen')`);
    else if (kim === 'atanmadi') kapsam.push('t.assignee_id IS NULL AND NOT EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.rol=\'sorumlu\')'); else if (kim !== 'hepsi') kapsam.push(benim(ek(int(kim))));
    const say = await one(`SELECT count(*) FILTER (WHERE ${ACIK})::int acik, ${Object.entries(SURE).map(([k, v]) => `count(*) FILTER (WHERE ${v[2]})::int ${k}`).join(', ')} FROM tasks t WHERE ${kapsam.join(' AND ')}`, args.slice());
    const w = [...kapsam]; if (sure) w.push(SURE[sure][2]); if (TK_ST[durum]) w.push(`t.status=$${ek(durum)}`); else if (!sure && !durum && gorunum === 'liste') w.push(`t.status<>'bitti'`);
    if (gorunum === 'pano') w.push(`(t.status<>'bitti' OR t.done_at > now() - interval '14 days')`, `(t.stage_no IS NULL OR t.ready_at IS NOT NULL OR t.status='bitti')`);
    if (gorunum === 'takvim') { const g = K.ayGunleri(ay); w.push(`(t.due_date BETWEEN $${ek(g[0].d)}::date AND $${ek(g.at(-1).d)}::date OR (t.due_date IS NULL AND ${ACIK}))`); }
    if (s) w.push(`(t.title ILIKE $${ek(likeArg(s))} OR p.name ILIKE $${args.length}${fl ? '' : ` OR c.name ILIKE $${args.length} OR t.ref_label ILIKE $${args.length}`} OR t.etiket ILIKE $${args.length})`);
    if (onc) w.push(`t.priority=$${ek(onc)}`); if (mus) w.push(`COALESCE(p.client_id, t.client_id)=$${ek(mus)}`);
    if (tur) w.push({ sistem: 't.sistem', bagli: 't.ref_type IS NOT NULL', proje: 't.project_id IS NOT NULL', bekliyor: 't.bekliyor IS NOT NULL' }[tur]);
    const [rows, kisiler, yuk, musteriler, ozet] = await Promise.all([all(`SELECT ${SECIM} ${KAYNAK} WHERE ${w.join(' AND ')} ${SIRA} LIMIT 400`, args), fl ? [] : ekip(a),
      fl || kim !== 'hepsi' ? [] : all(`SELECT u.id, u.name, count(t.id)::int acik, count(t.id) FILTER (WHERE ${GEC})::int gec, count(t.id) FILTER (WHERE t.due_date=${BUGUN})::int bugun FROM users u LEFT JOIN tasks t ON t.agency_id=u.agency_id AND ${ACIK} AND (t.assignee_id=u.id OR EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=u.id AND x.rol='sorumlu'))
        WHERE u.agency_id=$1 AND u.active AND u.role<>'client' GROUP BY u.id ORDER BY count(t.id) DESC, u.name`, [a]),
      fl ? [] : all(`SELECT DISTINCT c.id, c.name ${KAYNAK} WHERE t.agency_id=$1 AND c.id IS NOT NULL AND t.status<>'bitti' ORDER BY c.name`, [a]), one('SELECT gorev_ozet FROM users WHERE id=$1', [u.id])]);
    const f = csrfField(ctx); const seg = (k, ad) => `<a href="${h(link({ kim: k === 'ben' ? '' : k }))}"${kim === k ? ' class="on" aria-current="page"' : ''}>${ad}</a>`; const vseg = (k, ad) => `<a href="${h(link({ gorunum: k === 'liste' ? '' : k, ay: '' }))}"${gorunum === k ? ' class="on" aria-current="page"' : ''}>${ad}</a>`;
    const kpi = `<nav class="g-kpi" aria-label="Süreye göre süz"><a href="${h(link({ sure: '', durum: '' }))}"${!sure && !durum ? ' class="on" aria-current="true"' : ''}><span aria-hidden="true">📝</span><b>${say.acik}</b><span>Açık iş</span></a>${Object.entries(SURE).map(([k, v]) => `<a class="${k === 'gecikti' && say[k] ? 'bad ' : ''}${sure === k ? 'on' : ''}" href="${h(link({ sure: sure === k ? '' : k, durum: '' }))}"${sure === k ? ' aria-current="true"' : ''}><span aria-hidden="true">${v[0]}</span><b>${say[k]}</b><span>${v[1]}</span></a>`).join('')}</nav>`;
    const suz = `<form class="filters" method="get" action="/gorevler">${gorunum !== 'liste' ? `<input type="hidden" name="gorunum" value="${gorunum}">` : ''}${sure ? `<input type="hidden" name="sure" value="${sure}">` : ''}${fl || int(kim) ? '' : `<input type="hidden" name="kim" value="${kim}">`}<input type="search" name="q" value="${h(s)}" placeholder="Görev, proje, müşteri ya da etiket ara" aria-label="Ara">
<details class="g-suz"${onc || mus || tur || durum || int(kim) ? ' open' : ''}><summary class="btn ghost">Süz</summary><div class="g-suz-ic">${fl ? '' : `${int(kim) || kim === 'hepsi' ? `<label>Kişi<select name="kim" data-auto><option value="hepsi">Tüm ekip</option>${kisiler.map(k => `<option value="${k.id}"${String(k.id) === kim ? ' selected' : ''}>${h(k.name)}</option>`).join('')}</select></label>` : ''}<label>Müşteri<select name="musteri" data-auto><option value="">Hepsi</option>${musteriler.map(m => `<option value="${m.id}"${m.id === mus ? ' selected' : ''}>${h(m.name)}</option>`).join('')}</select></label>`}
<label>Durum<select name="durum" data-auto><option value="">Açık işler</option>${opts(TK_ST, durum)}<option value="hepsi"${durum === 'hepsi' ? ' selected' : ''}>Tümü</option></select></label><label>Öncelik<select name="oncelik" data-auto><option value="">Hepsi</option>${secenek(K.ONCELIK, onc)}</select></label>
<label>Tür<select name="tur" data-auto><option value="">Hepsi</option>${secenek({ bekliyor: '⏳ Bekleyenler', proje: '📁 Proje işleri', bagli: '🔗 Kayda bağlı', sistem: '🛠️ Sistem işi' }, tur)}</select></label></div></details><button class="ghost">Ara</button></form>`;
    // Aynı süzgeçte "Kişi" seçimi varsa gizli kim alanı ikinci kez gitmesin
    const suzgec = kim === 'hepsi' ? suz.replace('<input type="hidden" name="kim" value="hepsi">', '') : suz;
    const yukKart = yuk.length ? `<section class="card g-yuk"><h2>Ekibin yükü</h2><div>${yuk.map(y => { const mx = Math.max(1, ...yuk.map(z => z.acik)); return `<a href="${h(link({ kim: String(y.id) }))}"><b>${h(y.name)}</b><span class="g-bar" aria-hidden="true"><i class="bad" style="width:${100 * y.gec / mx}%"></i><i style="width:${100 * (y.acik - y.gec) / mx}%"></i></span><span class="muted">${y.acik ? t`${y.acik} açık` : 'boşta'}${y.gec ? ` · <span class="late">${t`${y.gec} geciken`}</span>` : ''}${y.bugun ? ` · ${t`${y.bugun} bugün`}` : ''}</span></a>`; }).join('')}</div></section>` : '';
    const bosluk = `<div class="card g-bos"><span aria-hidden="true">${sure === 'gecikti' ? '🎉' : '🌊'}</span><p><b>${sure === 'gecikti' ? 'Geciken iş yok.' : s || onc || mus || tur || sure || durum ? 'Bu süzgece uyan görev yok.' : 'Burada bekleyen iş yok.'}</b><br><span class="muted">${fl ? 'Size görev atandığında burada görünür ve bildirim gelir.' : 'Ctrl + G ile bulunduğunuz sayfadan görev ekleyebilirsiniz.'}</span></p></div>`;
    let govde;
    if (gorunum === 'pano') govde = `<div class="kanban g-pano" data-csrf="${h(ctx.session?.csrf || '')}">${Object.keys(TK_ST).map(st => { const l = rows.filter(x => x.status === st); return `<section class="kcol" data-durum="${st}" aria-label="${TK_ST[st]}"><h3>${K.DURUM[st]} ${TK_ST[st]} <span class="muted">${l.length}</span></h3>${l.map(x => `<article class="kcard${K.vade(x).ton === 'bad' ? ' is-late' : ''}" draggable="true" data-id="${x.id}"><a class="kt" href="/gorev/${x.id}" draggable="false">${oncelik(x)}${h(x.title)}</a><div class="kmeta">${x.project || (!fl && x.client) ? `<span>${h(x.project || x.client)}</span>` : ''}${x.bekliyor ? `<span class="g-bek">⏳ ${h(x.bekliyor)}</span>` : ''}</div><div class="g-alt">${kisiRozet(x.kisiler)}${vadeCip(x)}</div>
<form class="inline-status" method="post" action="/gorev/${x.id}/durum">${f}<input type="hidden" name="back" value="${geri(ctx)}"><select name="status" data-auto aria-label="${h(t`Durum: ${x.title}`)}">${opts(TK_ST, x.status)}</select><button class="ghost">Kaydet</button></form></article>`).join('') || '<p class="muted kempty">Boş</p>'}</section>`; }).join('')}</div>`;
    else if (gorunum === 'takvim') {
      const g = K.ayGunleri(ay); const by = {}; for (const x of rows) if (x.due_d) (by[x.due_d] ||= []).push(x); const tarihsiz = rows.filter(x => !x.due_d); const gunAd = (o) => new Date(o + 'T12:00:00Z').toLocaleDateString(locale(), { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' });
      const cip = (x) => `<a class="${x.status === 'bitti' ? 'ok' : K.vade(x).ton === 'bad' && !K.sirasiYok(x) ? 'bad' : ''}" href="/gorev/${x.id}" title="${h(x.title)}">${x.due_h ? `<time>${x.due_h}</time> ` : ''}${oncelik(x)}${h(x.title)}</a>`;
      govde = `<section class="card g-tak"><div class="g-tak-b"><a class="btn ghost" href="${h(link({ ay: K.ayKaydir(ay, -1) }))}" aria-label="Önceki ay">‹</a><h2>${new Date(ay + '-15T12:00:00Z').toLocaleDateString(locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h2><a class="btn ghost" href="${h(link({ ay: K.ayKaydir(ay, 1) }))}" aria-label="Sonraki ay">›</a>${ay !== bugun.slice(0, 7) ? `<a class="btn ghost" href="${h(link({ ay: '' }))}">Bugün</a>` : ''}</div>
<div class="g-ay">${g.slice(0, 7).map(x => `<span class="g-gunad">${new Date(x.d + 'T12:00:00Z').toLocaleDateString(locale(), { weekday: 'short', timeZone: 'UTC' })}</span>`).join('')}${g.map(x => { const l = by[x.d] || []; return `<div class="g-gun${x.bu ? '' : ' dis'}${x.d === bugun ? ' bugun' : ''}${l.length ? '' : ' bos'}"><span class="g-no"><b>${Number(x.d.slice(8))}</b><span class="g-uzun">${gunAd(x.d)}</span>${fl ? '' : `<a class="g-arti" href="/gorevler/yeni?gun=${x.d}" data-gorev data-g-gun="${x.d}" aria-label="${h(t`${gunAd(x.d)} için görev ekle`)}">+</a>`}</span>${l.slice(0, 4).map(cip).join('')}${l.length > 4 ? `<details><summary>${t`${l.length - 4} iş daha`}</summary>${l.slice(4).map(cip).join('')}</details>` : ''}</div>`; }).join('')}</div></section>
${tarihsiz.length ? `<section><h2 class="g-bas">📌 Tarihi olmayanlar</h2><div class="rows g-rows">${tarihsiz.slice(0, 50).map(x => satir(ctx, x)).join('')}</div></section>` : ''}`;
    } else {
      const gr = K.grupla(rows); const grup = ([k, l]) => { const tasi = k === 'gecikti' && !fl && l.length > 1 ? `<form method="post" action="/gorevler/toplu" data-confirm="${h(t`${l.length} geciken iş yarına taşınsın mı?`)}">${f}<input type="hidden" name="back" value="${geri(ctx)}">${l.map(x => `<input type="hidden" name="g_${x.id}" value="1">`).join('')}<button class="ghost" name="islem" value="1g">Hepsini yarına taşı</button></form>` : '';
        const ic = `<div class="rows g-rows">${l.map(x => satir(ctx, x, { sec: !fl && k !== 'bekler' })).join('')}</div>`;
        return k === 'bekler' ? `<details class="g-grup"><summary><h2 class="g-bas">${K.GRUP[k][0]} ${K.GRUP[k][1]} <span class="muted">${l.length}</span></h2></summary><p class="muted">Önceki aşama bitince sırası gelir ve sorumlusuna haber gider.</p>${ic}</details>` : `<section class="g-grup"><div class="g-gb"><h2 class="g-bas">${K.GRUP[k][0]} ${K.GRUP[k][1]} <span class="muted">${l.length}</span></h2>${tasi}</div>${ic}</section>`; };
      govde = rows.length ? `${gr.map(grup).join('')}${fl ? '' : `<form class="g-toplu" id="toplu" method="post" action="/gorevler/toplu">${f}<input type="hidden" name="back" value="${geri(ctx)}"><b>Seçilenleri</b><button class="gold" name="islem" value="bitti">✅ Bitir</button><button class="ghost" name="islem" value="1g">🌙 Yarına</button><button class="ghost" name="islem" value="1h">📅 1 hafta</button><label><span class="g-gizli">Kişiye ver</span><select name="kisi"><option value="">Kişiye ver…</option>${kisiler.map(k => `<option value="${k.id}">${h(k.name)}</option>`).join('')}</select></label><button class="ghost" name="islem" value="ata">Ver</button></form>`}` : '';
    }
    const kisiAd = int(kim) ? kisiler.find(k => k.id === int(kim))?.name : '';
    send(res, 200, layout(ctx, fl ? 'Görevlerim' : 'Görevler', `<div class="page-head"><div><h1>${fl ? 'Görevlerim' : kisiAd ? h(kisiAd) : 'Görevler'}</h1></div><div class="act-btns"><nav class="viewseg" aria-label="Görünüm">${vseg('liste', 'Liste')}${vseg('pano', 'Pano')}${vseg('takvim', 'Takvim')}</nav>${gorunum === 'takvim' ? '<a class="btn ghost" href="/takvim">🔄 Google Takvim</a>' : ''}${fl ? '' : '<a class="btn ghost" href="/toplanti">🗒️ Toplantı notu</a><a class="btn ghost" href="/gorevler/sablonlar">📋 Şablonlar</a><a class="btn ghost" href="/gorevler/tekrar">🔁 Tekrarlar</a><a class="btn gold g-ekle" href="/gorevler/yeni" data-gorev>+ Görev</a>'}</div></div>
${fl ? '' : `<nav class="viewseg g-kapsam" aria-label="Kimin işi">${seg('ben', 'Bana atanan')}${seg('verdigim', 'Benim verdiğim')}${seg('izledigim', 'İzlediğim')}${seg('hepsi', 'Tüm ekip')}${seg('atanmadi', 'Atanmamış')}</nav>`}${kpi}${suzgec}${yukKart}${govde || (gorunum === 'liste' ? bosluk : '')}
<form class="g-ozet" method="post" action="/gorevler/ozet">${f}<input type="hidden" name="ac" value="${ozet?.gorev_ozet ? '0' : '1'}"><span class="muted">${ozet?.gorev_ozet ? '📬 Günlük özet açık: hafta içi sabah 08.00’de bugünkü ve geciken işleriniz e-postanıza gelir.' : '📭 İsterseniz bugünkü ve geciken işleriniz hafta içi her sabah 08.00’de e-postanıza gelsin.'}</span><button class="ghost">${ozet?.gorev_ozet ? 'Özeti kapat' : 'Özeti aç'}</button></form>`, '/gorevler'));
  });
  route('POST', '/gorevler/ozet', async (ctx, res) => { need(ctx, ...EKIP); await q('UPDATE users SET gorev_ozet=$1 WHERE id=$2', [ctx.body.ac === '1', ctx.user.id]); redirect(res, '/gorevler'); });

  // ---------- işlemler ----------
  async function tasi(ctx, x, adim) {
    const y = K.ertele(x, adim); if (!y) throw new HttpError(400, 'Erteleme süresi geçersiz.');
    await q('UPDATE tasks SET due_date=$1, due_time=$2 WHERE id=$3', [y.d, y.h, x.id]);
    await audit(ctx, 'task.snooze', { id: x.id, degisen: { teslim: [[x.due_d, x.due_h].filter(Boolean).join(' '), [y.d, y.h].filter(Boolean).join(' ')] } });
  }
  route('POST', '/gorev/:id/ertele', async (ctx, res, p) => { need(ctx, ...STAFF); const x = await gorev(ctx, int(p.id)); await tasi(ctx, x, ctx.body.adim); redirect(res, K.guvenliYol(ctx.body.back, `/gorev/${x.id}`)); });
  route('POST', '/gorev/:id/bekliyor', async (ctx, res, p) => {
    need(ctx, ...EKIP); const x = await gorev(ctx, int(p.id)); const v = ctx.body.kaldir ? null : nn(ctx.body.neden)?.slice(0, 120); if (!ctx.body.kaldir && !v) throw new HttpError(400, 'Neyi beklediğinizi yazın.');
    await q('UPDATE tasks SET bekliyor=$1 WHERE id=$2', [v || null, x.id]); await audit(ctx, 'task.wait', { id: x.id, degisen: { bekliyor: [x.bekliyor, v || null] } }); redirect(res, `/gorev/${x.id}`);
  });
  route('POST', '/gorev/:id/izle', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await gorev(ctx, int(p.id)); const v = await one('SELECT rol FROM task_people WHERE task_id=$1 AND user_id=$2', [x.id, ctx.user.id]);
    if (v?.rol === 'izleyen') await q('DELETE FROM task_people WHERE task_id=$1 AND user_id=$2', [x.id, ctx.user.id]); else if (!v && x.assignee_id !== ctx.user.id) await kisiYaz(x.id, ctx.user.id, 'izleyen');
    redirect(res, `/gorev/${x.id}`);
  });
  route('POST', '/gorev/:id/kisiler', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await gorev(ctx, int(p.id)); const once = await all('SELECT user_id, rol FROM task_people WHERE task_id=$1', [x.id]); const kisiler = await ekip(ctx.user.agency_id); const yeni = [], cikan = [];
    for (const k of kisiler) { if (k.id === x.assignee_id) continue; const v = ctx.body['r_' + k.id]; const rol = v === 'sorumlu' || (v === 'izleyen' && k.role !== 'freelancer') ? v : null; const e = once.find(o => o.user_id === k.id)?.rol || null; if (rol === e) continue;
      if (rol) await kisiYaz(x.id, k.id, rol); else await q('DELETE FROM task_people WHERE task_id=$1 AND user_id=$2', [x.id, k.id]); if (rol === 'sorumlu') yeni.push(k); else if (e === 'sorumlu') cikan.push(k); }
    if (yeni.length || cikan.length) await audit(ctx, 'task.people', { id: x.id, yeni: yeni.map(k => k.id), degisen: { sorumlu: [cikan.map(k => k.name).join(', ') || null, yeni.map(k => k.name).join(', ') || null] } });
    redirect(res, `/gorev/${x.id}#kisiler`);
  });
  route('POST', '/gorevler/toplu', async (ctx, res) => {
    need(ctx, ...STAFF); const ids = Object.keys(ctx.body).filter(k => /^g_\d+$/.test(k)).map(k => Number(k.slice(2))).slice(0, 200); const is = ctx.body.islem; if (!ids.length) throw new HttpError(400, 'Önce en az bir görev seçin.');
    const kisi = is === 'ata' ? (await kisiSec(ctx, { ['k_' + int(ctx.body.kisi)]: '1' }, 'k_'))[0] : null; if (is === 'ata' && !kisi) throw new HttpError(400, 'Görevin verileceği kişiyi seçin.');
    if (!['bitti', 'ata'].includes(is) && !K.ERTELE[is]) throw new HttpError(400, 'İşlem geçersiz.');
    for (const id of ids) { const x = await gorev(ctx, id).catch(() => null); if (!x) continue;
      if (is === 'ata') { if (x.assignee_id === kisi.id) continue; await q('UPDATE tasks SET assignee_id=$1 WHERE id=$2', [kisi.id, id]); await q('DELETE FROM task_people WHERE task_id=$1 AND user_id=$2', [id, kisi.id]); await audit(ctx, 'task.update', { id, assignee: kisi.id }); }
      else if (x.status === 'bitti' || K.sirasiYok(x)) continue;
      else if (is === 'bitti') { await q(`UPDATE tasks SET status='bitti' WHERE id=$1`, [id]); await audit(ctx, 'task.status', { id, status: 'bitti', from: x.status }); } else await tasi(ctx, x, is); }
    redirect(res, K.guvenliYol(ctx.body.back));
  });
  route('POST', '/gorev/:id/dosya', async (ctx, res, p) => { need(ctx, ...EKIP); const x = await gorev(ctx, int(p.id)); const n = await dosyaEkle(ctx, x.id, dosyaBak(ctx.files)); if (!n) throw new HttpError(400, 'Önce dosya seçin.'); await audit(ctx, 'task.file', { id: x.id, count: n }); redirect(res, `/gorev/${x.id}#dosyalar`); });
  const dosyaBul = async (ctx, id) => { const f = await one('SELECT * FROM task_files WHERE id=$1 AND agency_id=$2', [id, ctx.user.agency_id]); if (!f) throw new HttpError(404, 'Dosya bulunamadı.'); const x = await gorev(ctx, f.task_id); return [f, x]; };
  route('GET', '/gorev-dosya/:id', async (ctx, res, p) => {
    need(ctx, ...EKIP); const [f] = await dosyaBul(ctx, int(p.id)); const ad = encodeURIComponent(f.name);
    res.writeHead(200, { 'Content-Type': f.mime, 'Content-Length': f.data.length, 'Content-Disposition': `attachment; filename="${ad}"; filename*=UTF-8''${ad}`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; sandbox" }); res.end(f.data);
  });
  route('POST', '/gorev-dosya/:id/sil', async (ctx, res, p) => {
    need(ctx, ...EKIP); const [f, x] = await dosyaBul(ctx, int(p.id)); if (f.user_id !== ctx.user.id && ctx.user.role !== 'admin') throw new HttpError(403, 'Dosyayı yalnız ekleyen kişi ya da yönetici silebilir.');
    await q('DELETE FROM task_files WHERE id=$1', [f.id]); await audit(ctx, 'task.file', { id: x.id, count: -1 }); redirect(res, `/gorev/${x.id}#dosyalar`);
  });
  // Açık sayfada yeni bildirim balonu (gorev-ui.js iki dakikada bir sorar).
  route('GET', '/gorevler/uyari', async (ctx, res) => {
    need(ctx, ...EKIP); const son = new Date(qp(ctx, 'son')); const bas = Number.isNaN(+son) ? new Date() : son;
    const l = await all(`SELECT id, title, body FROM notifications WHERE user_id=$1 AND read_at IS NULL AND created_at > $2 ORDER BY created_at DESC LIMIT 3`, [ctx.user.id, bas]);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ simdi: new Date().toISOString(), l }));
  });

  // ---------- görev sayfasının parçaları (ext-work.js çağırır) ----------
  const ALAN = { baslik: 'Ad', durum: 'Durum', sorumlu: 'Sorumlu', teslim: 'Teslim', oncelik: 'Öncelik', aciklama: 'Açıklama', bekliyor: 'Bekliyor', etiket: 'Etiket' };
  const OLAY = { 'task.create': ['✨', 'Görevi açtı'], 'task.template': ['📋', 'Şablondan açtı'], 'task.meeting': ['🗒️', 'Toplantı notundan açtı'], 'task.repeat': ['🔁', 'Tekrar kurdu'], 'task.update': ['✏️', 'Düzenledi'], 'task.status': ['🔄', 'Durumu değiştirdi'], 'task.note': ['💬', 'Not yazdı'], 'task.snooze': ['⏰', 'Erteledi'], 'task.people': ['👥', 'Kişileri değiştirdi'], 'task.file': ['📎', 'Dosyaları değiştirdi'], 'task.wait': ['⏳', 'Bekleme durumunu değiştirdi'], 'task.time': ['⏱️', 'Süre kaydetti'], 'task.overdue': ['🚨', 'Süresi geçti, haber verildi'] };
  async function sayfa(ctx, x) {
    const y = K.yetki(ctx.user, x); const f = csrfField(ctx); const ekipten = STAFF.includes(ctx.user.role);
    const [kis, dos, gec, kisiler, acan] = await Promise.all([all(`SELECT x.user_id, x.rol, u.name FROM task_people x JOIN users u ON u.id=x.user_id WHERE x.task_id=$1 ORDER BY u.name`, [x.id]), all('SELECT f.id, f.name, f.size, f.user_id, f.created_at, u.name kim FROM task_files f LEFT JOIN users u ON u.id=f.user_id WHERE f.task_id=$1 ORDER BY f.id', [x.id]),
      y.gecmis ? all(`SELECT a.action, a.detail, a.created_at, u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id WHERE a.action LIKE 'task.%' AND a.detail->>'id'=$1 AND a.agency_id=$2 ORDER BY a.id DESC LIMIT 60`, [String(x.id), ctx.user.agency_id]) : [], ekipten ? ekip(ctx.user.agency_id) : [], x.creator_id ? one('SELECT name FROM users WHERE id=$1', [x.creator_id]) : null]);
    const v = K.vade(x); const izliyor = kis.some(k => k.user_id === ctx.user.id && k.rol === 'izleyen'); const sorumlu = x.kisiler.some(k => k.id === ctx.user.id);
    const takvimAn = (e) => new Date(e).toISOString().replace(/[-:]|\.\d{3}/g, ''); const g = x.due_d && (x.due_h ? `${takvimAn(K.an(x.due_d, x.due_h))}/${takvimAn(K.an(x.due_d, x.due_h) + 1800e3)}` : `${x.due_d.replace(/-/g, '')}/${K.gunEkle(x.due_d, 1).replace(/-/g, '')}`);
    const ust = `<div class="g-arac">${ekipten && x.status !== 'bitti' ? `<form class="g-ert" method="post" action="/gorev/${x.id}/ertele">${f}<span>⏰ Ertele</span>${Object.entries(K.ERTELE).map(([k, ad]) => `<button class="ghost" name="adim" value="${k}">${ad}</button>`).join('')}</form>` : ''}
${ekipten && !sorumlu ? `<form method="post" action="/gorev/${x.id}/izle">${f}<button class="ghost">${izliyor ? '👁️ İzlemeyi bırak' : '👁️ İzle'}</button></form>` : ''}${g ? `<a class="btn ghost" href="https://calendar.google.com/calendar/render?${h(new URLSearchParams({ action: 'TEMPLATE', text: x.title, dates: g }).toString())}" target="_blank" rel="noopener noreferrer">📆 Google Takvim’e ekle</a>` : ''}${ekipten && d.hatirlat ? await d.hatirlat.goreve(ctx, x) : ''}</div>
${x.bekliyor ? `<form class="g-bekk" method="post" action="/gorev/${x.id}/bekliyor">${f}<span>⏳ <b>Bekliyor:</b> ${h(x.bekliyor)}</span><button class="ghost" name="kaldir" value="1">Bekleme bitti</button></form>` : x.status !== 'bitti' ? `<details class="add g-bekle"><summary>Bir şey bekliyorsanız işaretleyin</summary><form class="row" method="post" action="/gorev/${x.id}/bekliyor">${f}<label class="wide">Neyi bekliyorsunuz?<input name="neden" required maxlength="120" placeholder="Örn. müşteriden logo dosyası"></label><button>Bekliyor yap</button></form></details>` : ''}${await plan.gorevSatiri(ctx, x)}`;
    const dosyaKart = `<section class="card" id="dosyalar"><h2>Dosyalar <span class="muted">${dos.length}</span></h2>${dos.map(k => `<div class="line"><span class="grow"><a href="/gorev-dosya/${k.id}"><strong>📎 ${h(k.name)}</strong></a><span class="muted">${boyutYaz(k.size)} · ${h(k.kim || 'Silinmiş kullanıcı')} · ${saatli(k.created_at)}</span></span>${k.user_id === ctx.user.id || ctx.user.role === 'admin' ? `<form method="post" action="/gorev-dosya/${k.id}/sil" data-confirm="Dosya silinsin mi?">${f}<button class="textbtn" aria-label="${h(t`Sil: ${k.name}`)}">Sil</button></form>` : ''}</div>`).join('')}
<form class="row" method="post" action="/gorev/${x.id}/dosya" enctype="multipart/form-data">${f}<label class="wide">Dosya ekle<input type="file" name="files" multiple required accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.docx,.xlsx,.pptx,.zip,.txt,.csv"></label><button class="ghost">Yükle</button></form></section>`;
    const rolSec = (k) => { const r = kis.find(o => o.user_id === k.id)?.rol || ''; return `<label class="g-rol"><span>${h(k.name)}<small>${ROLE[k.role]}</small></span><select name="r_${k.id}"><option value="">Yok</option><option value="sorumlu"${r === 'sorumlu' ? ' selected' : ''}>Sorumlu</option>${k.role === 'freelancer' ? '' : `<option value="izleyen"${r === 'izleyen' ? ' selected' : ''}>İzleyen</option>`}</select></label>`; };
    const izle = kis.filter(k => k.rol === 'izleyen'); const refHref = x.ref_url && refAc(ctx, x) ? x.ref_url : '';
    const yan = `<section id="kisiler"><h2>Kişiler</h2><dl class="kv"><dt>Sorumlu</dt><dd>${x.kisiler.map(k => h(k.ad)).join(', ') || 'Atanmadı'}</dd><dt>İzleyen</dt><dd>${izle.map(k => h(k.name)).join(', ') || '—'}</dd><dt>Açan</dt><dd>${h(acan?.name || 'Arvela OS')}</dd></dl>${ekipten ? `<details class="add"><summary>Kişi ekle ya da çıkar</summary><form class="stack" method="post" action="/gorev/${x.id}/kisiler">${f}${kisiler.filter(k => k.id !== x.assignee_id).map(rolSec).join('') || '<p class="muted">Ekipte başka kişi yok.</p>'}<p class="muted">Asıl sorumlu “Düzenle” formundan değişir.</p><div><button>Kaydet</button></div></form></details>` : ''}</section>
${x.ref_type && ekipten ? `<section><h2>Bağlı kayıt</h2><p>${K.REF_AD[x.ref_type]?.[0] || '🔗'} ${refHref ? `<a href="${h(refHref)}">${h(x.ref_label)}</a>` : h(x.ref_label)}</p></section>` : ''}
${y.gecmis ? `<section><details><summary><h2 class="g-ici">Geçmiş <span class="muted">${gec.length}</span></h2></summary><ol class="g-gecmis">${gec.map(k => { const [e, ad] = OLAY[k.action] || ['•', k.action]; const dt = k.detail || {}; const kim = k.name || (dt.via === 'api' ? 'API' : 'Arvela OS'); const fark = Object.entries(dt.degisen || {}).map(([a, [o, n]]) => `<span>${ALAN[a] || a}: ${o == null || o === '' ? '—' : a === 'durum' ? TK_ST[o] || h(o) : h(o)} → ${n == null || n === '' ? '—' : a === 'durum' ? TK_ST[n] || h(n) : h(n)}</span>`).join('') || (dt.status && TK_ST[dt.status] ? `<span>${dt.from && TK_ST[dt.from] ? TK_ST[dt.from] + ' → ' : ''}${TK_ST[dt.status]}</span>` : ''); return `<li><i aria-hidden="true">${e}</i><div><b>${h(kim)}</b> ${ad}${fark}<time>${saatli(k.created_at)}</time></div></li>`; }).join('')}</ol></details></section>` : ''}`;
    return { v, ust, dosyaKart, yan, sil: y.sil };
  }

  // Kayıt sayfalarının altındaki "Bu sayfanın görevleri" (server.js her sayfadan önce hazırlar, layout yerleştirir).
  async function sayfaGorevleri(ctx) {
    if (!STAFF.includes(ctx.user?.role)) return ''; const r = K.yoldanRef(ctx.url.pathname); if (!r || r.tur === 'proje') return '';
    if (['teklif', 'fatura'].includes(r.tur) && ctx.user.role !== 'admin') return '';
    const a = ctx.user.agency_id; const kosul = r.tur === 'musteri' || r.tur === 'aday' ? `(t.project_id IS NULL AND t.client_id=$2)` : r.tur === 'sayfa' ? `(t.ref_type='sayfa' AND t.ref_url=$2)` : `(t.ref_type='${r.tur}' AND t.ref_id=$2)`; // tur sabit listeden gelir
    const l = await all(`SELECT ${SECIM} ${KAYNAK} WHERE t.agency_id=$1 AND ${kosul} AND (t.status<>'bitti' OR t.done_at > now() - interval '30 days') ${SIRA} LIMIT 60`, [a, r.tur === 'sayfa' ? r.url : r.id]);
    const acik = l.filter(x => x.status !== 'bitti'), biten = l.filter(x => x.status === 'bitti'); if (r.tur === 'sayfa' && !acik.length) return '';
    const ad = { musteri: 'Bu müşterinin görevleri', aday: 'Bu adayın görevleri', teklif: 'Bu teklifin görevleri', fatura: 'Bu faturanın görevleri', paket: 'Bu paketin görevleri', karar: 'Bu kararın görevleri', katalog: 'Bu hizmetin görevleri', sayfa: 'Bu sayfanın görevleri' }[r.tur];
    return `<section class="g-kutu" id="sayfa-gorev"><div class="g-gb"><h2 class="g-bas">✅ ${ad} <span class="muted">${acik.length}</span></h2><div class="g-gbd">${r.tur === 'musteri' ? `<a class="btn ghost" href="/toplanti?yer=m${r.id}">🗒️ Toplantı notundan</a><a class="btn ghost" href="/gorevler/sablonlar?yer=m${r.id}">📋 Şablondan</a>` : ''}<a class="btn ghost" href="/gorevler/yeni?yol=${encodeURIComponent(r.url)}" data-gorev>+ Görev ekle</a></div></div>${acik.length ? `<div class="rows g-rows">${acik.map(x => satir(ctx, x, { sade: true })).join('')}</div>` : '<p class="muted">Açık görev yok. Buradan ya da Ctrl + G ile eklediğiniz görev bu sayfaya bağlanır.</p>'}${biten.length ? `<details><summary>${t`Son 30 günde biten ${biten.length} iş`}</summary><div class="rows g-rows">${biten.map(x => satir(ctx, x, { sade: true })).join('')}</div></details>` : ''}</section>`;
  }

  // ---------- zamanlı işler ----------
  async function gecikmeler() {
    const l = await all(`UPDATE tasks t SET gecikme_bildirildi=now() WHERE t.gecikme_bildirildi IS NULL AND ${GEC} RETURNING t.id, t.agency_id`);
    for (const x of l) await audit(sistem(x.agency_id), 'task.overdue', { id: x.id }); return l.length;
  }
  // Hafta içi 08.00-12.00 arasında, isteyen kişiye günde bir kez.
  async function ozetler(now = new Date()) {
    const i = K.istanbul(now); const gun = new Date(i.d + 'T12:00:00Z').getUTCDay(); if (gun === 0 || gun === 6 || i.h < '08:00' || i.h >= '12:00') return 0; let n = 0;
    for (const u of await all(`UPDATE users SET gorev_ozet_gun=$1 WHERE gorev_ozet AND active AND role<>'client' AND gorev_ozet_gun IS DISTINCT FROM $1::date RETURNING id, agency_id, name, email, role`, [i.d])) {
      const l = await all(`SELECT ${SECIM} ${KAYNAK} WHERE t.agency_id=$1 AND ${benim(2)} AND ${ACIK} AND t.due_date <= ${BUGUN} ${SIRA} LIMIT 40`, [u.agency_id, u.id]); if (!l.length) continue;
      const li = l.map(x => `<li style="margin:0 0 8px"><a href="${kok}/gorev/${x.id}" style="color:#7A5A1E;font-weight:600">${h(x.title)}</a><br><span style="color:#5E5849">${h([K.vade(x, now).yaz, x.project || (u.role === 'freelancer' ? '' : x.client || x.ref_label)].filter(Boolean).join(' · '))}</span></li>`).join('');
      await sendMail(u.agency_id, { to: u.email, kind: 'gorev-ozet', subject: `Bugün ${l.length} işiniz var`, html: `<div style="font-family:Arial,sans-serif;color:#141A22;font-size:15px;line-height:1.5"><p>Günaydın ${h(ad1(u.name))},</p><p>Bugünkü ve geciken işleriniz:</p><ul style="padding-left:18px">${li}</ul><p><a href="${kok}/gorevler" style="color:#7A5A1E">Görevleri aç</a></p><p style="color:#5E5849;font-size:13px">Bu özeti Görevler sayfasının altından kapatabilirsiniz.</p></div>` }); n++;
    }
    return n;
  }
  if (!d.noTimer) setInterval(() => gecikmeler().then(() => plan.tekrarlar()).then(() => ozetler()).catch((e) => console.error('görev zamanlayıcı:', e.message)), 5 * 60e3).unref?.();
  return { bul: gorev, sayfa, sayfaGorevleri, gecikmeler, ozetler, tekrarlar: plan.tekrarlar };
}
