// Arvela Social "Galeri" (0.14): menü yapısı, tek ana düğme kuralı, güvenli geri dönüş adresi ve aşamalar.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { SECTIONS, menuFor, sectionOf } = await import('../app/social/nav.mjs');
const { PHASES, phaseOf, nextStep, safeBack, withDone, doneToast, greeting, pic, tile } = await import('../app/social/galeri.mjs');
const { guideKey, GUIDES, SETTINGS_PATHS } = await import('../app/social/guide.mjs');
const { POST_ST, PLANS } = await import('../app/social/plans.mjs');

// Menü: en çok 7 başlık (0.15'te Görevler eklendi; onaylayıcı görevleri görmez); yetkisi olmayan sekmeyi görmez
for (const who of [{ admin: true, role: 'owner' }, { admin: false, role: 'owner' }, { admin: false, role: 'editor' }, { admin: false, role: 'approver' }]) assert.equal(menuFor(who).length, who.role === 'approver' ? 6 : 7, JSON.stringify(who));
const paths = (w) => menuFor(w).flatMap(s => s.tabs.map(t => t[0]));
const ap = paths({ admin: false, role: 'approver' }); for (const p of ['/studyo', '/dna', '/planla', '/marka-kurulum', '/ajans', '/gorevler']) assert.ok(!ap.includes(p), 'onaylayıcı görmemeli: ' + p);
const cl = paths({ admin: false, role: 'owner' }); assert.ok(cl.includes('/planla') && !cl.includes('/ajans') && !cl.includes('/istem')); assert.ok(paths({ admin: true, role: 'owner' }).includes('/istem'));
assert.equal(sectionOf('/medya'), 'studyo'); assert.equal(sectionOf('/ekip'), 'ayar'); assert.equal(sectionOf('/analitik'), 'sonuc');

// Hiçbir sayfa kaybolmadı: eski menüdeki her adres ya menüde ya Ayarlar'da
for (const p of ['/', '/baslangic', '/ajans', '/marka-kurulum', '/dna', '/takvim', '/gonderiler', '/istem', '/planla', '/medya', '/urunler', '/kanallar', '/analitik', '/markalar', '/strateji', '/moodboard', '/rapor', '/yapay-zeka', '/ajanlar', '/baglantilar', '/entegrasyonlar', '/ekip', '/paket', '/hesabim', '/sozluk'])
  assert.ok(sectionOf(p) !== 'ayar' || SETTINGS_PATHS.has(p), 'ulaşılamayan sayfa: ' + p);
for (const s of SECTIONS) for (const [p] of s.tabs) assert.ok(GUIDES[guideKey(p)], 'rehber yok: ' + p);

// Aşamalar her durumu karşılar
for (const st of Object.keys(POST_ST)) assert.ok(PHASES[phaseOf(st)]);
assert.deepEqual(['fikir', 'taslak', 'duzeltme', 'onay', 'onaylandi', 'paylasildi'].map(phaseOf), [0, 1, 1, 2, 3, 4]);

// Tek ana düğme: eksik neyse onu ister, sonra onaya gönderir
const L = PLANS.agency, solo = PLANS.solo; const P = (x) => ({ id: 7, status: 'taslak', caption: 'Merhaba', media_ids: [1], publish_mode: 'elle', ...x });
assert.equal(nextStep(P({ caption: ' ' }), 'editor', L).label, 'Metni yaz'); assert.equal(nextStep(P({ media_ids: [] }), 'editor', L).label, 'Görsel ekle');
assert.equal(nextStep(P(), 'editor', L).action, 'onaya'); assert.equal(nextStep(P({ status: 'fikir' }), 'owner', L).action, 'onaya'); assert.equal(nextStep(P(), 'owner', solo).action, 'onayla', 'onay adımı olmayan pakette doğrudan onay');
assert.equal(nextStep(P({ status: 'onay' }), 'owner', L).action, 'onayla'); assert.equal(nextStep(P({ status: 'onay' }), 'editor', L), null, 'editör onaylayamaz'); assert.equal(nextStep(P(), 'approver', L), null);
assert.equal(nextStep(P({ status: 'onaylandi' }), 'editor', L).href, '/gonderi/7/paylas'); assert.equal(nextStep(P({ status: 'onaylandi', publish_mode: 'otomatik' }), 'editor', L), null); assert.equal(nextStep(P({ status: 'paylasildi' }), 'owner', L), null);

// Geri dönüş: yalnız bilinen uygulama sayfaları (açık yönlendirme yok)
for (const ok of ['/', '/takvim', '/takvim?ay=2026-12&kanal=3', '/onaylar', '/studyo']) assert.equal(safeBack(ok, '/x'), ok);
for (const bad of ['//kotu.example', 'https://kotu.example', '/\\kotu.example', '/yonetim', '/takvim?x=1\r\nSet-Cookie: a=b', '/takvim#x', '', undefined, '/takvim/../yonetim']) assert.equal(safeBack(bad, '/takvim'), '/takvim');
assert.equal(withDone('/takvim?ay=2026-12', 'onayla'), '/takvim?ay=2026-12&tamam=onayla');
const T = (k) => doneToast({ url: new URL('http://x/?tamam=' + encodeURIComponent(k)) }); assert.match(T('onayla'), /Onaylandı/); assert.equal(T('<script>'), ''); assert.equal(T('constructor'), '', 'yalnız tanımlı iletiler');
assert.equal(greeting(8), 'Günaydın'); assert.equal(greeting(20), 'İyi akşamlar');

// Kullanıcı verisi kaçışlanır
assert.ok(!tile(P({ title: '<img src=x onerror=1>' })).includes('<img src=x')); assert.match(pic(P({ media_ids: [] })), /idea/);

// Panel ve sayfa kalıpları: yazı tipi dosyaları yerinde, dış kaynak yok
const css = (await import('../app/social/galeri-css.mjs')).GALERI_CSS;
for (const [, f] of css.matchAll(/url\(\/font\/([\w-]+\.woff)\)/g)) assert.ok(fs.existsSync(new URL('../app/web/assets/' + f, import.meta.url)), f);
assert.ok(!/https?:\/\//.test(css)); assert.match(css, /prefers-reduced-motion/);
console.log('social_nav tamam');
