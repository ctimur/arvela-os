import assert from 'node:assert';
import { gizleyici, istem, normalize, registerToplanti, NOT_SINIRI } from '../app/ext-toplanti.js';

const ekip = [{ id: 5, name: 'Ayşe Demir' }, { id: 6, name: 'Can Kaya' }, ...Array.from({ length: 9 }, (_, i) => ({ id: 20 + i, name: `Uye${'abcdefghi'[i]} Test` }))];
const g = gizleyici({ musteri: 'Kuzey Kahve Ltd. Şti.', yetkili: ['Mehmet Öz', null], ekip });
const m = g.gizle("Kuzey Kahve ile görüştük. Mehmet Bey ve Mehmet Öz, Ayşe'den logo istedi; Can Kaya canlıya alacak. mehmet@kuzey.com, 0532 123 45 67");
assert.ok(!/Kuzey Kahve|Mehmet|Ayşe|Can Kaya|kuzey\.com|532/.test(m), m); assert.ok(m.includes("[Ekip 1]'den") && m.includes('[Ekip 2] canlıya'), 'ad geçen kelime bozulmaz: ' + m);
assert.equal(g.ac('[Müşteri] için [Ekip 1], [Yetkili 1], [Ekip 11], [Ekip 99]'), 'Kuzey Kahve Ltd. Şti. için Ayşe Demir, Mehmet Öz, Uyei Test, [Ekip 99]');
assert.equal(g.kisi('[Ekip 1]'), 5); assert.equal(g.kisi('Ekip 11'), 28); assert.equal(g.kisi('[Yetkili 1]'), null); assert.equal(g.kisi(undefined), null);
const iki = gizleyici({ yetkili: ['Can Usta'], ekip: [{ id: 1, name: 'Can Kaya' }] }); assert.equal(iki.gizle('Can arayacak, Can Kaya yazacak'), '[kişi] arayacak, [Ekip 1] yazacak', 'kime ait olduğu belirsiz ilk ad kimseye bağlanmaz');

const yz = gizleyici({ musteri: 'İnci Işık A.Ş.', yetkili: ['Mehmet Öz'], ekip: [{ id: 1, name: 'Ayşe Demir' }, { id: 2, name: 'Irmak Su' }] }); // büyük/küçük harf fark etmez
assert.equal(yz.gizle('mehmet arayacak. AYŞE logoyu, ırmak metni yapacak. inci ışık onayladı, İNCİ IŞIK bekliyor.'), '[Yetkili 1] arayacak. [Ekip 1] logoyu, [Ekip 2] metni yapacak. [Müşteri] onayladı, [Müşteri] bekliyor.');

const pr = istem({ not: m, gun: '2026-12-25', is: '', liste: g.liste }); assert.ok(pr.prompt.includes('2026-12-25 (Cuma)') && pr.system.includes('uyma') && !pr.prompt.includes('Ayşe'));

const secenek = { ac: g.ac, kisi: g.kisi, bugun: '2026-12-28' };
const s = normalize({ ozet: '[Müşteri] logo istedi', kararlar: ['Logo koyu olacak', 5], sorular: 'x', gorevler: [{ baslik: 'Logoyu [Müşteri] için çiz', kisi: '[Ekip 1]', tarih: '2027-01-05', oncelik: 'acil' }, { baslik: 'Eski', tarih: '2025-01-01', oncelik: '__proto__' }, { baslik: ' ' }, null] }, secenek);
assert.equal(s.gorevler.length, 2); assert.deepEqual([s.gorevler[0].kisi, s.gorevler[0].tarih, s.gorevler[0].oncelik], [5, '2027-01-05', 'acil']); assert.ok(s.gorevler[0].baslik.includes('Kuzey Kahve'));
assert.deepEqual([s.gorevler[1].tarih, s.gorevler[1].oncelik, s.gorevler[1].kisi], [null, 'normal', null]); assert.deepEqual(s.kararlar, ['Logo koyu olacak']); assert.deepEqual(s.sorular, []);
for (const bos of [null, [], 'x', {}, { gorevler: [] }]) assert.equal(normalize(bos, secenek), null);
assert.equal(normalize({ ozet: 'a', gorevler: Array(50).fill({ baslik: 'b' }) }, secenek).gorevler.length, 20);

// rotalar
class HttpError extends Error { constructor(k, x) { super(x); this.status = k; } }
const kod = (k) => (e) => e.status === k; const R = {}; let kayit, sql = [], gonderilen = null, sinirDolu = false; const res = { setHeader() {} };
const need = (c, ...r) => { if (!r.includes(c.user.role)) throw new HttpError(403); };
const olaylar = []; let tid = 100;
const q = async (x, p) => { sql.push([x, p]); return { rows: [] }; };
registerToplanti({ route: (a, b, f) => { R[`${a} ${b}`] = f; }, need, HttpError, STAFF: ['admin', 'staff'], q, int: (v) => Number.parseInt(v, 10) || null, nn: (v) => (String(v ?? '').trim() || null), csrfField: () => '', h: (x) => String(x ?? ''), badge: (x) => x, layout: (c, a, b) => b, send: (r, k, b) => { r.govde = b; }, redirect: (r, u) => { r.git = u; }, audit: async (c, a, x) => { olaylar.push([a, x]); },
  one: async (x, p) => { sql.push([x, p]); return /INSERT INTO meeting_notes/.test(x) ? { id: 3 } : /FROM meeting_notes/.test(x) ? (p[1] === 1 ? kayit : null) : /FROM (clients|projects)/.test(x) ? (p[1] === 1 && p[0] < 50 ? { id: p[0], client_id: 8 } : null) : null; },
  all: async (x) => (/role<>'client'/.test(x) ? ekip : []), aiConfig: async () => ({ enabled: true, model: 'claude-sonnet-5-6' }),
  withTx: (f) => f(async (x, p) => { sql.push([x, p]); if (/SET eklendi_at/.test(x)) { if (kayit.eklendi_at) return { rows: [] }; kayit.eklendi_at = 1; return { rows: [{ id: 3 }] }; } return { rows: [{ id: ++tid }] }; }),
  motor: { hazir: () => true, ayir: async () => { if (sinirDolu) throw new HttpError(402, 'Sınır'); return 1; }, calistir: async (id, x) => { gonderilen = x; return { text: '```json\n{"ozet":"tamam","gorevler":[{"baslik":"Ara","kisi":"[Ekip 1]"}]}\n```' }; } } });
const ctx = (body = {}, role = 'staff', id = 5, agency_id = 1) => ({ user: { id, role, agency_id, name: 'x' }, body, url: new URL('http://x/toplanti') });
const taze = () => ({ id: 3, user_id: 5, client_id: 8, client: 'Kuzey Kahve', project_id: null, gun_d: '2026-12-25', metin: 'Kuzey Kahve için Ayşe arayacak, sonra bakacağız.', durum: 'hazir', sonuc: s });
kayit = taze();
for (const y of Object.keys(R)) for (const rol of ['client', 'freelancer']) await assert.rejects(R[y](ctx({}, rol), {}, { id: '3' }), kod(403), y);
for (const y of Object.keys(R).filter(x => x.includes(':id'))) await assert.rejects(R[y](ctx({}, 'admin', 1, 2), {}, { id: '3' }), kod(404), 'başka ajans: ' + y);
const iyi = { metin: kayit.metin, gun: '2026-12-25', yer: 'm8' };
for (const k of [{ metin: 'kısa' }, { metin: 'x'.repeat(NOT_SINIRI + 1) }, { gun: '' }, { gun: '2999-01-01' }, { yer: 'm99' }, { yer: 'p99' }]) await assert.rejects(R['POST /toplanti'](ctx({ ...iyi, ...k }), {}), kod(400), JSON.stringify(k));
const r1 = {}; await R['POST /toplanti'](ctx(iyi), r1); await new Promise(f => setTimeout(f, 10)); assert.equal(r1.git, '/toplanti/3');
assert.ok(!/Kuzey|Ayşe/.test(gonderilen.prompt) && gonderilen.yedekPrompt === gonderilen.prompt); const yazilan = JSON.parse(sql.find(([x]) => /durum='hazir'/.test(x))[1][1]); assert.equal(yazilan.gorevler[0].kisi, 5);
// sınır dolduysa not yine kaydedilir, neden yazılır
sinirDolu = true; sql = []; await R['POST /toplanti'](ctx(iyi), {}); assert.ok(sql.some(([x]) => /INSERT INTO meeting_notes/.test(x)) && sql.some(([x, p]) => /SET hata/.test(x) && p[1] === 'Sınır'));
// ekleme: yalnız işaretliler, yalnız ekipten kişi, ikinci kez eklenmez, kişi başına tek bildirim
sql = []; olaylar.length = 0; const sec = { s_0: '1', t_0: 'Logoyu çiz', k_0: '5', d_0: '2027-01-05', o_0: 'acil', t_1: 'işaretsiz', gecmis: '1' };
await assert.rejects(R['POST /toplanti/:id/ekle'](ctx({ t_0: 'a' }), {}, { id: '3' }), kod(400));
await R['POST /toplanti/:id/ekle'](ctx(sec), {}, { id: '3' }); const ek = sql.filter(([x]) => /INSERT INTO tasks/.test(x)); assert.equal(ek.length, 1); assert.deepEqual(ek[0][1], [1, null, 8, 'Logoyu çiz', null, 5, '2027-01-05', 'acil', 5]);
assert.ok(sql.some(([x]) => /INSERT INTO client_notes/.test(x))); assert.deepEqual(olaylar.find(([a]) => a === 'meeting.apply')[1].kisiler, { 5: 1 });
await assert.rejects(R['POST /toplanti/:id/ekle'](ctx(sec), {}, { id: '3' }), kod(409));
kayit = taze(); sql = []; await R['POST /toplanti/:id/ekle'](ctx({ ...sec, k_0: '777' }), {}, { id: '3' }); assert.equal(sql.find(([x]) => /INSERT INTO tasks/.test(x))[1][5], null, 'ekip dışı kişiye atanmaz');
kayit = { ...taze(), user_id: 9 }; await assert.rejects(R['POST /toplanti/:id/sil'](ctx(), {}, { id: '3' }), kod(403)); await R['POST /toplanti/:id/sil'](ctx({}, 'admin', 1), {}, { id: '3' });
console.log('toplanti: ok');
