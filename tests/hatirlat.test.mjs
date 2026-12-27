import assert from 'node:assert/strict';
import { METIN, registerHatirlat } from '../app/ext-hatirlat.js';

// metinler: portal hesabı yoksa portal adresi verilmez
assert.ok(METIN.onay({ title: 'Logo', portal: true }, 'https://os').includes('https://os/portal/onaylar')); assert.ok(!METIN.onay({ title: 'Logo', portal: false }, 'https://os').includes('https://os'));
assert.ok(METIN.gorev({ id: 4, title: 'Rapor', ad: 'Mert Kaya', gecti: true }, 'https://os').startsWith('Merhaba Mert, "Rapor" görevinin teslim tarihi geçti'));

class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
const rotalar = {}, yaz = []; let kayit = null; let son = null;
registerHatirlat({ route: (m, p, f) => { rotalar[p] = f; }, one: async (s, a) => { son = [s, a]; return kayit; }, q: async (s, a) => yaz.push(a), h: String, HttpError, int: Number, redirect: (res, to) => { res.to = to; }, STAFF: ['admin', 'staff'], fmtDate: String, APP_URL: 'https://os/',
  need: (ctx, ...r) => { if (!r.includes(ctx.user.role)) throw new HttpError(403); } });
const ctx = (role) => ({ user: { id: 1, agency_id: 2, role } }); const kod = (n) => (e) => e.status === n;

// yetki: müşteri ve freelancer hiçbirini, çalışan faturayı açamaz
for (const [yol, f] of Object.entries(rotalar)) for (const role of ['client', 'freelancer', ...(yol.includes('fatura') ? ['staff'] : [])]) await assert.rejects(f(ctx(role), {}, { id: '3', kisi: '4' }), kod(403));
// başka ajansın kaydı bulunamaz; sorgu ajansla süzülür ve kayıt yazılmaz
await assert.rejects(rotalar['/hatirlat/onay/:id'](ctx('staff'), {}, { id: '3' }), kod(404)); assert.deepEqual(son[1], [3, 2]); assert.equal(yaz.length, 0);
kayit = { id: 3, title: 'Logo', phone: 'yok' }; await assert.rejects(rotalar['/hatirlat/onay/:id'](ctx('staff'), {}, { id: '3' }), kod(400)); assert.equal(yaz.length, 0);
// geçerli: kim hatırlattı yazılır, WhatsApp hazır metinle açılır
kayit = { id: 3, title: 'Logo & kapak', phone: '0532 123 45 67', portal: true }; { const res = {}; await rotalar['/hatirlat/onay/:id'](ctx('staff'), res, { id: '3' }); assert.deepEqual(yaz, [[2, 'onay', 3, 1]]); assert.ok(res.to.startsWith('https://wa.me/905321234567?text=Merhaba%2C%20%22Logo%20%26%20kapak%22')); }
assert.ok(METIN.puan({ title: 'X', portal: true }, 'https://os').endsWith('https://os/portal')); assert.ok(!METIN.puan({ title: 'X', portal: false }, 'https://os').includes('/portal'), 'portalı olmayana giriş isteyen bağlantı gitmez');
console.log('ok hatirlat');
