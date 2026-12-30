import assert from 'node:assert/strict';
import { depoOku, uyar, basligiSadelestir, prBaglantisi, registerGelisme } from '../app/ext-gelisme.js';

assert.deepEqual(depoOku('ctimur/arvela-os'), { depo: 'ctimur/arvela-os', kelimeler: [] });
assert.deepEqual(depoOku('https://github.com/a/b.git#Ofis-Takip, social'), { depo: 'a/b', kelimeler: ['ofis takip', 'social'] });
for (const x of ['', 'a', 'a/..', 'a/b/c', 'https://evil.test/a/b', 'a/b?x=1']) assert.equal(depoOku(x), null, x);
assert.ok(uyar('feat(ofis-takip): kayıtlı filtreler', ['ofis takip'])); assert.ok(uyar('Arvela Social 0.14', ['social'])); assert.ok(!uyar('feat(gorev): sosyal', ['social'])); assert.ok(uyar('x', []));
assert.equal(basligiSadelestir('feat(gorev): işler sırayla (0.5) (#12)\n\nuzun'), 'İşler sırayla (0.5)'); assert.equal(basligiSadelestir('Merge pull request #1 from x'), null);
assert.equal(prBaglantisi('a/b', 'x (#12)', 's'), 'https://github.com/a/b/pull/12'); assert.equal(prBaglantisi('a/b', 'x', 's'), 'https://github.com/a/b/commit/s');

class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
const rotalar = {}; const sql = []; let projeler = []; let istek = []; let durum = 200; let proje = null;
const commit = (sha, message) => ({ sha, commit: { message, committer: { date: '2026-12-29T10:00:00Z' } } });
const { esitle } = registerGelisme({ noTimer: true, token: 'gizli', getir: async (u) => { istek.push(u); return { ok: durum === 200, status: durum, json: async () => [commit('s1', 'feat(social): takvim (#3)'), commit('s2', 'fix: menü (#4)'), commit('s3', 'Merge branch x')] }; },
  route: (m, p, f) => { rotalar[`${m} ${p}`] = f; }, q: async (s, a) => { sql.push([s, a]); }, one: async (s, a) => { sql.push([s, a]); return /FROM projects/.test(s) ? proje : { id: 1 }; }, all: async () => projeler,
  need: (ctx, ...r) => { if (!r.includes(ctx.user.role)) throw new HttpError(403); }, h: String, csrfField: () => '', HttpError, int: Number, redirect: (r, t) => { r.to = t; }, STAFF: ['admin', 'staff'], audit: async () => {} });

// yalnız kelimesi geçen değişiklik yazılır, aynı depo bir kez okunur, yinelenen kayıt veritabanında engellenir
projeler = [{ id: 1, agency_id: 1, depo: 'a/b#social' }, { id: 2, agency_id: 1, depo: 'a/b' }]; await esitle();
const ekler = sql.filter(([s]) => /INSERT INTO project_updates/.test(s)); assert.equal(istek.length, 1); assert.ok(ekler.every(([s]) => /ON CONFLICT/.test(s)));
assert.deepEqual(ekler.map(([, a]) => [a[1], a[2]]), [[1, 'Takvim'], [2, 'Takvim'], [2, 'Menü']]);
// izin yoksa projede açık bir uyarı kalır, anahtar yazılmaz
durum = 404; sql.length = 0; await esitle(); assert.ok(sql.some(([s, a]) => /depo_hata=\$1/.test(s) && /okuma izni yok/.test(a[0]))); assert.ok(!JSON.stringify(sql).includes('gizli'));
// yetki: müşteri ve freelancer yazamaz, depo yalnız yöneticide; başka ajansın projesi 404
const E = rotalar['POST /projeler/:id/gelisme']; const kod = (n) => (e) => e.status === n; const ctx = (role, body = {}) => ({ user: { id: 1, role, agency_id: 1 }, body });
for (const r of ['client', 'freelancer']) await assert.rejects(E(ctx(r, { body: 'x' }), {}, { id: 1 }), kod(403));
await assert.rejects(rotalar['POST /projeler/:id/depo'](ctx('staff'), {}, { id: 1 }), kod(403)); await assert.rejects(E(ctx('staff', { body: 'x' }), {}, { id: 1 }), kod(404));
proje = { id: 1 }; await assert.rejects(E(ctx('staff', { body: ' ' }), {}, { id: 1 }), kod(400)); await assert.rejects(rotalar['POST /projeler/:id/depo'](ctx('admin', { depo: 'x' }), {}, { id: 1 }), kod(400));
sql.length = 0; await E(ctx('staff', { body: 'Yeni  sayfa', link: 'javascript:alert(1)', tarih: '2026-12-01' }), {}, { id: 1 }); const son = sql.find(([s]) => /INSERT/.test(s))[1]; assert.equal(son[3], 'Yeni sayfa'); assert.equal(son[4], null); assert.equal(son[6], '2026-12-01T12:00:00+03:00');
console.log('ok gelişmeler');
