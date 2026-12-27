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
console.log('gorev: ok');
