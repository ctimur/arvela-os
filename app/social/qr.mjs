// Arvela Social — küçük QR kod üretici (bayt kipi, L düzeyi, sürüm 1-13). İki adımlı giriş anahtarı üçüncü bir servise gitmeden ekranda çizilir.
// Saf modül. Test: tests/social_iki_adim.test.mjs
const EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26], BL = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4];
const total = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r >> 3; };
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
const divisor = (deg) => { const r = Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = mul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0];

export function qrMatrix(text) {
  const data = [...Buffer.from(String(text), 'utf8')]; let v = 1; const cap = (k) => total(k) - EC[k] * BL[k];
  while (v <= 13 && 4 + (v < 10 ? 8 : 16) + data.length * 8 > cap(v) * 8) v++;
  if (v > 13) throw new Error('QR için metin çok uzun.');
  // Veri bitleri, dolgu ve hata düzeltme blokları
  const bits = []; const put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  put(4, 4); put(data.length, v < 10 ? 8 : 16); data.forEach(b => put(b, 8)); put(0, Math.min(4, cap(v) * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8);
  for (let p = 0xEC; bits.length < cap(v) * 8; p ^= 0xEC ^ 0x11) put(p, 8);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  const nb = BL[v], ec = EC[v], raw = total(v), short = nb - raw % nb, len = Math.floor(raw / nb) - ec, div = divisor(ec); const blocks = [];
  for (let i = 0, k = 0; i < nb; i++) { const d = words.slice(k, k + len + (i < short ? 0 : 1)); k += d.length; blocks.push([d, remainder(d, div)]); }
  const out = []; for (let i = 0; i <= len; i++) for (const [d] of blocks) if (i < d.length) out.push(d[i]); for (let i = 0; i < ec; i++) for (const [, e] of blocks) out.push(e[i]);
  // Sabit desenler
  const n = v * 4 + 17; const m = Array.from({ length: n }, () => Array(n).fill(false)), fix = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!d; fix[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const r = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, r !== 2 && r !== 4); }
  if (v > 1) { const c = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (c * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < c; p -= step) pos.splice(1, 0, p);
    pos.forEach((x, i) => pos.forEach((y, j) => { if ((i === 0 && j === 0) || (i === 0 && j === c - 1) || (i === c - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const format = (mask) => { const d = (1 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412; const g = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, g(i)); set(8, n - 8, 1); };
  format(0);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >>> i) & 1); set(c, a, (b >>> i) & 1); } }
  let i = 0; for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - k : k; if (!fix[y][x] && i < out.length * 8) { m[y][x] = !!((out[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
  // En az tekrarlı maske
  const apply = (k) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fix[y][x] && MASKS[k](x, y)) m[y][x] = !m[y][x]; };
  const cost = () => { let s = 0; const line = (g) => { let run = 1; for (let a = 1; a < n; a++) { if (g(a) === g(a - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; } };
    for (let a = 0; a < n; a++) { line(b => m[a][b]); line(b => m[b][a]); } for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) if (m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) s += 3; return s; };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { apply(k); format(k); const s = cost(); if (s < low) { low = s; best = k; } apply(k); }
  apply(best); format(best); return m;
}
export function qrSvg(text, label = 'QR kod') {
  const m = qrMatrix(text), n = m.length + 8; let d = ''; m.forEach((r, y) => r.forEach((c, x) => { if (c) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#141A22"/></svg>`;
}
