import assert from 'node:assert';
import { ayEkle, ayMi, formOku, ham, istem, normalize, registerOzet } from '../app/ext-ozet.js';

assert.deepEqual([ayEkle('2027-01', -1), ayEkle('2026-12', 1), ayMi('2026-13'), ayMi('2026-12'), ayMi(undefined)], ['2026-12', '2027-01', null, '2026-12', null]);
assert.deepEqual(formOku({ ozet: ' a ', yapilan: '- bir\n\n • iki ', sonuc: '-5 puan' }), { ozet: 'a', yapilan: ['bir', 'iki'], sonuc: ['5 puan'], sirada: [] });
const ac = (s) => String(s ?? '').replace('[Müşteri]', 'Kuzey');
assert.deepEqual(normalize({ ozet: '[Müşteri] için', yapilan: ['x', 3], sirada: 'y', sonuc: ['%40 arttı'] }, ac), { ozet: 'Kuzey için', yapilan: ['x'], sonuc: [], sirada: [] }, 'yapay zekânın yazdığı sonuç alınmaz');
for (const bos of [null, [], {}, { ozet: 'a' }, { yapilan: ['a'] }]) assert.equal(normalize(bos, ac), null);
assert.equal(ham({ biten: Array(40).fill('a'), acik: [] }).yapilan.length, 15);
assert.ok(!istem({ biten: ['Kuzey logo'], acik: [], karar: [] }, '2026-12', (s) => s.replace('Kuzey', '[Müşteri]')).prompt.includes('Kuzey'));

class HttpError extends Error { constructor(k, x) { super(x); this.status = k; } }
const kod = (k) => (e) => e.status === k; const R = {}; let sql = [], kayit, portalda = [], musteriler = [], acilan = true, islerVar = true, acikYz = true, cagri = 0; const olaylar = [];
const need = (c, ...r) => { if (!r.includes(c.user.role)) throw new HttpError(403); };
const oz = registerOzet({ noTimer: true, route: (a, b, f) => { R[`${a} ${b}`] = f; }, need, HttpError, STAFF: ['admin', 'staff'], int: (v) => Number.parseInt(v, 10) || null, csrfField: () => '', h: (x) => String(x ?? '').replace(/</g, '&lt;'), badge: (x) => x, layout: (c, a, b) => b, send: (r, k, b) => { r.govde = b; }, redirect: (r, u) => { r.git = u; }, audit: async (c, a, x) => { olaylar.push([a, x, c.user.agency_id]); },
  q: async (x, p) => { sql.push([x, p]); },
  one: async (x, p) => { sql.push([x, p]); if (/INSERT INTO client_reports/.test(x)) return acilan ? { id: 3 } : null; if (/^UPDATE client_reports/.test(x)) return kayit.durum === 'taslak' && !kayit.yayin_at ? { id: 3 } : null; if (/FROM client_reports r JOIN/.test(x)) return p[1] === 1 ? kayit : null; if (/FROM clients/.test(x)) return p[1] === 1 ? { id: p[0], name: 'Kuzey Kahve' } : null; return { id: 3 }; },
  all: async (x, p) => { sql.push([x, p]); return /yayin_at IS NOT NULL/.test(x) ? portalda.filter(y => y.cid === p[0]) : /FROM clients c WHERE c.status/.test(x) ? musteriler : /^SELECT t.title/.test(x) ? (islerVar ? [{ title: 'Yapay zekâ: Kuzey Kahve menüsü' }] : []) : []; },
  motor: { hazir: () => true, ayir: async () => 1, calistir: async (id, x) => { cagri++; assert.ok(!/Kuzey/.test(x.prompt), 'müşteri adı modele gitmez'); return { text: '{"ozet":"[Müşteri] tamam","yapilan":["menü"]}' }; } },
  aiConfig: async () => ({ enabled: acikYz, model: 'claude-sonnet-5-6' }), hatirlat: { musteriye: async () => '' } });
const ctx = (body = {}, role = 'staff', agency_id = 1, client_id = null) => ({ user: { id: 5, role, agency_id, client_id }, body, url: new URL('http://x/ozetler') });
const taze = () => ({ id: 3, client_id: 8, client: 'Kuzey', ay: '2026-12', durum: 'taslak', metin: { ozet: '<b>', yapilan: ['x'], sonuc: [], sirada: [] }, rakam: { biten: 1, karar: 0, isler: [] } }); kayit = taze();
for (const y of Object.keys(R)) for (const rol of y.includes('/portal/') ? ['admin', 'staff', 'freelancer'] : ['client', 'freelancer']) await assert.rejects(R[y](ctx({}, rol), {}, { id: '3' }), kod(403), y + rol);
for (const y of Object.keys(R).filter(x => x.includes('/ozetler/:id'))) await assert.rejects(R[y](ctx({}, 'admin', 2), {}, { id: '3' }), kod(404), 'başka ajans: ' + y);
for (const ay of ['2999-01', '2020-01', 'x']) await assert.rejects(R['POST /ozetler'](ctx({ musteri: '8', ay }), {}), kod(400));
// müşteri yalnız portala konmuş ve kendisine ait özeti görür
portalda = [{ ...taze(), cid: 8 }]; await assert.rejects(R['GET /portal/ozet/:id'](ctx({}, 'client', 1, 9), {}, { id: '3' }), kod(404)); const g = {}; await R['GET /portal/ozet/:id'](ctx({}, 'client', 1, 8), g, { id: '3' }); assert.ok(g.govde.includes('&lt;b>'));
assert.ok((await oz.kart(8)).includes('/portal/ozet/3')); assert.equal(await oz.kart(9), ''); assert.equal(await oz.kutu(9), '');
// portala koyma: boş olmaz, hazırlanırken ya da zaten portaldayken yazılmaz
await assert.rejects(R['POST /ozetler/:id'](ctx({ yayin: '1' }), {}, { id: '3' }), kod(400));
await R['POST /ozetler/:id'](ctx({ yayin: '1', ozet: 'a' }), {}, { id: '3' }); assert.equal(olaylar.at(-1)[0], 'report.publish'); await R['POST /ozetler/:id'](ctx({ ozet: 'a' }), {}, { id: '3' }); assert.equal(olaylar.at(-1)[0], 'report.update');
for (const k of [{ durum: 'hazirlaniyor' }, { yayin_at: 1 }]) { kayit = { ...taze(), ...k }; for (const y of ['POST /ozetler/:id', 'POST /ozetler/:id/yeniden']) await assert.rejects(R[y](ctx({ ozet: 'a' }), {}, { id: '3' }), kod(409)); }
// kendiliğinden hazırlama: yalnız ayın ilk 5 günü 08.00'den sonra, işi olan müşteriye, ajans başına tek bildirim
musteriler = [{ id: 8, agency_id: 1, name: 'Kuzey Kahve' }, { id: 9, agency_id: 1, name: 'Kuzey Kahve' }]; cagri = 0; olaylar.length = 0; sql = [];
assert.equal(await oz.otomatik({ d: '2027-01-06', h: '10:00' }), 0); assert.equal(await oz.otomatik({ d: '2027-01-01', h: '07:59' }), 0); assert.equal(cagri, 0);
assert.equal(await oz.otomatik({ d: '2027-01-01', h: '08:00' }), 2); assert.equal(cagri, 2); assert.deepEqual(olaylar, [['report.ready', { ay: '2026-12', n: 2 }, 1]]); assert.ok(!sql.some(([x]) => /yayin_at=now|yayin_at=CASE/.test(x)), 'kendiliğinden portala konmaz');
assert.equal(JSON.parse(sql.find(([x]) => /metin=\$2/.test(x))[1][1]).ozet, 'Kuzey Kahve tamam');
islerVar = false; assert.equal(await oz.otomatik({ d: '2027-01-01', h: '08:00' }), 0); islerVar = true; acilan = false; assert.equal(await oz.otomatik({ d: '2027-01-01', h: '08:00' }), 0, 'aynı ay ikinci kez açılmaz'); acilan = true;
// yapay zekâ kapalıysa taslak görev adlarıyla kalır, ücretli çağrı yapılmaz
acikYz = false; cagri = 0; sql = []; assert.equal(await oz.otomatik({ d: '2027-01-01', h: '08:00' }), 2); assert.equal(cagri, 0); assert.ok(sql.some(([x, p]) => /INSERT INTO client_reports/.test(x) && p[3].includes('Kuzey Kahve menüsü') && !p[3].includes('Yapay zekâ:'))); assert.ok(sql.some(([x, p]) => /uyari=\$2/.test(x) && /kapalı/.test(p[1])));
console.log('ok ozet');
