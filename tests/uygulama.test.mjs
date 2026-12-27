import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { sifrele, imza, anahtarUret, adresMi, aboneMi } from '../app/web-push.js';
import { registerUygulama, cihazAdi, SW_JS, UYGULAMA_JS } from '../app/ext-uygulama.js';

// RFC 8291 bölüm 5'teki örnek: aynı anahtar ve tuzla bayt bayt aynı çıktı
const AUTH = 'BTBZMqHH6r4Tts7J_aSIgg', P = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
const c = sifrele('When I grow up, I want to be a watermelon', { p256dh: P, auth: AUTH }, { anahtar: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', tuz: 'DGv6ra1nlYgDCS1FRnbzlw' });
assert.equal(c.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');

// VAPID imzası genel anahtarla doğrulanır; hedef yalnız servisin kökü
{ const k = anahtarUret(); const s = imza('https://fcm.googleapis.com/fcm/send/abc', k, 'https://os', 0); const [, jwt, g] = /^vapid t=(\S+), k=(\S+)$/.exec(s); assert.equal(g, k.genel); const [a, b, im] = jwt.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { aud: 'https://fcm.googleapis.com', exp: 43200, sub: 'https://os' }); const { d, ...genel } = k.ozel;
  assert.ok(crypto.verify('sha256', Buffer.from(`${a}.${b}`), { key: crypto.createPublicKey({ key: genel, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(im, 'base64url'))); }

// yalnız bilinen bildirim servisleri (iç ağa ya da başka adrese istek attırılamaz)
for (const x of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(adresMi(x), x);
for (const x of ['http://fcm.googleapis.com/x', 'https://postgres:5432/', 'https://169.254.169.254/', 'https://fcm.googleapis.com.evil.com/x', 'https://evilpush.apple.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'file:///etc/passwd', '', null]) assert.ok(!adresMi(x), String(x));
const iyi = { endpoint: 'https://fcm.googleapis.com/fcm/send/x', p256dh: P, auth: AUTH }; assert.ok(aboneMi(iyi)); assert.ok(!aboneMi({ ...iyi, auth: 'x' })); assert.ok(!aboneMi({ ...iyi, p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url') })); assert.ok(!aboneMi());
assert.equal(cihazAdi('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Safari/604.1'), 'iPhone · Safari'); assert.equal(cihazAdi('Mozilla/5.0 (Windows NT 10.0) Chrome/150 Safari/537 Edg/150'), 'Windows · Edge');
new Function(SW_JS); new Function(UYGULAMA_JS);

// rotalar
class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
const R = {}, sql = []; let cevap = 201, iptal = null; const k = anahtarUret();
const u = registerUygulama({ route: (m, p, f) => { R[`${m} ${p}`] = f; }, q: async (s, a) => sql.push([s, a]), one: async (s, a) => { sql.push([s, a]); return /push_anahtar/.test(s) ? k : /push_iptal/.test(s) ? iptal : { id: 1, yeni: true }; }, all: async () => [{ id: 11, ...iyi }], need: (x, ...r) => { if (!r.includes(x.user.role)) throw new HttpError(403); }, HttpError, int: Number,
  h: String, csrfField: () => '', layout: () => '', send: () => {}, redirect: (r, to) => { r.to = to; }, audit: async () => {}, fmtDate: String, gonder: async () => { if (cevap === 'hata') throw new Error('ağ'); return cevap; } });
const ctx = (body, role = 'staff') => ({ user: { id: 5, agency_id: 1, role }, session: { id: 's1' }, body, req: { headers: {} } }); const res = () => ({ writeHead() {}, end() {} }); const kod = (n) => (e) => e.status === n;
await assert.rejects(R['POST /uygulama/abone'](ctx({ ...iyi, uid: '5' }, 'client'), res()), kod(403)); await assert.rejects(R['POST /uygulama/abone'](ctx({ ...iyi, uid: '6' }), res()), kod(409)); await assert.rejects(R['POST /uygulama/abone'](ctx({ ...iyi, endpoint: 'https://localhost/', uid: '5' }), res()), kod(400)); assert.ok(!sql.some(([s]) => /INSERT INTO push_abone/.test(s)));
await R['POST /uygulama/abone'](ctx({ ...iyi, uid: '5' }), res()); assert.deepEqual(sql.find(([s]) => /INSERT INTO push_abone/.test(s))[1].slice(0, 3), [1, 5, 's1']);
// listeden kapatılan cihaz sessiz yenilemeyle geri açılmaz; kişi düğmeyle açarsa açılır
iptal = { x: 1 }; sql.length = 0; await assert.rejects(R['POST /uygulama/abone'](ctx({ ...iyi, uid: '5', oto: '1' }), res()), kod(409)); assert.ok(!sql.some(([s]) => /INSERT INTO push_abone/.test(s)));
await R['POST /uygulama/abone'](ctx({ ...iyi, uid: '5' }), res()); assert.ok(sql.some(([s]) => /DELETE FROM push_iptal/.test(s)) && sql.some(([s]) => /INSERT INTO push_abone/.test(s))); iptal = null;
// kapanan abonelik silinir; geçici hatada kalır ve hata yukarı taşınmaz
sql.length = 0; assert.equal(await u.kisiye(5, {}), 1); for (const x of [500, 'hata']) { cevap = x; assert.equal(await u.kisiye(5, {}), 0); } assert.ok(!sql.some(([s]) => /DELETE/.test(s))); cevap = 410; await u.kisiye(5, {}); assert.deepEqual(sql.at(-1), ['DELETE FROM push_abone WHERE id=$1', [11]]);
console.log('ok uygulama');
