// Arvela Social 0.20: iki adımlı giriş, QR kod, küçük önizleme ve sürdürülen ajans planı. Veritabanı gerektirmez.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { codeAt, matchStep, stepOf, newSecret, fromB32, otpUri, newBackupCodes, backupHash } = await import('../app/social/totp.mjs');
const { qrMatrix, qrSvg } = await import('../app/social/qr.mjs');
const src = (f) => fs.readFileSync(new URL('../app/social/' + f, import.meta.url), 'utf8');

// RFC 6238 Ek B (SHA-1) örnekleri, son 6 hane
const K = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; assert.equal(fromB32(K).toString(), '12345678901234567890');
for (const [t, c] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) assert.equal(codeAt(K, stepOf(t * 1000)), c);
const now = 1_800_000_000_000; assert.equal(matchStep(K, codeAt(K, stepOf(now)), now), stepOf(now)); assert.equal(matchStep(K, codeAt(K, stepOf(now) - 1), now), stepOf(now) - 1);
assert.equal(matchStep(K, codeAt(K, stepOf(now) - 3), now), null); for (const x of ['', null, '12345', 'abcdef', '1234567']) assert.equal(matchStep(K, x, now), null);
assert.match(newSecret(), /^[A-Z2-7]{32}$/); assert.match(otpUri(K, 'a+b@x.co'), /^otpauth:\/\/totp\/Arvela%20Social:a%2Bb%40x\.co\?secret=\w+&issuer=Arvela%20Social$/);
const codes = newBackupCodes(); assert.equal(new Set(codes).size, 8); assert.match(codes[0], /^[A-Z2-9]{5}-[A-Z2-9]{5}$/); assert.equal(backupHash(codes[0]), backupHash(' ' + codes[0].toLowerCase().replace('-', ' ')));

// QR: boyut sürüme uyar, köşe desenleri yerinde, uzun metin reddedilir
for (const [n, side] of [[10, 21], [100, 37], [200, 53], [420, 69]]) { const m = qrMatrix('a'.repeat(n)); assert.equal(m.length, side); assert.ok(m[0][0] && m[0][6] && !m[1][1] && m[3][3] && m[side - 1][0]); }
assert.throws(() => qrMatrix('a'.repeat(500))); assert.match(qrSvg('x'), /^<svg class="qr"/);

// Şifreyi doğrulayan hiçbir yol ikinci adımı atlamaz; tek doğrudan oturum yeni kayıttır
const a = src('auth.mjs'); assert.equal((a.match(/await signIn\(res, u\.id\)/g) || []).length, 3); assert.equal((a.match(/await startSession\(/g) || []).length, 1); assert.match(a, /startSession\(res, uid, '\/marka-kurulum'\)/);
const g = src('iki-adim.mjs'); assert.match(g, /totp_step IS NULL OR totp_step < \$1/); assert.match(g, /array_remove\(backup_codes, \$1\) WHERE id=\$2 AND \$1 = ANY/); assert.match(g, /seal\(t\.s\)/); assert.match(g, /codes\.map\(backupHash\)/);
assert.ok(g.indexOf("failHit('2a:' + u.id); // önce say") < g.indexOf('const how = await passCode'));
// Onay veren kişi hep asıl görseli görür
assert.match(src('studio.mjs'), /class="wc"[^\n]*pic\(p, \{ src: \(id\) => `\/medya\/\$\{id\}` \}\)/); assert.ok(!src('approve.mjs').includes('?k=1')); assert.match(src('media.mjs'), /thumb IS NULL', \[b/);
// Yarım kalan ajans planı bir kez üretilir
assert.match(src('resume.mjs'), /input->>'agency_run'/); assert.match(src('agency-run.mjs'), /if \(job\.status !== 'bitti'\) await runPlan/); assert.match(src('ai.mjs'), /await withTx\(async \(tq\) => \{ const ids/);
console.log('social iki adım ok');
