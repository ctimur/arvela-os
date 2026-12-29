// Arvela Social görev bağlantısı (0.17): kişi ve çalışma alanı kapsamı, anahtarın saklanışı ve silinişi. Veritabanı gerektirmez.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = (f) => fs.readFileSync(new URL('../app/social/' + f, import.meta.url), 'utf8'); const b = src('baglanti.mjs');
assert.match(b, /const MINE = `t\.workspace_id=\$1 AND EXISTS \(SELECT 1 FROM task_people p WHERE p\.task_id=t\.id AND p\.user_id=\$2 AND p\.role='sorumlu'\)`/);
assert.equal((b.match(/FROM tasks t/g) || []).length, (b.match(/WHERE \$\{MINE\}/g) || []).length, 'her görev sorgusu kişiyle sınırlı');
assert.match(b, /u\.active AND u\.role IN \('owner','editor'\)/, 'pasif kişi ve onaylayıcı giremez');
assert.match(b, /VALUES \(\$1,\$2\)[^`']*(?:'[^']*')*.*sha\(key\)/s, 'anahtarın yalnız karması yazılır');
for (const f of ['notify.mjs', 'auth.mjs', 'admin.mjs']) assert.match(src(f), /DELETE FROM task_keys WHERE user_id=\$1/, f + ': şifre değişince anahtar silinir');
console.log('social_baglanti tamam');
