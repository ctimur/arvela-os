// Arvela Social 0.11 — yeni başlayanlar için marka kurulumu (logo ve marka görselleri zorunlu) ve yol haritası. Veritabanı gerektirmez.
import assert from 'node:assert';
import { setupStatus, SETUP_STEPS, MIN_VISUALS, TONE_CARDS, journey, GLOSSARY, missingText } from '../app/social/setup-core.mjs';

const full = { name: 'Nova Diş', sector: 'Klinik', offer: 'İmplant', audience: '25-55 yaş', logo_id: 7, tone: 'samimi' };
// Eksiksiz marka hazır; hesap isteğe bağlı
let s = setupStatus(full, { visuals: MIN_VISUALS, accounts: 0 });
assert.ok(s.ready); assert.equal(s.first, 'hesaplar', 'isteğe bağlı eksik adım sonra gelir');
assert.equal(setupStatus(full, { visuals: 3, accounts: 1 }).first, 'ozet');
assert.equal(setupStatus(full, { visuals: 3, accounts: 1 }).pct, 100);
// Logo zorunlu
s = setupStatus({ ...full, logo_id: null }, { visuals: 5 });
assert.ok(!s.ready); assert.deepEqual(s.missing.map(x => x.k), ['logo']); assert.equal(s.first, 'logo');
// En az MIN_VISUALS marka görseli zorunlu
s = setupStatus(full, { visuals: MIN_VISUALS - 1 });
assert.ok(!s.ready); assert.equal(s.first, 'gorseller'); assert.match(missingText(s), new RegExp(`${MIN_VISUALS - 1}/${MIN_VISUALS}`));
// Boş marka: ilk adım işletme; tüm zorunlular eksik
s = setupStatus({ name: 'Yeni' }, {});
assert.equal(s.first, 'isletme'); assert.deepEqual(s.missing.map(x => x.k), ['isletme', 'kitle', 'logo', 'gorseller']);
assert.ok(SETUP_STEPS.filter(x => x.req).length === 4 && SETUP_STEPS.every(x => x.e && x.t && x.d));
for (const [, [e, t, ex]] of Object.entries(TONE_CARDS)) assert.ok(e && t && ex);

// Yol haritası: kurulum eksikse ilk aşama "şu an buradasınız"
const base = { dna: 'yok', monthPosts: 0, posts: 0, needMedia: 0, drafts: 0, approvedWaiting: 0, approvedUpcoming: 0, published30: 0, connected: 0, accounts: 0, metricsCount: 0 };
let j = journey({ ...base, setup: { ready: false } }, { admin: true });
assert.equal(j.length, 7); assert.equal(j.find(r => r.cur).k, 'kurulum');
j = journey({ ...base, setup: { ready: true } }, { admin: true }); assert.equal(j.find(r => r.cur).k, 'dna');
j = journey({ ...base, setup: { ready: true } }); assert.equal(j.length, 5, 'müşteri ajans aşamalarını görmez'); assert.equal(j.find(r => r.cur).k, 'icerik');
j = journey({ ...base, setup: { ready: true }, dna: 'tamam', rapor: { status: 'onaylandi' }, strateji: { status: 'onaylandi' }, moodboard: { status: 'onay' } }, { admin: true });
assert.equal(j.find(r => r.cur).k, 'plan'); assert.equal(j.find(r => r.k === 'plan').st, 1);
assert.ok(j.every(r => r.href.startsWith('/')));
// Tüm taslaklar onaya gönderildiyse onay aşaması onay bekleyenleri açar
j = journey({ ...base, setup: { ready: true }, approvedWaiting: 3 }); assert.equal(j.find(r => r.k === 'onay').href, '/gonderiler?durum=onay');
j = journey({ ...base, setup: { ready: true }, drafts: 2, approvedWaiting: 3 }); assert.equal(j.find(r => r.k === 'onay').href, '/gonderiler?durum=hazirlik');
assert.ok(GLOSSARY.length >= 15 && GLOSSARY.every(([t, d]) => t && d));
console.log('social_setup: tamam');
