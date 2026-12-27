// Arvela OS — Web Push (RFC 8291 şifreleme, RFC 8292 VAPID imzası), yalnız node:crypto ile; ek paket yok.
import crypto from 'node:crypto';

const b64 = (b) => Buffer.from(b).toString('base64url');
const hkdf = (tuz, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, tuz, info, n));

// İçerik, yalnız alıcı tarayıcının açabileceği biçimde şifrelenir. deneme: testte sabit anahtar ve tuz vermek için.
export function sifrele(metin, { p256dh, auth }, deneme = {}) {
  const alici = Buffer.from(p256dh, 'base64url'), giz = Buffer.from(auth, 'base64url'); const e = crypto.createECDH('prime256v1');
  if (deneme.anahtar) e.setPrivateKey(Buffer.from(deneme.anahtar, 'base64url')); else e.generateKeys();
  const gonderen = e.getPublicKey(); const tuz = deneme.tuz ? Buffer.from(deneme.tuz, 'base64url') : crypto.randomBytes(16);
  const ikm = hkdf(giz, e.computeSecret(alici), Buffer.concat([Buffer.from('WebPush: info\0'), alici, gonderen]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(tuz, ikm, 'Content-Encoding: aes128gcm\0', 16), hkdf(tuz, ikm, 'Content-Encoding: nonce\0', 12));
  const boy = Buffer.alloc(5); boy.writeUInt32BE(4096); boy[4] = gonderen.length;
  return Buffer.concat([tuz, boy, gonderen, c.update(Buffer.from(metin)), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
}

// Sunucunun anahtarı: genel anahtar tarayıcıya verilir, özel anahtar veritabanında kalır.
export function anahtarUret() {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }); const j = privateKey.export({ format: 'jwk' });
  return { genel: b64(Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')])), ozel: j };
}
export function imza(adres, { genel, ozel }, sahip, simdi = Date.now()) {
  const g = `${b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64(JSON.stringify({ aud: new URL(adres).origin, exp: Math.floor(simdi / 1000) + 12 * 3600, sub: sahip }))}`;
  const s = crypto.sign('sha256', Buffer.from(g), { key: crypto.createPrivateKey({ key: ozel, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${g}.${b64(s)}, k=${genel}`;
}

// Yalnız bilinen bildirim servislerine istek atılır; adresi tarayıcı gönderdiği için denetlenir.
const SERVIS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;
export function adresMi(s) { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && !u.password && String(s).length <= 1000 && SERVIS.test(u.hostname); } catch { return false; } }
export function aboneMi({ endpoint, p256dh, auth } = {}) {
  if (!adresMi(endpoint)) return false; const k = Buffer.from(String(p256dh || ''), 'base64url'), a = Buffer.from(String(auth || ''), 'base64url'); if (k.length !== 65 || k[0] !== 4 || a.length !== 16) return false;
  try { const e = crypto.createECDH('prime256v1'); e.generateKeys(); e.computeSecret(k); return true; } catch { return false; } // eğride olmayan anahtar
}
export async function gonder(abone, icerik, anahtar, sahip) {
  const r = await fetch(abone.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10_000), body: sifrele(JSON.stringify(icerik), abone),
    headers: { TTL: '86400', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: imza(abone.endpoint, anahtar, sahip) } });
  await r.body?.cancel().catch(() => {}); return r.status;
}
