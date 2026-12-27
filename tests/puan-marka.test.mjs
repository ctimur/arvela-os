import assert from 'node:assert/strict';
import { puanOku, PUANLAR, registerPuan } from '../app/ext-puan.js';
import { gorselTuru, gorselKontrol, registerMarka } from '../app/ext-marka.js';

// puan: yalnız 1-5 tam sayı; "Şimdi değil" puan istemez; yorum kısaltılır
assert.equal(PUANLAR.length, 5);
for (const x of ['0', '6', '', '3.5', '-1', '5 ', undefined]) assert.ok(puanOku({ puan: x }).error, String(x));
assert.deepEqual(puanOku({ puan: '4', yorum: '  Hızlıydı ' }), { puan: 4, yorum: 'Hızlıydı' }); assert.deepEqual(puanOku({ gec: '1' }), { gec: true });
assert.equal(puanOku({ puan: '5', yorum: 'a'.repeat(3000) }).yorum.length, 1000);

// görsel: tür addan değil içerikten; SVG ve HTML geçmez; boyut sınırı
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]), jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]), webp = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');
assert.equal(gorselTuru(png), 'image/png'); assert.equal(gorselTuru(jpg), 'image/jpeg'); assert.equal(gorselTuru(webp), 'image/webp');
for (const x of ['<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>', '<!doctype html><script>', 'GIF89a..........', '']) assert.equal(gorselTuru(Buffer.from(x)), null);
assert.ok(gorselKontrol('logo', { filename: 'a.png', data: Buffer.from('<svg onload=alert(1)></svg>') }).error); assert.ok(gorselKontrol('constructor', { data: png }).error); assert.ok(gorselKontrol('logo', null).error);
assert.ok(gorselKontrol('logo', { data: Buffer.concat([png, Buffer.alloc(1024 * 1024)]) }).error); assert.ok(!gorselKontrol('kapak', { data: Buffer.concat([png, Buffer.alloc(1024 * 1024)]) }).error);

// ortak sahte sunucu
class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
const rotalar = {}; const sql = []; let cevap = () => null;
const need = (ctx, ...r) => { if (!ctx.user) throw new HttpError(401); if (!r.includes(ctx.user.role)) throw new HttpError(403); };
const ortak = { route: (m, p, f) => { rotalar[`${m} ${p}`] = f; }, q: async (s, a) => { sql.push([s, a]); return { rows: [] }; }, one: async (s, a) => { sql.push([s, a]); return cevap(s, a); }, all: async () => [], need, h: String, csrfField: () => '', HttpError, int: (x) => Number.parseInt(x, 10) || 0,
  redirect: (res, to) => { res.to = to; }, send: () => {}, layout: () => '', STAFF: ['admin', 'staff'], audit: async (_c, a, d) => sql.push(['audit ' + a, d]), fmtDate: String, VIA: {} };
const puan = registerPuan(ortak); registerMarka(ortak);
const musteri = { user: { id: 5, role: 'client', client_id: 7, agency_id: 1, name: 'Deniz' }, body: { puan: '5' } };
const kod = (n) => (e) => e.status === n;

// başkasının projesi: sorgu müşteri ve ajansla süzülür, kayıt yoksa 404 ve hiçbir yazma olmaz
await assert.rejects(rotalar['POST /portal/puan/:id'](musteri, {}, { id: '9' }), kod(404)); assert.deepEqual(sql.at(-1)[1], [9, 7, 1]); assert.ok(!sql.some(([s]) => /^(UPDATE|INSERT)/.test(s)));
// ikinci kez puan verilemez (yarış durumunda da)
cevap = (s) => /^SELECT/.test(s) ? { id: 9, project_id: 3, name: 'Site' } : null; await assert.rejects(rotalar['POST /portal/puan/:id'](musteri, {}, { id: '9' }), kod(409)); assert.ok(!sql.some(([s]) => /client_notes/.test(s)));
assert.ok(/puan IS NULL AND kapandi IS NULL .*status='tamamlandi'/.test(sql.at(-1)[0])); // geri çekilen istek ve yeniden açılan proje puanlanamaz
// geçerli puan: müşteri geçmişine ve kayda yazılır; yorum kayda (audit) girmez
cevap = (s) => ({ id: 9, project_id: 3, name: 'Site' }); sql.length = 0; await puan.ver(musteri, 9, 7, { puan: '5', yorum: 'özel not' }, 'portal', 'Deniz');
assert.ok(sql.some(([s, a]) => /client_notes/.test(s) && a[2] === 'Site: 5/5 · özel not')); assert.deepEqual(sql.find(([s]) => s === 'audit rating.give')[1], { id: 3, puan: 5, via: 'portal' });
// "Şimdi değil" puan yazmaz
sql.length = 0; await puan.ver(musteri, 9, 7, { gec: '1' }, 'portal'); assert.ok(!sql.some(([s]) => /SET puan|client_notes|audit/.test(s)));
// ekip rotaları müşteriye ve freelancer'a kapalı; tamamlanmayan projede puan istenmez
for (const role of ['client', 'freelancer']) for (const r of ['POST /projeler/:id/puan', 'GET /musteriler/:id/gorunum', 'POST /musteriler/:id/gorunum']) await assert.rejects(rotalar[r]({ user: { ...musteri.user, role }, body: {} }, {}, { id: '7' }), kod(403));
cevap = () => ({ id: 3, agency_id: 1, status: 'surecte' }); await assert.rejects(rotalar['POST /projeler/:id/puan']({ user: { id: 1, role: 'admin', agency_id: 1 }, body: {} }, {}, { id: '3' }), kod(400));

// görsel: müşteri yalnız kendininkini görür, freelancer hiçbirini
cevap = () => ({ mime: 'image/png', data: png }); await assert.rejects(rotalar['GET /musteri-gorsel/:id/logo'](musteri, {}, { id: '8' }), kod(404)); await assert.rejects(rotalar['GET /musteri-gorsel/:id/logo']({ user: { ...musteri.user, role: 'freelancer' } }, {}, { id: '7' }), kod(403));
{ let bas, govde; await rotalar['GET /musteri-gorsel/:id/logo'](musteri, { writeHead: (_s, x) => { bas = x; }, end: (b) => { govde = b; } }, { id: '7' }); assert.equal(bas['Content-Type'], 'image/png'); assert.equal(bas['X-Content-Type-Options'], 'nosniff'); assert.equal(govde, png); }
console.log('ok puan ve marka');
