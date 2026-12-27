import assert from 'node:assert';
import { etkinlik, zaman, registerTakvim } from '../app/ext-takvim.js';

// görev → etkinlik → görev
const kok = 'https://x';
assert.deepEqual(etkinlik({ id: 4, title: 'Logo', d: '2026-12-31', h: null }, kok), { summary: 'Logo', description: 'https://x/gorev/4', status: 'confirmed', transparency: 'transparent', start: { date: '2026-12-31', dateTime: null }, end: { date: '2027-01-01', dateTime: null } });
const gece = etkinlik({ id: 4, title: 'Logo', d: '2026-12-31', h: '23:45' }, kok); assert.equal(gece.end.dateTime, '2027-01-01T00:15:00+03:00'); assert.deepEqual(zaman(gece), { d: '2026-12-31', h: '23:45' });
assert.deepEqual(zaman({ start: { dateTime: '2026-12-31T22:00:00Z' } }), { d: '2027-01-01', h: '01:00' }, 'İstanbul günü'); assert.equal(zaman({}), null); assert.equal(zaman({ start: { date: 'x' } }), null);

// bellekte küçük bir veritabanı ve Google
class HttpError extends Error { constructor(k, x) { super(x); this.status = k; } }
const bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); const gun = (n) => new Date(Date.parse(bugun) + n * 864e5).toISOString().slice(0, 10);
let gorevler, bag, olaylar, google, degisen, izin, denetim, eski410, tid; const cagri = [];
const kur = (rol = 'staff') => { gorevler = [{ id: 1, title: 'Menü', d: gun(2), h: null }, { id: 2, title: 'Arama', d: gun(3), h: '10:00' }]; bag = null; olaylar = new Map(); google = new Map(); degisen = []; izin = true; denetim = []; eski410 = false; tid = 50; cagri.length = 0; kur.rol = rol; };
const sql = async (x, p) => {
  if (/^INSERT INTO takvim_bagla/.test(x)) { bag = { user_id: p[0], token_enc: p[1], takvim: p[2], sync_token: null, hata: null }; return []; }
  if (/^DELETE FROM takvim_bagla/.test(x)) { bag = null; olaylar.clear(); return []; }
  if (/^UPDATE takvim_bagla SET son/.test(x)) { bag.hata = null; return []; } if (/^UPDATE takvim_bagla SET hata/.test(x)) { bag.hata = p[1]; return []; } if (/^UPDATE takvim_bagla SET sync/.test(x)) { bag.sync_token = p[1]; return []; }
  if (/FROM takvim_bagla/.test(x)) return bag ? [{ ...bag, agency_id: 1, role: kur.rol, name: 'A' }] : [];
  if (/^SELECT task_id, iz, to_char/.test(x)) return [...olaylar.values()].filter(o => o.olay === p[1]);
  if (/^SELECT task_id, olay, iz/.test(x)) return [...olaylar.values()];
  if (/^SELECT t.id, t.title/.test(x)) return gorevler.map(g => ({ ...g }));
  if (/^INSERT INTO tasks/.test(x)) { const g = { id: ++tid, title: p[1], d: p[3], h: p[4] }; gorevler.push(g); return [{ id: g.id }]; }
  if (/^INSERT INTO takvim_olay/.test(x)) { olaylar.set(p[1], { task_id: p[1], olay: p[2], iz: p[3], d: p[4], h: p[5] }); return []; }
  if (/^UPDATE tasks SET due_date/.test(x)) { const g = gorevler.find(y => y.id === p[2] && y.d === p[4] && y.h === p[5]); if (!g) return []; g.d = p[0]; g.h = p[1]; return [{ id: g.id }]; }
  if (/^UPDATE takvim_olay SET iz=NULL/.test(x)) { olaylar.get(p[1]).iz = null; return []; } if (/^UPDATE takvim_olay SET d=/.test(x)) { Object.assign(olaylar.get(p[1]), { d: p[2], h: p[3], iz: p[4] }); return []; }
  if (/^DELETE FROM takvim_olay/.test(x)) { olaylar.delete(p[1]); return []; }
  throw new Error('beklenmeyen sorgu: ' + x);
};
const cevap = (kod, j) => ({ ok: kod < 300, status: kod, json: async () => j });
const IZIN = 'https://www.googleapis.com/auth/calendar.app.created';
const fetchImpl = async (u, o) => {
  const url = new URL(u); const m = o.method || 'GET'; cagri.push(`${m} ${url.pathname}`); const body = o.body && !(o.body instanceof URLSearchParams) ? JSON.parse(o.body) : null;
  if (url.pathname === '/token') return !izin ? cevap(400, { error: 'invalid_grant' }) : cevap(200, { access_token: 'at', refresh_token: 'gizli-rt', scope: izin === 'eksik' ? 'openid' : IZIN });
  if (url.pathname === '/revoke') return cevap(200, {}); if (url.pathname.endsWith('/calendars')) return cevap(200, { id: 'tk@g' }); if (m === 'DELETE' && !url.pathname.includes('/events')) return cevap(204);
  const eid = url.pathname.split('/events/')[1];
  if (m === 'GET') { if (eski410 && url.searchParams.has('syncToken')) return cevap(410, {}); const l = url.searchParams.has('syncToken') ? degisen.splice(0) : [...google.values()]; return cevap(200, { items: l, nextSyncToken: 's' + cagri.length }); }
  if (m === 'POST') { if (google.has(body.id)) return cevap(409, {}); google.set(body.id, body); return cevap(200, body); }
  if (m === 'PATCH') { if (!google.has(eid)) return cevap(404, {}); google.set(eid, { ...google.get(eid), ...body }); return cevap(200, {}); }
  google.delete(eid); return cevap(204);
};
const R = {}; let gitti, sayfa; const env = { GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'cs' };
const ortak = (x) => ({ route: (a, b, f) => { x[`${a} ${b}`] = f; }, all: sql, one: async (a, b) => (await sql(a, b))[0], q: async (a, b) => ({ rows: await sql(a, b) }), withTx: (f) => f(async (a, b) => ({ rows: await sql(a, b) })), need: (c, ...r) => { if (!r.includes(c.user.role)) throw new HttpError(403); },
  layout: (c, a, b) => b, h: (x) => String(x ?? ''), badge: (x) => x, csrfField: () => '', HttpError, redirect: (r, y) => { gitti = y; }, send: (r, k, b) => { sayfa = b; }, STAFF: ['admin', 'staff'], audit: async (c, a, det) => denetim.push([a, det]), safeEqual: (a, b) => a === b, SETUP_TOKEN: 't', APP_URL: 'https://x/', env, fetchImpl, noTimer: true });
const T = registerTakvim(ortak(R));
const ctx = (yol = '/takvim', id = 5, csrf = 'c') => ({ user: { id, role: kur.rol, agency_id: 1 }, session: { csrf }, url: new URL('https://x' + yol) });
const bagla = async () => { await R['GET /takvim/baglan'](ctx(), {}); const g = new URL(gitti); await R['GET /takvim/donus'](ctx(`/takvim/donus?code=k&state=${encodeURIComponent(g.searchParams.get('state'))}`), {}); await new Promise(r => setTimeout(r, 20)); return g; };

kur(); kur.rol = 'client'; for (const y of Object.keys(R)) await assert.rejects(R[y](ctx(), {}), (e) => e.status === 403, y);
// bağlama: yalnız dar izin; durum başka oturumda, başka kişide ve süresi geçince işlemez
kur(); let g = await bagla(); assert.equal(g.searchParams.get('scope'), IZIN); assert.equal(g.searchParams.get('redirect_uri'), 'https://x/takvim/donus'); assert.equal(gitti, '/takvim'); assert.ok(bag && !bag.token_enc.includes('gizli'), 'izin anahtarı şifreli');
assert.equal(google.size, 2);
const st = g.searchParams.get('state'); kur();
for (const [c, s] of [[ctx, st + 'x'], [() => ctx('/', 6), st], [() => ctx('/', 5, 'baska'), st], [ctx, st.replace(/^\d+/, String(Date.now() - 1))], [ctx, '']]) { const x = c(); x.url = new URL(`https://x/takvim/donus?code=k&state=${encodeURIComponent(s)}`); await R['GET /takvim/donus'](x, {}); assert.equal(gitti, '/takvim?hata=sure'); assert.equal(bag, null); }
izin = 'eksik'; await bagla(); assert.equal(gitti, '/takvim?hata=izin'); assert.equal(bag, null, 'takvim izni işaretlenmediyse bağlanmaz');

// değişiklik yoksa yazma yok; Google'da taşınan görev taşınır ve kişinin verdiği süre bozulmaz
kur(); await bagla(); const yazma = () => cagri.filter(x => /^(POST|PATCH|DELETE) .*\/events/.test(x)).length; let n = yazma(); await T.esitle(5); assert.equal(yazma(), n);
const e2 = [...google.values()].find(x => x.summary === 'Arama'); degisen = [{ id: e2.id, summary: 'Arama', start: { dateTime: `${gun(6)}T14:00:00+03:00` } }]; await T.esitle(5);
assert.deepEqual(gorevler[1], { id: 2, title: 'Arama', d: gun(6), h: '14:00' }); assert.equal(yazma(), n); assert.equal(denetim.at(-1)[0], 'task.snooze');
// iki yanda da değişirse Arvela OS geçerli
gorevler[1].d = gun(8); degisen = [{ id: e2.id, start: { date: gun(1) } }]; await T.esitle(5); assert.equal(gorevler[1].d, gun(8)); assert.ok(google.get(e2.id).start.dateTime.startsWith(gun(8)));
// Google'da silinen görevi silmez; biten görev Google'dan kalkar
degisen = [{ id: e2.id, status: 'cancelled' }]; await T.esitle(5); assert.equal(gorevler.length, 2); gorevler.splice(1, 1); await T.esitle(5); assert.ok(!google.has(e2.id));
// elle eklenen iş bir kez görev olur; tekrarlayan, geçmiş ve adsız olan alınmaz
const yeni = { id: 'g1', summary: ' Kahve  molası ', start: { date: gun(4) } }; google.set('g1', yeni);
degisen = [yeni, { id: 'g2', summary: 'Tekrar', recurrence: ['x'], start: { date: gun(4) } }, { id: 'g3', summary: 'Eski', start: { date: gun(-1) } }, { id: 'g4', start: { date: gun(4) } }]; await T.esitle(5);
assert.deepEqual(gorevler.at(-1), { id: 51, title: 'Kahve molası', d: gun(4), h: null }); eski410 = true; await T.esitle(5); assert.equal(gorevler.length, 2, 'baştan okuma ikinci kez açmaz'); eski410 = false;
// izin geri alınınca bir kez haber verilir
izin = false; await T.esitle(5); await T.esitle(5); assert.deepEqual(denetim.filter(x => x[0] === 'calendar.broken'), [['calendar.broken', { kisi: 5 }]]); await R['GET /takvim'](ctx(), {}); assert.ok(sayfa.includes('Yeniden bağla'));
izin = true; await R['POST /takvim/kaldir'](ctx(), {}); assert.equal(bag, null);
// freelancer tarihi değiştiremez, görev açamaz
kur('freelancer'); await bagla(); const e1 = [...google.values()][0]; degisen = [{ id: e1.id, start: { date: gun(9) } }, yeni]; await T.esitle(5); assert.equal(gorevler[0].d, gun(2)); assert.equal(gorevler.length, 2); assert.equal(google.get(e1.id).start.date, gun(2));
// anahtar yokken
kur('admin'); const R2 = {}; const T2 = registerTakvim({ ...ortak(R2), env: {} }); cagri.length = 0; await T2.tur(); await R2['GET /takvim'](ctx(), {}); assert.ok(sayfa.includes('calendar.app.created') && !cagri.length); await assert.rejects(R2['GET /takvim/baglan'](ctx(), {}), (e) => e.status === 503);
console.log('takvim: tamam');
