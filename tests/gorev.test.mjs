import * as K from '../app/gorev-kural.js';
import assert from 'node:assert';

const now = Date.parse('2026-12-27T20:30:00Z'); // İstanbul 23.30
assert.deepEqual(K.istanbul(now), { d: '2026-12-27', h: '23:30' });
assert.deepEqual(K.istanbul(Date.parse('2026-12-27T21:30:00Z')), { d: '2026-12-28', h: '00:30' }, 'İstanbul günü UTC gününden önce döner');
// vade etiketleri
const v = (d, h, status = 'yapilacak') => K.vade({ due_d: d, due_h: h, status }, now);
assert.deepEqual([v('2026-12-27', '21:00').yaz, v('2026-12-27', '21:00').grup], ['2 sa gecikti', 'gecikti']);
assert.equal(v('2026-12-27', '23:10').yaz, '20 dk gecikti');
assert.equal(v('2026-12-24').yaz, '3 gün gecikti');
assert.equal(v('2026-12-27').grup, 'bugun', 'saatsiz iş gün bitmeden gecikmez');
assert.equal(v('2026-12-28', '10:00').yaz, 'Yarın 10:00');
assert.equal(v('2027-01-03').grup, 'hafta'); assert.equal(v('2027-01-04').grup, 'sonra'); assert.ok(v('2027-01-04').yaz.includes('2027'));
assert.equal(v(null).grup, 'tarihsiz'); assert.equal(v('2026-12-01', null, 'bitti').grup, 'bitti');
// gruplar sırayla ve sırası gelmeyen aşama ayrı
const g = K.grupla([{ id: 1, status: 'yapilacak' }, { id: 2, due_d: '2026-12-20', status: 'yapilacak' }, { id: 3, due_d: '2026-12-20', status: 'yapilacak', stage_no: 2, ready_at: null }], now);
assert.deepEqual(g.map(x => x[0]), ['gecikti', 'tarihsiz', 'bekler']);
// erteleme şimdiden ileri
assert.deepEqual(K.ertele({ due_d: '2026-12-20', due_h: '10:00' }, '1g', now), { d: '2026-12-28', h: '10:00' });
assert.deepEqual(K.ertele({ due_d: '2026-12-30', due_h: null }, '3g', now), { d: '2027-01-02', h: null });
assert.deepEqual(K.ertele({ due_d: '2026-12-20', due_h: '10:00' }, '1s', now), { d: '2026-12-28', h: '00:30' });
assert.equal(K.ertele({}, 'bozuk', now), null);
// hatırlatma
assert.equal(K.hatirlatAn('2026-12-28', '10:00', '60', now).toISOString(), '2026-12-28T06:00:00.000Z');
assert.equal(K.hatirlatAn('2026-12-28', null, '0', now).toISOString(), '2026-12-28T06:00:00.000Z', 'saatsiz işte sabah 09.00');
assert.equal(K.hatirlatAn('2026-12-28', '10:00', '', now), null); assert.equal(K.hatirlatAn('2026-12-27', '23:40', '60', now), null, 'geçmiş an kurulmaz'); assert.equal(K.hatirlatAn('2026-12-28', '10:00', '7', now), null);
// tarih ve saat doğrulama
assert.equal(K.tarihMi('2026-02-30'), null); assert.equal(K.tarihMi('2026-02-28'), '2026-02-28'); assert.equal(K.saatMi('24:00'), null); assert.equal(K.saatMi('09:05'), '09:05');
// adresten kayıt
assert.deepEqual(K.yoldanRef('/musteriler/12?x=1'), { tur: 'musteri', id: 12, url: '/musteriler/12' });
assert.deepEqual(K.yoldanRef('/projeler/3/kitap').tur, 'proje'); assert.equal(K.yoldanRef('/siteler').tur, 'sayfa');
for (const y of ['//kotu.com', '/portal', '/gorev/5', 'javascript:alert(1)', '/musteriler/1/../../x', '/constructor']) assert.equal(K.yoldanRef(y), null, y);
for (const y of ['//kotu.com', '/\\kotu.com', 'https://kotu.com', '', '/a b']) assert.equal(K.guvenliYol(y), '/gorevler', y);
assert.equal(K.guvenliYol('/gorevler?sure=bugun'), '/gorevler?sure=bugun');
// kontrol listesi ve etiket
assert.deepEqual(K.maddeler('- a\n2) b\n\n* c'), ['a', 'b', 'c']); assert.equal(K.etiketler('#seo, seo, reklam,'), 'seo, reklam');
// yetki
const is = { assignee_id: 7, creator_id: 2 };
assert.deepEqual(K.yetki({ id: 9, role: 'freelancer' }, is), { gor: false, duzenle: false, sil: false, gecmis: false });
assert.equal(K.yetki({ id: 9, role: 'freelancer' }, { ...is, ortak: true }).gor, true, 'ortak sorumlu freelancer görür');
assert.equal(K.yetki({ id: 7, role: 'client' }, is).gor, false, 'müşteri hiç görmez');
assert.equal(K.yetki({ id: 3, role: 'staff' }, is).sil, false); assert.equal(K.yetki({ id: 2, role: 'staff' }, is).sil, true); assert.equal(K.yetki({ id: 1, role: 'admin' }, is).gecmis, true);
// takvim
const gun = K.ayGunleri('2026-12'); assert.equal(gun[0].d, '2026-11-30'); assert.equal(gun.length % 7, 0); assert.ok(gun.some(x => x.d === '2026-12-31')); assert.equal(K.ayGunleri('2027-02').length, 28);
assert.equal(K.ayKaydir('2026-12', 1), '2027-01'); assert.equal(K.ayKaydir('2027-01', -1), '2026-12');
// tekrar: ay sonu, yıl, hafta içi, seri başlangıcı
const T = (k, ilk, n) => { let d = ilk; const o = []; for (let i = 0; i < n; i++) o.push(d = K.sonrakiTekrar(k, ilk, d)); return o; };
assert.deepEqual(T('ay', '2026-12-31', 3), ['2027-01-31', '2027-02-28', '2027-03-31'], 'kısa aydan sonra yine 31');
assert.deepEqual(T('uc_ay', '2026-11-30', 2), ['2027-02-28', '2027-05-30']); assert.deepEqual(T('yil', '2028-02-29', 4).at(-1), '2032-02-29');
assert.deepEqual(T('haftaici', '2027-01-01', 2), ['2027-01-04', '2027-01-05']); assert.deepEqual(T('iki_hafta', '2026-12-28', 2), ['2027-01-11', '2027-01-25']); assert.deepEqual(T('gun', '2026-12-31', 1), ['2027-01-01']);
assert.equal(K.sonrakiTekrar('hafta', '2026-12-28', '2027-01-20'), '2027-01-25', 'uzun aradan sonra gün kaymaz'); assert.equal(K.sonrakiTekrar('ay', '2027-01-05', '2026-12-01'), '2027-01-05'); assert.equal(K.sonrakiTekrar('constructor', '2027-01-05', '2027-01-05'), null);
for (const k of Object.keys(K.TEKRAR)) { assert.ok(K.tekrarYaz(k, '2026-12-31')); assert.ok(Object.hasOwn(K.TEKRAR_ONCE, k)); }
assert.equal(K.tekrarYaz('hafta', '2026-12-28'), 'Her hafta pazartesi');
// şablon adımları: boş ad atılır, güne göre dizilir, sınırlar tutulur
assert.deepEqual(K.adimlar({ t_0: 'Son', g_0: '9', t_1: ' ', t_2: 'İlk', g_2: '-4', k_2: '7', o_2: 'acil', m_2: '- a\n- b', t_3: 'Uzak', g_3: '9999', o_3: 'bozuk' }),
  [{ ad: 'İlk', gun: 0, kisi: 7, oncelik: 'acil', maddeler: ['a', 'b'] }, { ad: 'Son', gun: 9 }, { ad: 'Uzak', gun: 365 }]);
for (const [ad, ac, l] of K.HAZIR_SABLON) { assert.ok(ad && ac && l.length > 3); assert.deepEqual(l.map(x => x.gun), l.map(x => x.gun).sort((a, b) => a - b), ad); for (const x of l) assert.ok(!x.oncelik || K.ONCELIK[x.oncelik]); }
console.log('gorev: ok');
