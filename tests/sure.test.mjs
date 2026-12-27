import assert from 'node:assert/strict';
import { karlilik, bitisDakika, registerSure, EN_UZUN } from '../app/ext-sure.js';

// sayaç: en az bir dakika, unutulursa 12 saatte kesilir
assert.equal(bitisDakika(0, 20e3), 1); assert.equal(bitisDakika(0, 90 * 60e3), 90); assert.equal(bitisDakika(0, 3 * 864e5), EN_UZUN);
// kârlılık: gelir − ekip süresi − onaylanan paket; müşterisiz işler ayrı satırda, geliri olmayanın marjı yok
{ const l = karlilik({ faturalar: [{ cid: 1, ad: 'A', tutar: 6000 }, { cid: 1, ad: 'A', tutar: 4000 }], sureler: [{ cid: 1, ad: 'A', dakika: 90, maliyet: 750.4 }, { cid: 2, ad: 'B', dakika: 60, maliyet: 0, eksik: true }, { cid: null, dakika: 30, maliyet: 250 }], paketler: [{ cid: 1, ad: 'A', pay_type: 'sabit', amount: 2000 }, { cid: 2, ad: 'B', pay_type: 'saatlik', hourly_rate: 300, hour_cap: 2, minutes: 600 }] });
  assert.deepEqual(l.map(x => [x.cid, x.kar, x.marj]), [[1, 7250, 73], [0, -250, null], [2, -600, null]]); assert.equal(l[2].eksik, true); }

class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
const R = {}, yaz = []; let acik = []; const gorev = { id: 7, client_id: 3, status: 'yapiliyor' };
const sure = registerSure({ route: (m, p, f) => { R[`${m} ${p}`] = f; }, q: async (s, a) => yaz.push([s, a]), one: async () => null, all: async () => acik, h: String, HttpError, int: Number, redirect: (r, to) => { r.to = to; }, STAFF: ['admin', 'staff'], audit: async () => {}, csrfField: () => '', fmtMoney: String, fmtDate: String, layout: () => '', send: () => {}, gorevBul: async () => gorev,
  need: (c, ...r) => { if (!r.includes(c.user.role)) throw new HttpError(403); } });
const ctx = (role, body = {}) => ({ user: { id: 5, agency_id: 1, role }, body, url: new URL('http://x/') }); const kod = (n) => (e) => e.status === n;
// yetki: süreyi freelancer ve müşteri, kârlılığı çalışan da göremez
for (const [yol, f] of Object.entries(R)) for (const rol of ['client', 'freelancer', ...(yol.includes('karlilik') ? ['staff'] : [])]) await assert.rejects(f(ctx(rol), {}, { id: '7', kayit: '1' }), kod(403), `${yol} ${rol}`);
assert.equal(await sure.kart(ctx('freelancer'), gorev), ''); assert.equal(await sure.rozet(ctx('client')), '');
// yeni sayaç, açık olanı süresiyle kapatır
acik = [{ id: 40, basla: Date.now() - 30 * 60e3 }]; await R['POST /gorev/:id/sayac'](ctx('staff'), {}, { id: '7' }); assert.deepEqual(yaz[0][1], [30, 40]); assert.ok(/INSERT/.test(yaz[1][0])); assert.deepEqual(yaz[1][1], [1, 7, 3, 5]);
yaz.length = 0; await R['POST /gorev/:id/sayac'](ctx('staff', { dur: '1' }), {}, { id: '7' }); assert.equal(yaz.length, 1); gorev.status = 'bitti'; acik = []; await assert.rejects(R['POST /gorev/:id/sayac'](ctx('staff'), {}, { id: '7' }), kod(400));
// elle süre: anlaşılmayan, aşırı ve ileri tarihli kayıt yazılmaz
yaz.length = 0; for (const b of [{ sure: 'çok', gun: '2026-12-01' }, { sure: '99', gun: '2026-12-01' }, { sure: '1:30', gun: '2099-01-01' }, { sure: '1:30', gun: 'dün' }]) await assert.rejects(R['POST /gorev/:id/sure'](ctx('staff', b), {}, { id: '7' }), kod(400)); assert.equal(yaz.length, 0);
await R['POST /gorev/:id/sure'](ctx('staff', { sure: '1:30', gun: '2026-12-01' }), {}, { id: '7' }); assert.deepEqual(yaz[0][1], [1, 7, 3, 5, '2026-12-01', 90]);
// görev bitince sayaç durur, başka olayda durmaz
yaz.length = 0; acik = [{ id: 41, basla: Date.now() - 60e3 }]; await sure.onAudit(ctx('staff'), 'task.status', { id: 7, status: 'yapiliyor' }); assert.equal(yaz.length, 0); await sure.onAudit(ctx('staff'), 'task.status', { id: 7, status: 'bitti' }); assert.equal(yaz[0][1][1], 41);
// durdurulmayan sayaç 12 saatle yazılır, kârlılığa girer
yaz.length = 0; acik = [{ id: 42, basla: Date.now() - 20 * 3600e3 }]; await sure.unutulan(); assert.deepEqual(yaz[0][1], [EN_UZUN, 42]);
console.log('ok sure');
