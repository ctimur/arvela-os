// Arvela OS — görevde süre tutma ve müşteri başına kârlılık (0.47).
// Süreyi yönetici ve çalışan tutar; freelancer süresini iş paketine yazar. Maliyet ve kâr yalnız yöneticiye görünür.
import { t } from './i18n.js';
import { hm, packageValue, parseDuration } from './ext-freelance.js';

const GUN = `(now() AT TIME ZONE 'Europe/Istanbul')::date`;
export const EN_UZUN = 720; // unutulan sayaç en çok 12 saat yazar
export const bitisDakika = (basla, simdi = Date.now()) => Math.min(EN_UZUN, Math.max(1, Math.round((simdi - new Date(basla)) / 60000)));

// Saat maliyeti girilmeden yazılan sürelere, maliyet ilk girildiğinde o günkü değer bir kez yazılır; sonraki değişiklik eski ayları oynatmaz.
export const MALIYET_YAZ = 'UPDATE task_time e SET ucret=u.saat_ucreti FROM users u WHERE u.id=e.user_id AND e.ucret IS NULL AND e.dakika IS NOT NULL AND u.saat_ucreti IS NOT NULL';

export async function migrateSure({ q }) {
  await q('ALTER TABLE users ADD COLUMN IF NOT EXISTS saat_ucreti INT CHECK (saat_ucreti >= 0)');
  // Görev silinse de süre ve maliyet müşteride kalır; bu yüzden müşteri kayda yazılır.
  await q(`CREATE TABLE IF NOT EXISTS task_time (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, task_id INT REFERENCES tasks(id) ON DELETE SET NULL, client_id INT REFERENCES clients(id) ON DELETE SET NULL,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, gun DATE NOT NULL, basla TIMESTAMPTZ, dakika INT CHECK (dakika BETWEEN 1 AND 1440), ucret INT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q('CREATE UNIQUE INDEX IF NOT EXISTS task_time_acik ON task_time(user_id) WHERE dakika IS NULL'); // kişi başına tek açık sayaç
  await q('CREATE INDEX IF NOT EXISTS task_time_gorev ON task_time(task_id)'); await q('CREATE INDEX IF NOT EXISTS task_time_ay ON task_time(agency_id, gun)');
  await q(MALIYET_YAZ);
}

// Müşteri başına satırlar. sureler: {cid, ad, dakika, maliyet, eksik}, paketler: {cid, ad, ...paket}, faturalar: {cid, ad, tutar}
export function karlilik({ faturalar = [], sureler = [], paketler = [] }) {
  const m = new Map(); const satir = (x) => { const k = x.cid || 0; if (!m.has(k)) m.set(k, { cid: k, ad: x.ad || '', gelir: 0, dakika: 0, ekip: 0, freelancer: 0, eksik: false }); return m.get(k); };
  for (const x of faturalar) satir(x).gelir += Number(x.tutar) || 0;
  for (const x of sureler) { const s = satir(x); s.dakika += Number(x.dakika) || 0; s.ekip += Number(x.maliyet) || 0; s.eksik ||= !!x.eksik; }
  for (const x of paketler) satir(x).freelancer += packageValue(x, Number(x.minutes) || 0);
  const l = [...m.values()].map(s => ({ ...s, ekip: Math.round(s.ekip), kar: s.gelir - Math.round(s.ekip) - s.freelancer })).map(s => ({ ...s, marj: s.gelir ? Math.round(s.kar / s.gelir * 100) : null }));
  return l.sort((a, b) => b.kar - a.kar || a.ad.localeCompare(b.ad, 'tr'));
}

export const SURE_CSS = `.sayac{white-space:nowrap}.sayac::before{content:"";width:8px;height:8px;border-radius:50%;background:#D9534F;flex:none}@media (max-width:900px){.sayac.btn{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:30;background:var(--surf);color:var(--ink);box-shadow:0 6px 20px rgba(0,0,0,.28)}}
.kr-cubuk{display:block;height:8px;border-radius:4px;background:var(--line);overflow:hidden;min-width:90px}.kr-cubuk i{display:block;height:100%;background:var(--gold)}.kr-cubuk.eksi i{background:var(--bad,#B4413C)}`;

export function registerSure(d) {
  const { route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, STAFF, audit, fmtDate, fmtMoney, gorevBul } = d; const tl = (n) => `${fmtMoney(n)} TL`;
  const kapat = async (kosul, deger) => { for (const x of await all(`SELECT id, basla FROM task_time WHERE dakika IS NULL AND ${kosul}`, deger)) await q('UPDATE task_time e SET dakika=$1, ucret=(SELECT saat_ucreti FROM users WHERE id=e.user_id) WHERE id=$2 AND dakika IS NULL', [bitisDakika(x.basla), x.id]); };
  const unutulan = () => kapat(`basla < now() - make_interval(mins => $1)`, [EN_UZUN]); // durdurulmayan sayaç 12 saatte yazılıp kapanır
  if (!d.noTimer) setInterval(() => unutulan().catch((e) => console.error('sayaç:', e.message)), 5 * 60e3).unref?.();
  const don = (res, x) => redirect(res, `/gorev/${x.id}#sure`);

  route('POST', '/gorev/:id/sayac', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await gorevBul(ctx, int(p.id)); const u = ctx.user;
    await kapat('user_id=$1', [u.id]); // başka görevde açık sayaç varsa yazılıp kapanır
    if (ctx.body.dur !== '1') { if (x.status === 'bitti') throw new HttpError(400, 'Biten görevde sayaç başlatılamaz.'); await q(`INSERT INTO task_time (agency_id, task_id, client_id, user_id, gun, basla) VALUES ($1,$2,$3,$4,${GUN},now()) ON CONFLICT DO NOTHING`, [u.agency_id, x.id, x.client_id || null, u.id]); }
    await audit(ctx, 'task.time', { id: x.id }); don(res, x);
  });
  route('POST', '/gorev/:id/sure', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await gorevBul(ctx, int(p.id)); const dk = parseDuration(ctx.body.sure); if (!dk || dk < 1 || dk > 1440) throw new HttpError(400, 'Süre anlaşılmadı. Örnek: 1:30, 1,5 ya da 90dk');
    const gun = String(ctx.body.gun || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(gun) || Number.isNaN(Date.parse(gun)) || Date.parse(gun) > Date.now() + 864e5) throw new HttpError(400, 'Gün geçersiz.');
    await q('INSERT INTO task_time (agency_id, task_id, client_id, user_id, gun, dakika, ucret) VALUES ($1,$2,$3,$4,$5,$6,(SELECT saat_ucreti FROM users WHERE id=$4))', [ctx.user.agency_id, x.id, x.client_id || null, ctx.user.id, gun, dk]);
    await audit(ctx, 'task.time', { id: x.id, minutes: dk }); don(res, x);
  });
  route('POST', '/gorev/:id/sure/:kayit/sil', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await gorevBul(ctx, int(p.id)); const r = await one('DELETE FROM task_time WHERE id=$1 AND task_id=$2 AND (user_id=$3 OR $4) RETURNING dakika', [int(p.kayit), x.id, ctx.user.id, ctx.user.role === 'admin']); if (!r) throw new HttpError(404, 'Süre kaydı bulunamadı.');
    await audit(ctx, 'task.time', { id: x.id, minutes: -(r.dakika || 0) }); don(res, x);
  });

  // Görev sayfasındaki kart: sayaç, elle ekleme, kayıtlar.
  async function kart(ctx, x) {
    if (!STAFF.includes(ctx.user.role)) return ''; const f = csrfField(ctx); const l = await all('SELECT e.*, u.name kim FROM task_time e JOIN users u ON u.id=e.user_id WHERE e.task_id=$1 ORDER BY e.gun DESC, e.id DESC', [x.id]);
    const acik = l.find(e => e.dakika == null && e.user_id === ctx.user.id); const top = l.reduce((a, e) => a + (e.dakika || 0), 0); const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
    return `<section class="card" id="sure"><h2>⏱️ Süre <span class="muted">${hm(top)}</span></h2><div class="row">${acik ? `<form method="post" action="/gorev/${x.id}/sayac">${f}<input type="hidden" name="dur" value="1"><button class="gold">Sayacı durdur</button></form><span class="muted">${h(t`${hm(bitisDakika(acik.basla))} oldu`)}</span>` : x.status !== 'bitti' ? `<form method="post" action="/gorev/${x.id}/sayac">${f}<button class="gold">Sayacı başlat</button></form>` : ''}</div>
<details class="add"><summary>Süreyi elle ekle</summary><form class="row" method="post" action="/gorev/${x.id}/sure">${f}<label>Süre<input name="sure" required maxlength="10" placeholder="1:30 ya da 90dk"></label><label>Gün<input type="date" name="gun" value="${bugun}" max="${bugun}" required></label><button>Ekle</button></form></details>
${l.map(e => `<div class="line"><span class="grow"><strong>${e.dakika == null ? 'Sayaç açık' : hm(e.dakika)}</strong><span class="muted">${h(e.kim)} · ${fmtDate(e.gun)}${e.basla && e.dakika === EN_UZUN ? ' · 12 saatte kesildi, kontrol edin' : ''}</span></span>${e.user_id === ctx.user.id || ctx.user.role === 'admin' ? `<form method="post" action="/gorev/${x.id}/sure/${e.id}/sil" data-confirm="Süre kaydı silinsin mi?">${f}<button class="textbtn" aria-label="${h(t`Süreyi sil: ${e.kim}`)}">Sil</button></form>` : ''}</div>`).join('') || '<p class="muted">Henüz süre yok. Çalışmaya başlarken sayacı açın; başka göreve geçince kendiliğinden durur.</p>'}</section>`;
  }
  // Üst çubuktaki açık sayaç
  async function rozet(ctx) {
    if (!STAFF.includes(ctx.user?.role)) return ''; const e = await one('SELECT e.basla, e.task_id, k.title FROM task_time e JOIN tasks k ON k.id=e.task_id WHERE e.user_id=$1 AND e.dakika IS NULL', [ctx.user.id]);
    return e ? `<a class="btn ghost sayac" href="/gorev/${e.task_id}#sure" title="${h(e.title)}" aria-label="${h(t`Sayaç açık: ${e.title}`)}">⏱️ <span>${hm(bitisDakika(e.basla))}</span></a>` : '';
  }
  // Biten görevde açık sayaç kalmaz.
  async function onAudit(ctx, action, detail = {}) { if (detail.status === 'bitti' && ['task.status', 'task.update'].includes(action) && Number(detail.id)) await kapat('task_id=$1', [Number(detail.id)]); }

  route('GET', '/karlilik', async (ctx, res) => {
    need(ctx, 'admin'); const a = ctx.user.agency_id; const bu = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 7); const ist = ctx.url.searchParams.get('ay') || ''; const ay = /^20\d{2}-(0[1-9]|1[0-2])$/.test(ist) ? ist : bu;
    const FAT = `FROM invoices i JOIN clients c ON c.id=i.client_id WHERE i.agency_id=$1 AND i.status IN ('gonderildi','odendi') AND COALESCE(i.period, to_char(i.issue_date,'YYYY-MM'))=$2`;
    const [faturalar, avro, sureler, paketler] = await Promise.all([
      all(`SELECT c.id cid, c.name ad, (SELECT COALESCE(sum(qty*unit_price),0) FROM invoice_items WHERE invoice_id=i.id)::float8 tutar ${FAT} AND i.currency='TRY'`, [a, ay]), one(`SELECT count(*)::int n ${FAT} AND i.currency<>'TRY'`, [a, ay]),
      all(`SELECT e.client_id cid, c.name ad, sum(e.dakika)::int dakika, sum(e.dakika/60.0*COALESCE(e.ucret, 0))::float8 maliyet, bool_or(e.ucret IS NULL) eksik FROM task_time e LEFT JOIN clients c ON c.id=e.client_id WHERE e.agency_id=$1 AND e.dakika IS NOT NULL AND to_char(e.gun,'YYYY-MM')=$2 GROUP BY 1,2`, [a, ay]),
      all(`SELECT p.client_id cid, c.name ad, w.pay_type, w.amount, w.hourly_rate, w.hour_cap, COALESCE((SELECT sum(minutes) FROM time_entries WHERE package_id=w.id),0)::int minutes FROM work_packages w LEFT JOIN projects p ON p.id=w.project_id LEFT JOIN clients c ON c.id=p.client_id WHERE w.agency_id=$1 AND w.status='onaylandi' AND to_char(w.approved_at AT TIME ZONE 'Europe/Istanbul','YYYY-MM')=$2`, [a, ay])]);
    const l = karlilik({ faturalar, sureler, paketler }); const T = l.reduce((s, x) => ({ gelir: s.gelir + x.gelir, mal: s.mal + x.ekip + x.freelancer, kar: s.kar + x.kar, dk: s.dk + x.dakika }), { gelir: 0, mal: 0, kar: 0, dk: 0 });
    const ust = Math.max(1, ...l.map(x => Math.abs(x.kar))); const kutu = (ad, v, ton = '') => `<div class="card"><span class="muted">${ad}</span><span class="stat"${ton ? ` style="color:${ton}"` : ''}>${v}</span></div>`;
    send(res, 200, layout(ctx, 'Kârlılık', `<div class="page-head"><div><h1>Kârlılık</h1><p class="muted lead">Gelir, ekip süresi ve freelancer maliyeti müşteri başına yan yana.</p></div><form class="row" method="get"><label>Hangi ay<input type="month" name="ay" value="${ay}" max="${bu}"></label><button class="ghost">Göster</button></form></div>
<div class="grid">${kutu('💰 Gelir (KDV hariç)', tl(T.gelir))}${kutu('👥 Maliyet', tl(T.mal))}${kutu('⛵ Kazanç', tl(T.kar), T.kar < 0 ? 'var(--bad,#B4413C)' : '')}${kutu('⏱️ Süre', hm(T.dk))}</div>
${l.some(x => x.eksik) ? '<p class="flash">Süre yazan ama saat maliyeti girilmemiş kişi var; kârlar olduğundan yüksek görünür. <a href="/ekip">Saat maliyetlerini girin</a></p>' : ''}${avro?.n ? `<p class="muted">${t`${avro.n} avro fatura bu tabloya katılmadı.`}</p>` : ''}
${l.length ? `<div class="tbl"><table><tr><th>Müşteri</th><th>Gelir</th><th>Süre</th><th>Ekip maliyeti</th><th>Freelancer</th><th>Kazanç</th><th>Marj</th></tr>${l.map(x => `<tr><td>${x.cid ? `<a href="/musteriler/${x.cid}"><strong>${h(x.ad)}</strong></a>` : '<strong>Ajans içi</strong>'}</td><td>${tl(x.gelir)}</td><td>${hm(x.dakika)}</td><td>${tl(x.ekip)}</td><td>${tl(x.freelancer)}</td><td><strong>${tl(x.kar)}</strong><span class="kr-cubuk${x.kar < 0 ? ' eksi' : ''}" aria-hidden="true"><i style="width:${Math.round(Math.abs(x.kar) / ust * 100)}%"></i></span></td><td>${x.marj == null ? '—' : `%${x.marj}`}</td></tr>`).join('')}</table></div>` : '<div class="card"><p class="muted">Bu ayda fatura, süre ya da onaylanan iş paketi yok.</p></div>'}
<p class="muted">Gelir: gönderilen ve ödenen TL faturalar. Freelancer: o ay onaylanan iş paketleri. Kira, reklam ve yazılım giderleri dahil değildir.</p>`, '/karlilik'));
  });
  return { unutulan, kart, rozet, onAudit };
}
