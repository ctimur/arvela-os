// Arvela OS — Ufuk teması (0.41): altı başlıklı menü, Boğaz fotoğrafı, yelkenliler ve grafikler.
// Yalnız Ufuk seçiliyken çalışır; diğer temaların iskeleti ve sayfaları değişmez. Stiller ufuk-css.js'te.
// Fotoğraflar Pexels lisanslıdır (app/ufuk); müşterinin kendi fotoğrafı değildir, sektöre göre seçilir.
import fs from 'node:fs';
import { navGroups } from './ext-look.js';
import { buildPulse } from './ext-today.js';
import { STAGES, OPEN_STAGES } from './ext-crm.js';
import { siteHealth } from './ext-sites.js';
import { flowState } from './ext-flow.js';
import { t, locale } from './i18n.js';

const FOTO = ['ufuk', 'ufuk-dik', 'gunbatimi', 'vapur', 'bogaz', 'galata', 'sabah', 'firin', 'corek', 'cay', 'villa', 'avlu', 'klinik', 'planlama', 'cekim', 'masa', 'ogle', 'fotograf',
  'marti', 'marti-dik', 'iskele-vapur', 'galata-gunduz', 'iskele', 'yelken', 'masa-gunduz'];
// Açık modda aynı bölümün gündüz fotoğrafı; listede olmayan fotoğraf iki modda da aynıdır.
const GUNDUZ = { ufuk: 'marti', 'ufuk-dik': 'marti-dik', vapur: 'iskele-vapur', galata: 'galata-gunduz', gunbatimi: 'iskele', masa: 'masa-gunduz' };
// Grafik renkleri ufuk-css.js'teki değişkenlerden gelir; koyu ve açık modda kendiliğinden değişir.
const CH = 'var(--gr-ana)', KIRMIZI = 'var(--gr-kir)', YESIL = 'var(--gr-ok)', IZ = 'var(--track)', METIN = 'var(--ink)', SOLUK = 'var(--stone)';
let D = null; // registerUfuk ile gelen yardımcılar (all, h, fmtMoney)

export function registerUfuk(d) {
  D = d;
  // Yalnız bilinen dosyalar; açılışta bir kez okunur.
  for (const [ad, tur] of [...FOTO.map(f => [`${f}.webp`, 'image/webp']), ['logo.svg', 'image/svg+xml'], ['logo-acik.svg', 'image/svg+xml']]) {
    const govde = fs.readFileSync(new URL(`./ufuk/${ad}`, import.meta.url));
    d.route('GET', `/ufuk/${ad}`, async (ctx, res) => { res.writeHead(200, { 'Content-Type': tur, 'Cache-Control': 'public, max-age=604800', 'X-Content-Type-Options': 'nosniff' }); res.end(govde); });
  }
}
const img = (ad, alt = '', extra = '') => `<img src="/ufuk/${ad}.webp" alt="${alt}"${extra}>`;
// Sayfanın modu sunucuda bilinir; yalnız 'sistem' seçiliyken cihazın tercihine göre tarayıcı seçer.
const kaynak = (src, ...medya) => `<source media="${medya.filter(Boolean).join(' and ')}" srcset="/ufuk/${src}">`;
const ACIK = '(prefers-color-scheme:light)', DAR = '(max-width:900px)';
export function gok(ad, sinif = '', kendi = '', mod = 'koyu', gunduz = GUNDUZ[ad] || ad) {
  const ac = gunduz; const dik = ad === 'ufuk'; let ic;
  if (kendi) ic = `<img src="${kendi}" alt="">`;
  else if (mod === 'acik') ic = `<picture>${dik ? kaynak('marti-dik.webp', DAR) : ''}${img(ac)}</picture>`;
  else ic = `<picture>${mod === 'sistem' && ac !== ad ? (dik ? kaynak('marti-dik.webp', ACIK, DAR) : '') + kaynak(`${ac}.webp`, ACIK) : ''}${dik ? kaynak('ufuk-dik.webp', DAR) : ''}${img(ad)}</picture>`;
  return `<div class="u-sky${sinif}${kendi ? ' ozel' : ''}" aria-hidden="true">${ic}</div>`;
}
// Resmî logo: koyu zeminde beyaz, açık zeminde lacivert yazı; çizim ve renkler değiştirilmez.
const logo = (mod, w = 112, y = 29, sinif = '') => `<picture>${mod === 'sistem' ? kaynak('logo-acik.svg', ACIK) : ''}<img${sinif ? ` class="${sinif}"` : ''} src="/ufuk/logo${mod === 'acik' ? '-acik' : ''}.svg" width="${w}" height="${y}" alt="Arvela"></picture>`;
// Tarayıcı çubuğunun rengi sayfa zeminiyle aynı olur.
export const ufukRenk = (mod) => mod === 'sistem' ? '<meta name="theme-color" content="#F7F4EE" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0B0D12" media="(prefers-color-scheme: dark)">' : `<meta name="theme-color" content="${mod === 'acik' ? '#F7F4EE' : '#0B0D12'}">`;
export const MODLAR = { koyu: 'Koyu', acik: 'Aydınlık', sistem: 'Sistem' };
const modSec = (mod, back) => `<div class="u-gor"><span>Renk modu</span><form class="lang dark" method="post" action="/mod" aria-label="Renk modu"><input type="hidden" name="back" value="${D.h(back)}">${Object.entries(MODLAR).map(([k, v]) => `<button name="mod" value="${k}"${k === mod ? ' aria-pressed="true" class="on"' : ''}>${v}</button>`).join('')}</form></div>`;

// ---------- menü ----------
const BASLIK = [
  { key: 'bugun', ad: 'Bugün', foto: 'ufuk', alt: [['/panel', 'Bugün'], ['/gorevler', 'Görevler'], ['/onaylar', 'Kararlar']] },
  { key: 'musteriler', ad: 'Müşteriler', foto: 'vapur', alt: [['/musteriler', 'Müşteriler'], ['/ozetler', 'Aylık özetler']] },
  { key: 'satis', ad: 'Satış', foto: 'galata', alt: [['/satis', 'Satış hattı'], ['/randevular', 'Görüşmeler'], ['/teklifler', 'Teklifler']] },
  { key: 'isler', ad: 'İşler', foto: 'bogaz', alt: [['/projeler', 'Projeler'], ['/paketler', 'İş paketleri'], ['/siteler', 'Siteler']] },
  { key: 'para', ad: 'Para', foto: 'gunbatimi', alt: [['/faturalar', 'Faturalar'], ['/odemeler', 'Freelancer ödemeleri'], ['/karlilik', 'Kârlılık']] },
  { key: 'atolye', ad: 'Atölye', foto: 'masa', alt: [['/katalog', 'Katalog'], ['/otomasyonlar', 'Otomasyonlar'], ['/ayarlar', 'Ayarlar']] },
];
// Rolün görebildiği sayfalar navGroups'tan gelir: yetki kuralı tek yerde kalır.
export function ufukNav(u) {
  if (!u) return [];
  if (u.role === 'client') return [['durum', 'Durum', '/portal'], ['onaylar', 'Onaylar', '/portal/onaylar'], ['siteler', 'Siteler', '/portal/siteler'], ['odemeler', 'Ödemeler', '/portal/faturalar']]
    .map(([key, ad, href]) => ({ key, ad, foto: 'gunbatimi', gunduz: 'yelken', alt: [[href, ad]] }));
  const izin = new Set(navGroups(u).flatMap(g => g.items.map(([href]) => href)));
  if (u.role === 'freelancer') return [{ key: 'isler', ad: 'İşlerim', foto: 'bogaz', alt: [['/paketler', 'İş paketlerim']] }, { key: 'bugun', ad: 'Görevlerim', foto: 'ufuk', alt: [['/gorevler', 'Görevlerim']] }];
  return BASLIK.map(b => ({ ...b, alt: b.alt.filter(([href]) => izin.has(href)) })).filter(b => b.alt.length);
}
const bul = (nav, active) => nav.find(b => b.alt.some(([href]) => href === active));
// Müşteri sayfalarında seçili başlık adresten bulunur; teklifler Onaylar'ın altındadır.
const musteriYolu = (yol) => yol.startsWith('/portal/teklifler') ? '/portal/onaylar' : ['/portal/onaylar', '/portal/siteler', '/portal/faturalar'].find(x => yol.startsWith(x)) || '/portal';
const harf = (ad) => String(ad || '').trim().split(/\s+/).map(x => x[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toLocaleUpperCase('tr');

// Sayfa iskeleti: üst menü, mobil çekmece, fotoğraf ve alt başlıklar. p: server.js layout() parçaları.
export function ufukChrome(p) {
  const { ctx, svg, out, langSwitch, newMenu, infoBtn, crumb, rol, boyut, mod } = p; const u = ctx.user; const h = D.h;
  const active = u.role === 'client' ? musteriYolu(ctx.url?.pathname || '') : p.active;
  const nav = ufukNav(u); const cur = bul(nav, active); const ekip = u.role === 'admin' || u.role === 'staff';
  const ana = nav.map(b => `<a href="${b.alt[0][0]}"${b === cur ? ' class="on" aria-current="true"' : ''}>${b.ad}</a>`).join('');
  const zil = u.role !== 'client' ? `<a class="icon-btn bell" href="/bildirimler" aria-label="Bildirimler${ctx.unread ? ` (${ctx.unread} okunmamış)` : ''}">${svg('bell')}${ctx.unread ? `<span class="bdg">${ctx.unread > 99 ? '99+' : ctx.unread}</span>` : ''}</a>` : '';
  const kim = `<div class="u-who"><strong>${h(u.name)}</strong><span>${rol}</span></div>`;
  const gorunum = modSec(mod, ctx.url ? ctx.url.pathname + ctx.url.search : '/');
  const top = `<header class="u-top"><button type="button" class="icon-btn menu-btn" data-menu aria-controls="menu" aria-expanded="false" aria-label="Menüyü aç">${svg('menu')}</button>
<a class="u-logo" href="/" aria-label="Arvela OS ana ekran">${logo(mod)}</a><nav class="u-nav" aria-label="Ana menü">${ana}</nav><span class="u-sp"></span>
<div class="u-tools">${ekip ? `<a class="icon-btn" href="/ara" data-cmdk aria-label="Ara">${svg('search')}</a>` : ''}${newMenu}${zil}<details class="tb-new u-me"><summary aria-label="Hesabım">${h(harf(u.name))}</summary><div class="tb-menu">${kim}${gorunum}${boyut}${langSwitch}${out}</div></details></div></header>`;
  const cek = nav.map(b => `<a class="bas${b === cur && b.alt.length === 1 ? ' on' : ''}" href="${b.alt[0][0]}">${b.ad}</a>${b.alt.length > 1 ? b.alt.map(([href, ad]) => `<a class="alt${href === active ? ' on' : ''}" href="${href}"${href === active ? ' aria-current="page"' : ''}>${ad}</a>`).join('') : ''}`).join('');
  const side = `<aside class="side" id="menu" aria-label="Ana menü"><div class="side-top"><a class="u-logo" href="/" aria-label="Arvela OS ana ekran">${logo(mod)}</a><button type="button" class="icon-btn side-x" data-menu-close aria-label="Menüyü kapat">${svg('close')}</button></div>
<nav aria-label="Ana menü" class="side-nav u-cek">${cek}</nav><div class="who"><span><strong>${h(u.name)}</strong><br>${rol}</span><div class="who-row">${gorunum}${boyut}${langSwitch}${out}</div></div></aside><div class="scrim" data-menu-close aria-hidden="true"></div>`;
  const alt = cur && cur.alt.length > 1 ? cur.alt.map(([href, ad]) => `<a href="${href}"${href === active ? ' class="on" aria-current="page"' : ''}>${ad}</a>`).join('') : '';
  const sub = alt || infoBtn ? `<nav class="u-sub" aria-label="${cur ? cur.ad : 'Sayfa'}">${alt}${infoBtn}</nav>` : '';
  return { top, side, sky: gok(ctx.gokFoto || cur?.foto || 'ufuk', ctx.gokSinif || '', ctx.marka?.kapak, mod, ctx.gokFoto ? undefined : cur?.gunduz), pre: `${sub}${crumb ? `<nav class="u-crumb" aria-label="Sayfa yolu">${crumb}</nav>` : ''}` };
}
// Giriş, davet ve karar bağlantısı sayfaları.
export const ufukGiris = (body, langHtml, mod = 'koyu') => `<div class="u-giris">${gok('ufuk', '', '', mod)}<div class="u-soz"><p>Ek. Büyüt. Yelken aç.</p></div><div class="card"><div class="row" style="justify-content:space-between;align-items:center">${logo(mod, 132, 34, 'lg')}${langHtml}</div>${body}</div></div>`;

// ---------- saf yardımcılar (test edilir) ----------
export function fotoSec(sektor, no = 0) {
  const s = String(sektor || '').toLocaleLowerCase('tr');
  for (const [re, f] of [[/kafe|kahve|restoran|yemek|gıda/, 'firin'], [/pastane|fırın|tatlı/, 'corek'], [/diş|sağlık|klinik|hastane|doktor/, 'klinik'], [/otel|turizm|konaklama/, 'avlu'], [/emlak|gayrimenkul|inşaat|mimar/, 'villa'], [/foto|medya|yayın/, 'fotograf']]) if (re.test(s)) return f;
  return ['cekim', 'masa', 'cay', 'fotograf', 'ogle'][Math.abs(Number(no) || 0) % 5];
}
export const DURAK = ['Brif', 'Plan', 'Üretim', 'Onay', 'Yayın'];
// İşin beş duraktaki yeri: müşteri kararı bekliyorsa Onay; son adımdaysa ya da akışı bittiyse Yayın.
export function durakNo(p) {
  if (p.status === 'tamamlandi' || p.status === 'onayda') return 4;
  if (p.bekleyen || p.cur_role === 'musteri') return 3;
  const oran = p.total ? p.done / p.total : 0;
  if (!p.done) return p.status === 'planlandi' ? 0 : 1;
  return p.total - p.done <= 1 ? 4 : oran < 0.25 ? 1 : 2;
}
export function egri(pts) { let d = `M${pts[0]}`; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i]; const m = (a + c) / 2; d += ` C${m} ${b} ${m} ${e} ${c} ${e}`; } return d; }
const kisa = (n) => { const [mn, bin] = locale() === 'en-GB' ? ['m', 'k'] : [' mn', ' bin'];
  return n >= 1e6 ? `${(n / 1e6).toLocaleString(locale(), { maximumFractionDigits: 1 })}${mn}` : n >= 1000 ? `${Math.round(n / 1000).toLocaleString(locale())}${bin}` : String(Math.round(n)); };
const yuzde = (a, b) => b ? Math.max(0, Math.min(100, Math.round(100 * a / b))) : 0;
const ayAd = (d) => new Date(d).toLocaleDateString(locale(), { month: 'short', timeZone: 'UTC' });

// ---------- parçalar ----------
export function alanGrafik(rows, etiket) { // rows: [{ ay, v }]
  const max = Math.max(1, ...rows.map(r => r.v)); const X = (i) => 34 + i * (452 / Math.max(1, rows.length - 1)), Y = (v) => 190 - v / max * 140;
  const c = egri(rows.map((r, i) => [Math.round(X(i)), Math.round(Y(r.v))])); const son = rows.length - 1;
  return `<svg class="u-svg" viewBox="0 0 520 236" role="img" aria-label="${etiket}"><defs><linearGradient id="u-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${CH}" stop-opacity=".5"/><stop offset="1" stop-color="${CH}" stop-opacity="0"/></linearGradient></defs>
${[50, 97, 143, 190].map(y => `<path d="M10 ${y}H510" stroke="${IZ}"/>`).join('')}<path class="al" d="${c} L486 200 L34 200Z" fill="url(#u-g)"/><path class="cz" pathLength="1" d="${c}" fill="none" stroke="${CH}" stroke-width="3" stroke-linecap="round"/>
${rows.map((r, i) => `<g class="al"><circle cx="${X(i)}" cy="${Y(r.v)}" r="${i === son ? 7 : 4}" fill="${i === son ? 'var(--gr-son)' : CH}"/><text x="${X(i)}" y="226" text-anchor="middle" font-size="14" fill="${SOLUK}">${r.ay}</text>${r.v && (i === son || r.v === max || i % 2 === 1) ? `<text x="${X(i)}" y="${Y(r.v) - 14}" text-anchor="middle" font-size="14" font-weight="600" fill="${METIN}">${kisa(r.v)}</text>` : ''}</g>`).join('')}</svg>`;
}
function sutun(rows, etiket) { // rows: [{ ad, v, vurgu }]
  const max = Math.max(1, ...rows.map(r => r.v));
  return `<div class="u-sutun" role="img" aria-label="${etiket}: ${rows.map(r => `${r.ad} ${r.v}`).join(', ')}">${rows.map((r, i) => `<span><b>${r.v || ''}</b><i class="${r.vurgu ? 'v' : ''}" style="height:${Math.max(3, Math.round(r.v / max * 72))}px;animation-delay:${i * 40}ms"></i>${r.ad}</span>`).join('')}</div>`;
}
const serit = (parca) => { const p = parca.filter(x => x[1] > 0); return `${p.length ? `<div class="u-bar" aria-hidden="true">${p.map(([, v, c]) => `<span style="flex:${v};background:${c}"></span>`).join('')}</div>` : ''}<ul class="u-key">${parca.map(([ad, v, c, yaz]) => `<li><i style="background:${c}"></i>${ad} <b>${yaz ?? v}</b></li>`).join('')}</ul>`; };
const tekne = (foto, gec = 0) => `<span class="bt" style="--d:-${gec}s"><span class="u-yel">${foto ? img(foto) : ''}</span><span class="u-gov"></span></span>`;
const halka = (oran, orta, renk, etiket) => `<svg width="92" height="92" viewBox="0 0 96 96" role="img" aria-label="${etiket}"><circle cx="48" cy="48" r="40" fill="none" stroke="${IZ}" stroke-width="9"/>${oran ? `<circle cx="48" cy="48" r="40" fill="none" stroke="${renk}" stroke-width="9" stroke-linecap="round" pathLength="100" stroke-dasharray="${oran} 100" transform="rotate(-90 48 48)"/>` : ''}<text x="48" y="55" text-anchor="middle" font-family="Poppins,Inter,sans-serif" font-size="21" font-weight="500" fill="${METIN}">${orta}</text></svg>`;
function huni(rows, admin) {
  const h = D.h; const R = [1, 2, 3, 4].map(i => `var(--h${i})`);
  return `<div class="u-huni">${OPEN_STAGES.map((k, i) => { const l = rows.filter(r => r.stage === k); const tl = l.reduce((s, r) => s + (r.value_estimate || 0), 0);
    return `<a href="/satis" style="--w:${[70, 60, 50, 40][i]}%;--c:${l.length ? R[i] : 'var(--h0)'}"><span>${STAGES[k]}<b>${l.length}</b></span><span>${admin && tl ? kisa(tl) + ' TL' : l[0] ? h(l[0].name) : ''}</span></a>`; }).join('')}</div>`;
}
const gecen = (d) => Math.max(0, Math.floor((Date.now() - new Date(d)) / 86400000));
const bekler = (d) => gecen(d) ? t`${gecen(d)} gündür onay bekliyor` : 'Onay bugün istendi';
const isAdi = (p) => { const s = String(p.name); const on = `${p.client} · `; return s.startsWith(on) ? s.slice(on.length) : s; };
const temiz = (s) => String(s || '').replace(/^(Müşteri kararı|Yapay zekâ):\s*/, '');

// ---------- veri ----------
const FATURA = `(COALESCE((SELECT sum(qty*unit_price) FROM invoice_items WHERE invoice_id=i.id),0) * (1 + i.vat_pct / 100))`;
const isler = (a, cid = null) => D.all(`SELECT p.id, p.name, p.status, p.due_date, p.client_id, c.name client, c.sector,
    (SELECT count(*) FROM tasks t WHERE t.project_id=p.id AND t.parent_id IS NULL)::int total, (SELECT count(*) FROM tasks t WHERE t.project_id=p.id AND t.parent_id IS NULL AND t.status='bitti')::int done,
    (SELECT count(*) FROM tasks t WHERE t.project_id=p.id AND t.status<>'bitti' AND t.due_date < CURRENT_DATE)::int late,
    (SELECT min(ap.created_at) FROM approvals ap WHERE ap.project_id=p.id AND ap.status='bekliyor') bekleyen, k.title cur_title, k.stage_role cur_role, k.assignee cur_who
  FROM projects p JOIN clients c ON c.id=p.client_id
  LEFT JOIN LATERAL (SELECT t.title, t.stage_role, u.name assignee FROM tasks t LEFT JOIN users u ON u.id=t.assignee_id WHERE t.project_id=p.id AND t.stage_no IS NOT NULL AND t.status<>'bitti' ORDER BY t.stage_no, t.id LIMIT 1) k ON true
  WHERE p.agency_id=$1 AND p.status<>'tamamlandi' AND ($2::int IS NULL OR p.client_id=$2) ORDER BY bekleyen NULLS LAST, p.due_date NULLS LAST, p.id LIMIT 60`, [a, cid]);
const kasa = async (a) => {
  const [aylar, acik] = await Promise.all([
    D.all(`SELECT m.ay, COALESCE((SELECT sum(COALESCE(i.paid_amount, ${FATURA})) FROM invoices i WHERE i.agency_id=$1 AND i.status='odendi' AND i.currency='TRY' AND date_trunc('month', i.paid_at)=m.ay),0)::bigint v
      FROM (SELECT date_trunc('month', CURRENT_DATE::timestamp) - n * interval '1 month' ay FROM generate_series(0,5) n) m ORDER BY m.ay`, [a]),
    D.all(`SELECT COALESCE(sum(${FATURA}) FILTER (WHERE i.due_date < CURRENT_DATE),0)::bigint gec, COALESCE(sum(${FATURA}) FILTER (WHERE i.due_date >= CURRENT_DATE),0)::bigint bek FROM invoices i WHERE i.agency_id=$1 AND i.status='gonderildi' AND i.currency='TRY'`, [a])]);
  return { rows: aylar.map(x => ({ ay: ayAd(new Date(new Date(x.ay).getTime() + 12 * 3600e3)), v: Number(x.v) })), gec: Number(acik[0]?.gec || 0), bek: Number(acik[0]?.bek || 0) };
};
const adaylar = (a) => D.all(`SELECT id, name, stage, value_estimate FROM clients WHERE agency_id=$1 AND status='lead' AND stage = ANY($2) ORDER BY lead_score DESC NULLS LAST, id`, [a, OPEN_STAGES]);
function kasaHtml(k, baslik) {
  const son = k.rows.at(-1).v, once = k.rows.at(-2).v; const fark = once ? Math.round(100 * (son - once) / once) : null;
  return `<h2>${baslik}</h2><div class="u-kasa"><div><div style="display:flex;align-items:baseline;gap:6px 14px;flex-wrap:wrap;margin-top:8px"><span class="u-n">${D.fmtMoney(son)} TL</span><span style="color:var(--stone)">bu ay</span>${fark === null ? '' : `<span style="color:${fark >= 0 ? 'var(--ok-t)' : 'var(--r-kt)'};font-weight:600">${t`Geçen aya göre %${Math.abs(fark)} ${fark >= 0 ? 'fazla' : 'az'}`}</span>`}</div>
${serit([['Tahsil edildi', son, CH, kisa(son) + ' TL'], ['Vadesi gelmedi', k.bek, 'var(--gr2)', kisa(k.bek) + ' TL'], ['Gecikti', k.gec, KIRMIZI, kisa(k.gec) + ' TL']])}</div><div>${k.rows.some(r => r.v) ? alanGrafik(k.rows, `Son altı ayda tahsil edilen: ${k.rows.map(r => `${r.ay} ${kisa(r.v)} TL`).join(', ')}`) : '<p class="u-bos">İlk ödeme geldiğinde altı aylık çizgi burada başlar.</p>'}</div></div>`;
}
const kulvar = (p, no, href) => { const pct = yuzde(p.done, p.total); const h = D.h;
  const durum = p.bekleyen ? bekler(p.bekleyen) : !p.cur_title && p.total ? 'Teslime hazır' : p.cur_title ? h(temiz(p.cur_title)) : 'Akış başlamadı';
  const ic = `<b>${h(href ? p.client : isAdi(p))}</b><span class="m">${href ? h(isAdi(p)) : ''}</span>`;
  return `<li>${href ? `<a href="/projeler/${p.id}">${ic}</a>` : `<div>${ic}</div>`}<div class="u-kul" role="img" aria-label="${t`${p.total} adımın ${p.done} tanesi bitti`}" style="--p:${pct}%"><i></i>${tekne(fotoSec(p.sector, p.client_id), no % 5)}</div><div><span${p.bekleyen ? ` style="color:var(--acc-t);font-weight:600"` : ''}>${durum}</span><span class="m">${p.done} / ${p.total}${href && p.late ? ` · <span class="late">${t`${p.late} geciken`}</span>` : ''}</span></div></li>`; };

// Bölüm sayfalarının üstündeki bilgi görseli. layout() çağrılmadan önce hazırlanır (server.js).
export async function ufukBand(ctx) {
  const u = ctx.user; const yol = ctx.url.pathname; const h = D.h; if (!u || !['admin', 'staff'].includes(u.role)) return '';
  const a = u.agency_id, admin = u.role === 'admin'; const kutu = (ic) => `<section class="u-p u-band">${ic}</section>`;
  if (yol === '/projeler') { const l = await isler(a); return l.length ? kutu(`<div class="u-ph"><h2>Yoldaki işler</h2><span>${t`${l.length} iş, ${l.filter(p => p.bekleyen).length} tanesi müşteride`}</span></div><ul class="u-yaris">${l.slice(0, 5).map((p, i) => kulvar(p, i, true)).join('')}</ul>`) : ''; }
  if (yol === '/satis') { const l = await adaylar(a); const tl = l.reduce((s, r) => s + (r.value_estimate || 0), 0);
    return l.length ? kutu(`<div class="u-ph"><h2>Adaylar nerede?</h2><span>${admin && tl ? t`${l.length} aday, ayda ${D.fmtMoney(tl)} TL değerinde` : t`${l.length} açık aday`}</span></div>${huni(l, admin)}`) : ''; }
  if (yol === '/musteriler') {
    const [clients, sites, overdue, approvals] = await Promise.all([D.all(`SELECT id, name FROM clients WHERE agency_id=$1 AND status='active'`, [a]), D.all('SELECT s.*, c.name client FROM sites s JOIN clients c ON c.id=s.client_id WHERE s.agency_id=$1', [a]),
      admin ? D.all(`SELECT i.client_id, c.name client FROM invoices i JOIN clients c ON c.id=i.client_id WHERE i.agency_id=$1 AND i.status='gonderildi' AND i.client_notified_at IS NULL AND i.due_date < CURRENT_DATE`, [a]) : [],
      D.all(`SELECT ap.client_id, c.name client FROM approvals ap JOIN clients c ON c.id=ap.client_id WHERE ap.agency_id=$1 AND ap.status='bekliyor'`, [a])]);
    const aktif = new Set(clients.map(c => c.id)); const l = buildPulse({ clients, sites, overdue, approvals }).filter(x => aktif.has(x.id)); if (!l.length) return '';
    const R = { bad: KIRMIZI, warn: CH, ok: 'var(--govde)' }; const say = (k) => l.filter(x => x.tone === k).length;
    const li = (x, i) => `<li><a href="/musteriler/${x.id}" style="--c:${R[x.tone] || R.ok}">${tekne('', i % 6)}<b>${h(x.name)}</b><span class="m">${x.label}</span></a></li>`;
    return kutu(`<div class="u-ph"><h2>Filonun durumu</h2><span>${t`${l.length} aktif müşteri`}</span></div>${serit([['Yolunda', say('ok'), R.ok], ['Takip istiyor', say('warn'), CH], ['İlgi bekliyor', say('bad'), KIRMIZI]])}<ul class="u-filo">${l.slice(0, 12).map(li).join('')}</ul>`);
  }
  if (yol === '/faturalar' && admin) return kutu(kasaHtml(await kasa(a), 'Kasaya gelen'));
  if (yol === '/teklifler' && admin) { const l = await D.all('SELECT status, count(*)::int n FROM quotes WHERE agency_id=$1 GROUP BY 1', [a]); const n = (k) => l.find(x => x.status === k)?.n || 0;
    return l.length ? kutu(`<h2>Teklifler ne durumda?</h2>${serit([['Taslak', n('taslak'), 'var(--gr2)'], ['Müşteride', n('gonderildi'), CH], ['Onaylandı', n('onaylandi'), YESIL], ['Reddedildi', n('reddedildi'), KIRMIZI]])}`) : ''; }
  if (yol === '/siteler') { const l = await D.all('SELECT * FROM sites WHERE agency_id=$1', [a]); const n = (k) => l.filter(s => siteHealth(s).tone === k).length;
    return l.length ? kutu(`<h2>Sitelerin sağlığı</h2>${serit([['Sağlıklı', n('ok'), YESIL], ['Güncelleme bekliyor', n('warn'), CH], ['Acil', n('bad'), KIRMIZI], ['Kontrol edilmedi', n(''), 'var(--gr3)']])}`) : ''; }
  if (yol === '/gorevler' && (ctx.url.searchParams.get('gorunum') || 'liste') === 'liste') {
    const l = await D.all(`SELECT g.d, (SELECT count(*) FROM tasks t WHERE t.agency_id=$1 AND (t.assignee_id=$2 OR EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$2 AND x.rol='sorumlu')) AND t.status<>'bitti' AND t.due_date=g.d::date)::int n FROM generate_series(CURRENT_DATE, CURRENT_DATE + 6, interval '1 day') g(d)`, [a, u.id]);
    return l.some(x => x.n) ? kutu(`<h2>Önündeki yedi gün</h2>${sutun(l.map((x, i) => ({ ad: new Date(new Date(x.d).getTime() + 12 * 3600e3).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric' }), v: x.n, vurgu: i === 0 })), 'Gün gün teslim edilecek görev sayısı')}`) : '';
  }
  if (yol === '/otomasyonlar') {
    const l = await D.all(`SELECT g.d, (SELECT count(*) FROM webhook_deliveries x WHERE x.agency_id=$1 AND x.created_at::date=g.d::date)::int n FROM generate_series(CURRENT_DATE - 13, CURRENT_DATE, interval '1 day') g(d)`, [a]);
    return l.some(x => x.n) ? kutu(`<h2>Son iki haftada sistem ne kadar çalıştı?</h2>${sutun(l.map((x, i) => ({ ad: String(new Date(new Date(x.d).getTime() + 12 * 3600e3).getUTCDate()), v: x.n, vurgu: i === 13 })), 'Gün gün gönderilen bildirim sayısı')}`) : '';
  }
  return '';
}

// ---------- Bugün ----------
const EMOJI = { karar: '⏳', gorev: '✏️', para: '💸', satis: '🔥', site: '🌐', diger: '📌' };
export async function ufukToday(ctx, { acts, pulse, flowItems, fseg, clientsN }) {
  const h = D.h; const a = ctx.user.agency_id, admin = ctx.user.role === 'admin'; ctx.gokSinif = ' genis';
  const [prj, aday, ekip, rol, k] = await Promise.all([isler(a), adaylar(a),
    D.all(`SELECT u.name, count(t.id)::int total, count(t.id) FILTER (WHERE t.status='bitti')::int done, count(t.id) FILTER (WHERE t.status<>'bitti' AND t.due_date < CURRENT_DATE)::int late
      FROM users u JOIN tasks t ON t.assignee_id=u.id LEFT JOIN projects p ON p.id=t.project_id WHERE p.status IS DISTINCT FROM 'tamamlandi' AND u.agency_id=$1 AND u.active AND u.role<>'client' GROUP BY u.id ORDER BY count(t.id) FILTER (WHERE t.status<>'bitti') DESC, u.name LIMIT 6`, [a]),
    D.all(`SELECT count(*)::int total, count(*) FILTER (WHERE t.stage_role='ai')::int ai FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.agency_id=$1 AND p.status<>'tamamlandi' AND t.stage_no IS NOT NULL`, [a]),
    admin ? kasa(a) : null]);
  const ad = String(ctx.user.name).split(' ')[0]; const saat = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Istanbul' }));
  const selam = saat < 5 || saat >= 18 ? 'İyi akşamlar' : saat < 12 ? 'Günaydın' : 'İyi günler';
  const bek = prj.filter(p => p.bekleyen);
  const alt = bek.length ? t`${bek.length} iş müşterinin onayını bekliyor, ${prj.length - bek.length} iş yolunda.` : prj.length ? 'Müşteride bekleyen onay yok, rüzgâr arkamızda.' : 'İlk işi açtığınızda yelkenli burada görünür.';
  const hero = `<div class="u-hero"><h1>${selam} ${h(ad)},<br>${prj.length ? t`${prj.length} iş yolda.` : 'deniz sakin.'}</h1><p>${alt}</p></div>`;
  const durak = DURAK.map(() => []); for (const p of prj) durak[durakNo(p)].push(p);
  const odak = durak[3].length ? 3 : [2, 4, 1, 0].find(i => durak[i].length);
  const detay = (p, i) => p.bekleyen ? bekler(p.bekleyen) : i === 4 ? 'Teslime hazır' : p.late ? t`${p.late} adım gecikti` : t`${p.done} / ${p.total} adım bitti`;
  const deniz = `<ol class="u-deniz" aria-label="İşlerin durduğu yer">${DURAK.map((d, i) => { const l = durak[i], p = l[0]; const s = i === odak ? 146 : [92, 92, 112, 108, 92][i];
    return `<li class="${i === odak ? 'on' : ''}${p ? '' : ' bosluk'}">${p ? `<a class="u-tek" href="/projeler/${p.id}" style="--s:${s}px;--sm:${[74, 66, 58, 52, 44][i]}px;padding-bottom:${[20, 34, 46, 30, 22][i]}px">${tekne(fotoSec(p.sector, p.client_id), i)}<b>${h(p.client)}</b><span>${detay(p, i)}</span></a>` : ''}<div class="dr">${d}${l.length > 1 ? `<a href="/projeler">+${l.length - 1} iş</a>` : ''}</div></li>`; }).join('')}</ol>`;
  // Sıradaki işler: her satırda tek düğme; başlık kaydın kendisine gider.
  const ic = (x) => x.actions.find(([, href, , dis, m]) => !dis && m !== 'post')?.[1] || x.actions[0][1];
  const btn = (x, cls) => { const [tt, href, , dis, m] = x.actions[0]; return m === 'post' ? `<form method="post" action="${h(href)}">${x.csrf || ''}<button class="btn ${cls}">${h(tt)}</button></form>` : `<a class="btn ${cls}" href="${h(href)}"${dis ? ' target="_blank" rel="noopener"' : ''}>${h(tt)}</a>`; };
  const satir = (x) => `<div class="u-is" data-cat="${x.cat}"><span class="em" aria-hidden="true">${EMOJI[x.cat] || '📌'}</span><div><b><a href="${h(ic(x))}">${h(x.title)}</a></b><span class="m">${h(x.meta)}</span></div>${btn(x, 'ghost')}</div>`;
  const [ilk, ...diger] = acts; const FOTOLAR = { karar: 'fotograf', gorev: 'planlama', para: 'ogle', satis: 'cay', site: 'masa', diger: 'masa' };
  const liste = `<section class="u-p s7"><div class="u-ph"><h2>Şimdi sıra sende</h2><span>${acts.length ? t`${acts.length} iş` : ''}</span></div>${ilk ? `<div class="u-ilk">${img(FOTOLAR[ilk.cat] || 'masa')}<div><h3><a href="${h(ic(ilk))}">${h(ilk.title)}</a></h3><p>${h(ilk.body || ilk.meta)}</p>${btn(ilk, 'gold')}</div></div>
${diger.length > 4 ? fseg : ''}<div id="isler">${diger.slice(0, 4).map(satir).join('')}${diger.length > 4 ? `<details class="u-more"><summary>${t`Kalan ${diger.length - 4} işi göster`}</summary>${diger.slice(4).map(satir).join('')}</details>` : ''}</div>` : '<p class="u-bos">Sıra boş. Yeni bir teklif ya da proje başlatabilirsiniz ⛵</p>'}</section>`;
  const huniKart = `<section class="u-p s4"><h2>Satış hattı</h2><p>${t`${aday.length} açık aday`}</p>${huni(aday, admin)}</section>`;
  const ekipKart = `<section class="u-p s4"><h2>Ekibin yükü</h2><p>Açık görev ve tamamlanan pay</p><div class="u-ekip">${ekip.map(e => { const acik = e.total - e.done; return `<div>${halka(yuzde(e.done, e.total), acik, e.late ? KIRMIZI : CH, t`${e.name}: ${acik} açık görev`)}<b>${h(String(e.name).split(' ')[0])}</b><span>${e.late ? t`${e.late} geciken` : t`%${yuzde(e.done, e.total)} tamam`}</span></div>`; }).join('') || '<p class="u-bos">Atanmış görev yok.</p>'}</div></section>`;
  const { total = 0, ai = 0 } = rol[0] || {}; const nokta = Math.min(total, 42), dolu = total ? Math.round(ai / total * nokta) : 0;
  const aiKart = `<section class="u-p u-altin s4"><h2>Yapay zekânın payı 🤖</h2><p>${total ? t`Yoldaki ${total} adımın ${ai} tanesi yapay zekâ taslağıyla başlıyor` : 'Hizmet kitabından açılan işler burada sayılır'}</p>${total ? `<div class="u-nokta" role="img" aria-label="${t`${total} adımın ${ai} tanesi yapay zekâ`}">${Array.from({ length: nokta }, (_, i) => `<i${i < dolu ? ' class="d"' : ''}></i>`).join('')}</div><p style="font-weight:600;margin:0">Son sözü her zaman ekip söyler</p>` : ''}</section>`;
  const akis = `<section class="u-p"><h2>Bugünün akışı</h2>${flowItems.length ? `<div class="u-akis">${flowItems.map(f => `<a class="${f.cur ? 'cur' : ''}" href="${h(f.href)}"><time>${h(f.time)}</time><span><b>${h(f.title)}</b><span>${h(f.sub)}</span></span></a>`).join('')}</div>` : '<p class="u-bos">Bugün için saatli bir iş yok ☕</p>'}</section>`;
  const nabiz = pulse.filter(p => p.tone !== 'ok'); const R = { bad: KIRMIZI, warn: CH, ok: 'var(--govde)' };
  const nabizKart = `<section class="u-p s12"><div class="u-ph"><h2>Müşteri nabzı</h2><a href="/musteriler">${t`${clientsN} müşterinin tümü`}</a></div>${nabiz.length ? `<ul class="u-filo">${nabiz.slice(0, 16).map((p, i) => `<li><a href="/musteriler/${p.id}" style="--c:${R[p.tone]}">${tekne('', i % 6)}<b>${h(p.name)}</b><span class="m">${p.label}</span></a></li>`).join('')}</ul>` : '<p class="u-bos">Bütün müşteriler yolunda.</p>'}</section>`;
  return `${hero}${deniz}<div class="u-grid">${liste}<div class="u-kol s5">${admin ? `<section class="u-p">${kasaHtml(k, 'Kasaya gelen')}</section>` : ''}${akis}</div>${huniKart}${ekipKart}${aiKart}${nabizKart}</div>`;
}

// ---------- iş detayı ----------
const KIM = { ai: 'Yapay zekâ ✨', musteri: 'Müşteri', freelancer: 'Freelancer', ekip: 'Ekip' };
export async function ufukProje(ctx, p, tasks) {
  const h = D.h; const c = (await D.all('SELECT sector FROM clients WHERE id=$1', [p.client_id]))[0]; ctx.gokFoto = fotoSec(c?.sector, p.client_id);
  const st = flowState(tasks.filter(x => !x.parent_id)); const n = st.total; let rota = '';
  if (n > 1) {
    const X = (i) => 20 + i * (1000 / n), Y = (i) => [138, 92, 118, 66, 102, 54, 84, 40, 76, 34, 64, 26][i % 12];
    const yol = (k) => egri(Array.from({ length: k }, (_, i) => [X(i), Y(i)])); const git = st.cur ? st.no : n;
    rota = `<nav class="u-rota" aria-label="Aşamalar" style="--n:${n}"><ol><svg viewBox="0 0 1000 190" preserveAspectRatio="none" aria-hidden="true"><path d="${yol(n)}" fill="none" stroke="${METIN}" stroke-opacity=".5" stroke-width="2" stroke-dasharray="3 9" stroke-linecap="round" vector-effect="non-scaling-stroke"/>${git > 1 ? `<path d="${yol(git)}" fill="none" stroke="${CH}" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : ''}</svg>
${st.list.map((x, i) => `<li class="${x.status === 'bitti' ? 'done' : x === st.cur ? 'cur' : ''}"${x === st.cur ? ' aria-current="step"' : ''} style="--x:${(X(i) - 14) / 10}%;--y:${Y(i)}px"><a href="/gorev/${x.id}"><i aria-hidden="true">${x.status === 'bitti' ? '✓' : ''}</i><b>${h(temiz(x.title))}</b><span>${x.stage_role === 'ai' || x.stage_role === 'musteri' ? KIM[x.stage_role] : x.assignee ? h(String(x.assignee).split(' ')[0]) : KIM[x.stage_role] || 'Atanmadı'}</span></a></li>`).join('')}</ol></nav>`;
  }
  // Takvim: sıradaki teslimin ayı; her günde o gün biten adımlar.
  const tarihli = tasks.filter(x => x.due_date); let takvim = '';
  if (tarihli.length) {
    const gun = (d) => { const x = new Date(d); return [x.getFullYear(), x.getMonth(), x.getDate()]; };
    const ana = tarihli.filter(x => x.status !== 'bitti').sort((x, y) => new Date(x.due_date) - new Date(y.due_date))[0] || tarihli.at(-1); const [Y, M] = gun(ana.due_date);
    const by = {}; for (const x of tarihli) { const [y, m, g] = gun(x.due_date); if (y === Y && m === M) (by[g] ||= []).push(x); }
    const bas = (new Date(Y, M, 1).getDay() + 6) % 7, son = new Date(Y, M + 1, 0).getDate(); const [bY, bM, bG] = gun(new Date());
    const E = { ai: '✨', musteri: '🤝', freelancer: '🎨', ekip: '✏️' };
    const hucre = Array.from({ length: son }, (_, i) => { const g = i + 1, l = by[g]; const b = bY === Y && bM === M && bG === g ? ' bugun' : ''; const ilk = g === 1 ? ` style="grid-column-start:${bas + 1}"` : '';
      return l ? `<a class="${l.every(x => x.status === 'bitti') ? 'ok' : ''}${b}"${ilk} href="/gorev/${l[0].id}" aria-label="${g}: ${l.map(x => h(temiz(x.title))).join(', ')}" title="${l.map(x => h(temiz(x.title))).join(', ')}">${g}<em aria-hidden="true">${l.every(x => x.status === 'bitti') ? '✅' : E[l[0].stage_role] || '✏️'}</em></a>` : `<div class="${b.trim()}"${ilk}>${g}</div>`; }).join('');
    takvim = `<section class="u-p"><div class="u-ph"><h2>${new Date(Y, M, 15).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</h2><span>✨ yapay zekâ · ✏️ ekip · 🤝 müşteri kararı</span></div><div class="u-cal">${Array.from({ length: 7 }, (_, i) => `<span class="g">${new Date(2024, 0, 1 + i).toLocaleDateString(locale(), { weekday: 'short' })}</span>`).join('')}${hucre}</div></section>`;
  }
  const oran = yuzde(st.done, n);
  const kadran = n ? `<section><h2>Ne kadarı bitti?</h2><svg viewBox="0 0 340 176" role="img" aria-label="${t`${n} adımın ${st.done} tanesi bitti`}" style="width:100%"><path d="M40 160 A130 130 0 0 1 300 160" fill="none" stroke="${IZ}" stroke-width="20" stroke-linecap="round"/>${oran ? `<path d="M40 160 A130 130 0 0 1 300 160" fill="none" stroke="${CH}" stroke-width="20" stroke-linecap="round" pathLength="100" stroke-dasharray="${oran} 200"/>` : ''}<text x="170" y="126" text-anchor="middle" font-family="Poppins,Inter,sans-serif" font-size="42" font-weight="500" fill="${METIN}">${st.done} / ${n}</text><text x="170" y="154" text-anchor="middle" font-size="15" fill="${SOLUK}">adım tamam</text></svg></section>` : '';
  return { rota, takvim, kadran };
}

// ---------- müşteri portalı ----------
const HIZMET = [[/whatsapp|asistan|bot/, '💬'], [/google|harita|seo/, '📍'], [/instagram|sosyal|tiktok|içerik/, '📸'], [/site|web|e-ticaret/, '🌐'], [/reklam|ads/, '📣'], [/mail|e-posta/, '✉️']];
export async function ufukPortal(ctx, { client, svcs, aps, todo, karar, CS_ST, AP_ST, logo = '' }) {
  const h = D.h; ctx.gokSinif = ' genis portal'; const prj = await isler(ctx.user.agency_id, client.id);
  const bek = aps.filter(x => x.status === 'bekliyor'); const ad = String(ctx.user.name).split(' ')[0]; const f1 = fotoSec(client.sector, client.id);
  const done = prj.reduce((s, p) => s + p.done, 0), total = prj.reduce((s, p) => s + p.total, 0);
  const uc = [f1, ...['cekim', 'planlama', 'cay', 'masa'].filter(x => x !== f1)].slice(0, 3);
  const baslik = bek.length ? (bek.length > 1 ? t`${bek.length} karar sizi bekliyor.` : 'bir karar sizi bekliyor.') : prj.length ? 'işleriniz yolunda.' : 'hoş geldiniz.';
  const sag = bek.length ? `<section class="u-karar"><div class="u-uc" aria-hidden="true">${uc.map(x => img(x)).join('')}</div>${karar(bek[0])}${bek.length > 1 ? `<p style="margin:14px 0 0"><a href="/portal/onaylar">${t`Diğer ${bek.length - 1} kararı gör`}</a></p>` : ''}</section>` : `<section class="u-karar"><div class="u-uc" aria-hidden="true" style="margin:0">${uc.map(x => img(x)).join('')}</div></section>`;
  const say = [[prj.length, 'iş yolda'], ...(total ? [[`${done} / ${total}`, 'adım tamam']] : []), [svcs.filter(s => s.status === 'aktif').length, 'aktif hizmet']];
  const son = aps.filter(x => x.status !== 'bekliyor').slice(0, 4);
  return `<div class="u-karsila"><div>${logo}<h1>Merhaba ${h(ad)},<br>${baslik}</h1><p>${bek.length ? 'Bakıp onayladığınızda ekibimiz hemen bir sonraki adıma geçer ⛵' : 'Sizden beklediğimiz bir karar yok. Yeni bir adım olduğunda burada görürsünüz.'}</p><dl class="u-say">${say.map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl><p style="margin:16px 0 0"><a href="/portal/gorunum">🎨 Logo ve kapak</a> · <a href="/uygulama">📱 Telefona kurun</a></p></div>${sag}</div>
${todo}
<div class="u-grid">${prj.length ? `<section class="u-p s12"><h2>İşleriniz nerede?</h2><ul class="u-yaris">${prj.slice(0, 8).map((p, i) => kulvar(p, i, false)).join('')}</ul></section>` : ''}
<section class="u-p s7"><h2>Sizin için çalışanlar</h2><div style="margin-top:10px">${svcs.map(s => `<div class="u-is" style="grid-template-columns:36px minmax(0,1fr) auto"><span class="em" aria-hidden="true">${HIZMET.find(([re]) => re.test(`${s.name} ${s.cat}`.toLocaleLowerCase('tr')))?.[1] || '🧭'}</span><div><b>${h(s.name)}</b><span class="m">${h(s.cat)}</span></div><span style="color:${s.status === 'aktif' ? 'var(--ok-t)' : 'var(--acc-t)'}">${CS_ST[s.status]}</span></div>`).join('') || '<p class="u-bos">Hizmet kaydı yok.</p>'}</div></section>
<section class="u-p s5"><h2>Son kararlarınız</h2><div style="margin-top:10px">${son.map(x => `<div class="u-is" style="grid-template-columns:36px minmax(0,1fr)"><span class="em" aria-hidden="true">${x.status === 'onaylandi' ? '✅' : '✏️'}</span><div><b>${h(x.title)}</b><span class="m">${AP_ST[x.status]}${x.decided_at ? ' · ' + new Date(x.decided_at).toLocaleDateString(locale(), { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' }) : ''}</span></div></div>`).join('') || '<p class="u-bos">Henüz karar vermediniz.</p>'}</div>${son.length ? '<p style="margin:14px 0 0"><a href="/portal/onaylar">Tüm kararlar</a></p>' : ''}</section></div>`;
}
