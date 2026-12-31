// Arvela Social 0.19: onayın güvencesi, şifre sıfırlama kuralları, yarım işler, ölçüm geçmişi ve sıkıştırma. Veritabanı gerektirmez.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { contentChanged } = await import('../app/social/plans.mjs');
const src = (f) => fs.readFileSync(new URL('../app/social/' + f, import.meta.url), 'utf8');

// Onaylı içerik: gerçek değişiklik onayı düşürür, tarayıcının satır sonu ve saniye farkı düşürmez
const p = { caption: 'satır 1\nsatır 2', hashtags: '#kahve', first_comment: null, account_ids: [3, 1], scheduled_at: new Date('2027-01-05T11:46:33Z') };
const same = { caption: 'satır 1\r\nsatır 2', hashtags: '#kahve', first_comment: '', account_ids: [1, 3], scheduled_at: new Date('2027-01-05T11:46:00Z') };
assert.equal(contentChanged(p, same), false);
for (const [k, v] of Object.entries({ caption: 'başka', hashtags: '', first_comment: 'yeni', account_ids: [1], scheduled_at: new Date('2027-01-05T11:47:00Z') })) assert.equal(contentChanged(p, { ...same, [k]: v }), true, k);
assert.equal(contentChanged(p, { scheduled_at: null }), true); assert.equal(contentChanged({ caption: null }, { caption: '' }), false);
// Gönderi görselini değiştiren her yer onayı da denetler
for (const f of ['ai.mjs', 'agency.mjs', 'connect.mjs', 'media.mjs', 'posts.mjs']) { const s = src(f); const w = (s.match(/UPDATE posts SET media_ids/g) || []).length; assert.ok(w && (s.match(/await mediaChanged\(/g) || []).length >= w, f); }

// Şifre sıfırlama: yalnız karma saklanır, süresi ve tek kullanımı vardır, oturumlar kapanır
const a = src('auth.mjs'); assert.match(a, /reset_hash=\$1, reset_expires=now\(\) \+ interval '1 hour'/); assert.match(a, /reset_hash=NULL, reset_expires=NULL[^`]*AND reset_hash=\$3/); assert.match(a, /\[sha\(t\), em\]/);
const r = a.slice(a.indexOf("route('POST', '/sifre/:token'")); assert.match(r.slice(0, 1600), /DELETE FROM sessions[\s\S]*DELETE FROM task_keys/);
assert.ok(!/console\.\w+\([^)]*\b(t|tok|em)\b/.test(a), 'bağlantı ve e-posta günlüğe yazılmaz');

// Şema yalnız eklemeli; yarım iş en çok bir kez sürdürülür
const d = src('db.mjs'); for (const t of ['metric_log', 'follower_log']) assert.ok(d.includes('CREATE TABLE IF NOT EXISTS ' + t)); assert.match(d, /NOT \(tries = 0 AND/); assert.ok(!/DROP TABLE|DROP COLUMN/.test(d));
// Sıkıştırma: sorgulu HTML sayfaları sıkıştırılmaz (oturum anahtarı ile adresteki metin aynı yanıtta)
const s = src('server.mjs'); assert.match(s, /!\/\^text\\\/html\/\.test\(type\) \|\| !String\(req\.url\)\.includes\('\?'\)/);
console.log('social güven ok');
