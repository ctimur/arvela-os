// Arvela Social — doğrulama uygulaması kodları (RFC 6238, SHA-1, 6 hane, 30 sn) ve tek kullanımlık kurtarma kodları.
// Saf modül. Test: tests/social_iki_adim.test.mjs
import crypto from 'node:crypto';
import { safeEqual, sha } from './lib.mjs';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => Array.from(crypto.randomBytes(32), b => B32[b & 31]).join(''); // 160 bit
export function fromB32(s) { let bits = 0, n = 0; const out = []; for (const c of String(s)) { n = (n << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { bits -= 8; out.push((n >>> bits) & 255); n &= (1 << bits) - 1; } } return Buffer.from(out); }
export const stepOf = (now = Date.now()) => Math.floor(now / 30_000);
export function codeAt(secret, step) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(step)); const h = crypto.createHmac('sha1', fromB32(secret)).update(b).digest(); const o = h[19] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
// Eşleşen zaman dilimi (saat farkı için ±30 sn) ya da null
export function matchStep(secret, code, now = Date.now()) {
  const c = String(code || '').replace(/\s/g, ''); if (!/^\d{6}$/.test(c)) return null;
  for (const d of [0, -1, 1]) if (safeEqual(codeAt(secret, stepOf(now) + d), c)) return stepOf(now) + d;
  return null;
}
export const otpUri = (secret, email) => `otpauth://totp/${encodeURIComponent('Arvela Social')}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent('Arvela Social')}`;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789X'; // karışan harf ve rakamlar yok (0/O, 1/I/L)
export const newBackupCodes = (n = 8) => Array.from({ length: n }, () => { const s = Array.from(crypto.randomBytes(10), b => ABC[b & 31]).join(''); return s.slice(0, 5) + '-' + s.slice(5); });
export const backupHash = (code) => sha('kurtarma:' + String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
