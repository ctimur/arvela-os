// Arvela Social 0.18: marka durumu panosu (aciliyet, rol), marka geçiş adresleri, Türkçe arama ve istemci betiği kuralları.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { health, byUrgency, BRAND_TO, fold, likeOf, FOLD_SQL, pagesFor, findPages } = await import('../app/social/pano-core.mjs');
const { guideKey } = await import('../app/social/guide.mjs');
const { sectionOf } = await import('../app/social/nav.mjs');

// Aciliyet: paylaşılamayan ve kopan hesap her şeyin önünde; tek ana düğme ilk maddeden gelir
const iyi = { id: 1, hazir: true, gunler: ['2027-01-02'] };
assert.deepEqual(health(iyi).issues, []); assert.equal(health(iyi).action.to, '/takvim');
const h = health({ ...iyi, onay: 3, hata: 1, geciken: 2 }); assert.deepEqual(h.issues.map(i => i.k), ['hata', 'geciken', 'onay']); assert.equal(h.level, 0); assert.equal(h.action.to, '/');
assert.equal(health({ ...iyi, kopuk: 1 }).action.to, '/kanallar'); assert.equal(health({ id: 2, hazir: false, gunler: [] }).issues[0].k, 'kurulum');
assert.ok(!health({ id: 2, hazir: false, gunler: [] }).issues.some(i => i.k === 'bos'), 'kurulum bitmeden "boş takvim" denmez');
assert.deepEqual(health({ ...iyi, hazir: false, hata: 2, onay: 1 }, 'approver').issues.map(i => i.k), ['onay'], 'onaylayıcı yalnız onay işini görür');
const sira = [{ r: { id: 1 }, h: health(iyi) }, { r: { id: 2 }, h: health({ ...iyi, onay: 1 }) }, { r: { id: 3 }, h: health({ ...iyi, hata: 1 }) }].sort(byUrgency).map(x => x.r.id); assert.deepEqual(sira, [3, 2, 1]);
// Marka geçişi yalnız bilinen sayfalara
for (const p of ['/', '/onaylar', '/studyo', '/kanallar', '/marka-kurulum', '/takvim']) { assert.ok(BRAND_TO.has(p), p); assert.ok(guideKey(p)); }
for (const p of ['//kotu.site', 'https://kotu.site', '/yonetim', '/cikis']) assert.ok(!BRAND_TO.has(p), p);

// Arama: Türkçe harf farkı yok sayılır, LIKE joker karakterleri düz metindir
for (const x of ['ISITICI', 'ısıtıcı', 'İsitici', 'isitici']) assert.equal(fold(x), 'isitici'); assert.equal(fold('Çiğ Köfte ŞÜ'), 'cig kofte su');
assert.equal(likeOf('%50_'), '%\\%50\\_%'); const [, a, b] = /'([^']*)','([^']*)'\)\)$/.exec(FOLD_SQL('x')); assert.equal([...a].length, [...b].length, 'translate eşlemesi bire bir');
const ap = pagesFor({ role: 'approver' }).map(r => r[0]); for (const p of ['/gonderi/yeni', '/gorev/yeni', '/studyo', '/dna', '/ekip', '/yonetim']) assert.ok(!ap.includes(p), 'onaylayıcı bulmamalı: ' + p);
const ed = pagesFor({ role: 'editor' }).map(r => r[0]); assert.ok(ed.includes('/gonderi/yeni') && !ed.includes('/paket') && !ed.includes('/ajans')); assert.equal(new Set(ed).size, ed.length);
assert.equal(findPages('takvım', { role: 'owner' })[0][0], '/takvim'); assert.deepEqual(findPages('  ', {}), []); assert.equal(findPages('dna', { admin: true, role: 'owner' })[0][0], '/dna'); assert.equal(findPages('marka dna', { role: 'owner' }).length, 0);
assert.equal(sectionOf('/ara'), 'ara'); assert.equal(guideKey('/ara'), 'ara');

// Tarayıcının kendi uyarı kutuları kullanılmaz; betik ayrıştırılabilir
const { CLIENT_JS } = await import('../app/social/client.mjs'); new Function(CLIENT_JS); assert.ok(!/\balert\(/.test(CLIENT_JS)); assert.equal(CLIENT_JS.match(/\bconfirm\(/g).length, 1, 'yalnız <dialog> desteklemeyen tarayıcı için');
// Kiracı sınırı: panodaki ve aramadaki her sorgu çalışma alanıyla süzülür
const src = fs.readFileSync(new URL('../app/social/pano.mjs', import.meta.url), 'utf8'); assert.equal((src.match(/workspace_id=\$1/g) || []).length, 3);
console.log('social pano ok');
