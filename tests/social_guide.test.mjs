// Arvela Social 0.9 — sayfa rehberi ve "Sıradaki adım" yönlendirmesi. Veritabanı gerektirmez.
import assert from 'node:assert';
import { GUIDES, FLOW, guideKey, flowNext } from '../app/social/guide.mjs';
import { STEPS } from '../app/social/guide-steps.mjs';
import { pipeline } from '../app/social/agents-core.mjs';

// Her rehberin başlığı, açıklaması ve en az iki adımı var; sonraki sayfa yolu "/" ile başlar
for (const [k, g] of Object.entries(GUIDES)) {
  assert.ok(g.e && g.t && g.d, `${k} başlık/açıklama`); assert.ok(STEPS[k]?.length >= 2 && STEPS[k].every(x => x.length === 3 && x.every(Boolean)), `${k} maddeler`);
  if (g.n) assert.ok(g.n[0].startsWith('/'), `${k} sonraki sayfa`);
}
for (const k of Object.keys(STEPS)) assert.ok(GUIDES[k], `${k} rehberi yok`);
assert.equal(FLOW.length, 9);

// Yoldan anahtar: ana sayfalar, ayrıntı sayfaları; dosya/görsel yanıtları rehbersiz
const keys = { '/': 'bugun', '/ajans': 'ajans', '/ajans/kurulum': 'kurulum', '/ajans/is/12': 'is', '/belge/4': 'belge', '/gonderi/yeni': 'gonderi-yeni', '/gonderi/9': 'gonderi',
  '/gonderi/9/paylas': 'paylas', '/gonderi/9/sablon': 'sablon', '/markalar': 'markalar', '/markalar/3': 'marka', '/yonetim/5': 'yonetim', '/yapay-zeka': 'yapay-zeka', '/takvim/': 'takvim', '/gorevler': 'gorevler', '/gorev/8': 'gorev', '/gorev/yeni': 'gorev' };
for (const [p, k] of Object.entries(keys)) assert.equal(guideKey(p), k, p);
for (const p of ['/medya/3', '/gonderi/9/sablon.svg', '/belge/4/indir', '/urun-gorsel/2', '/bilinmeyen']) assert.equal(guideKey(p), null, p);
for (const p of ['/', '/dna', '/strateji', '/moodboard', '/istem', '/urunler', '/ajanlar', '/takvim', '/gonderiler', '/kanallar', '/medya', '/analitik', '/rapor', '/entegrasyonlar', '/ekip', '/paket', '/baglantilar', '/hesabim', '/planla', '/gelistirici', '/baslangic', '/marka-kurulum', '/sozluk', '/ayarlar'])
  assert.ok(GUIDES[guideKey(p)], `${p} rehberi var`);

// Sıradaki adım: yönetici (ajans süreci)
const base = { dna: 'tamam', rapor: { id: 1, status: 'onaylandi' }, strateji: { id: 2, status: 'onaylandi' }, moodboard: { id: 3, status: 'onaylandi' }, monthPosts: 10, nextMonthPosts: 5,
  needMedia: 0, drafts: 0, approvedWaiting: 0, approvedUpcoming: 0, connected: 1, accounts: 1, metricsCount: 0, insightAgeDays: null, day: 5 };
const A = (o) => flowNext({ ...base, ...o }, { admin: true });
assert.equal(A({ dna: 'yok' }).href, '/dna');
assert.equal(A({ rapor: null }).href, '/strateji', 'rapor yoksa hazırlat');
assert.equal(A({ rapor: { id: 7, status: 'onay' } }).href, '/belge/7', 'onay bekleyen rapora doğrudan gider');
assert.equal(A({ moodboard: { id: 9, status: 'onay' } }).href, '/belge/9');
assert.equal(A({ monthPosts: 0 }).href, '/ajans#isler');
assert.equal(A({ needMedia: 3 }).href, '/istem');
assert.equal(A({ drafts: 4 }).href, '/studyo', 'taslak ve düzeltmeler onaya gönderilmeli');
assert.equal(A({ approvedWaiting: 2 }).href, '/onaylar');
assert.equal(A({ approvedUpcoming: 3, connected: 0, accounts: 0 }).href, '/kanallar');
assert.ok(A({ approvedUpcoming: 3, connected: 0, accounts: 2 }).done, 'elle paylaşım hesabı varsa döngü biter');
assert.equal(A({ metricsCount: 5 }).href, '/strateji', 'ölçüm varsa içgörü');
assert.equal(A({ nextMonthPosts: 0, day: 22 }).href, '/ajans?ay=gelecek#isler', 'ay sonunda gelecek ay planı');
assert.ok(A({}).done);
// Müşteri (yönetici olmayan)
const C = (o) => flowNext({ ...base, voiceOk: true, posts: 3, consent: true, brandId: 4, ...o });
assert.equal(C({ voiceOk: false }).href, '/markalar/4');
assert.equal(C({ accounts: 0 }).href, '/kanallar');
assert.equal(C({ posts: 0, consent: false }).href, '/yapay-zeka');
assert.equal(C({ posts: 0 }).href, '/planla');
assert.equal(C({ needMedia: 2 }).href, '/studyo');
assert.match(C({ drafts: 2, approvals: false }).text, /onaylayın/, 'onay akışı olmayan pakette doğrudan onay');

// 0.11: marka kurulumu eksikse (logo, görseller) her iki rolde de sıradaki adım kurulumdur
const eksik = { ready: false, visuals: 1, missing: [{ k: 'logo', t: 'Logo ve renkler' }, { k: 'gorseller', t: 'Marka görselleri' }] };
assert.equal(A({ setup: eksik }).href, '/marka-kurulum');
assert.match(C({ setup: eksik }).text, /logo ve renkler, en az 3 marka görseli \(1\/3\)/);
assert.equal(A({ setup: { ready: true, missing: [] }, dna: 'yok' }).href, '/dna', 'kurulum tamamsa ajans süreci sürer');

// Ajans merkezi süreç hattı da taslakları gösterir
const ps = { dna: 'tamam', rapor: { status: 'onaylandi' }, strateji: { status: 'onaylandi' }, moodboard: { status: 'onaylandi' }, monthPosts: 5, needMedia: 0, approvedWaiting: 0, published30: 0, metricsCount: 0, insightAgeDays: null };
assert.match(pipeline({ ...ps, drafts: 5 }).next.text, /5 taslak/);
assert.equal(pipeline({ ...ps, drafts: 0 }).next.stage, 'yayin');
console.log('social_guide: tamam');

// 0.13: Ayarlar merkezi — role göre kartlar; menüden çıkan sayfalar merkezde
{
  const { settingsFor, SETTINGS_PATHS } = await import('../app/social/guide.mjs');
  const flat = (o) => settingsFor(o).flatMap(([, i]) => i.map(x => x[0]));
  assert.ok(flat({ admin: true, owner: true }).includes('/ajanlar') && flat({ admin: true, owner: true }).includes('/paket'));
  assert.ok(!flat({}).includes('/ajanlar') && !flat({}).includes('/paket') && flat({}).includes('/yapay-zeka'), 'müşteri: ajans ve sahip sayfaları yok');
  for (const p of ['/markalar', '/strateji', '/moodboard', '/rapor', '/yapay-zeka', '/ajanlar', '/baglantilar', '/entegrasyonlar', '/ekip', '/paket', '/sozluk']) assert.ok(SETTINGS_PATHS.has(p), p);
  assert.equal(GUIDES.istem.t, 'Görsel stüdyosu');
  console.log('social_guide ayarlar: tamam');
}
