// Arvela Social görevler (0.15): tarih etiketleri, kapsam, sayfaya bağlama, erteleme, yetki, kaçışlama. Veritabanı gerektirmez.
import assert from 'node:assert/strict';
const C = await import('../app/social/tasks-core.mjs'); const V = await import('../app/social/tasks-view.mjs');
const now = new Date('2026-12-28T12:00:00+03:00'); const at = (s) => new Date(s + ':00+03:00'); const due = (s, status = 'yapilacak') => C.dueInfo({ due_at: at(s), status }, now);

assert.deepEqual(due('2026-12-28T11:30'), ['30 dk gecikti', 'red']); assert.deepEqual(due('2026-12-28T09:00'), ['3 sa gecikti', 'red']); assert.deepEqual(due('2026-12-25T09:00'), ['3 gün gecikti', 'red']);
assert.deepEqual(due('2026-12-28T18:00'), ['Bugün 18:00', 'gold']); assert.equal(due('2026-12-29T00:30')[0], 'Yarın 00:30', 'gün İstanbul saatine göre'); assert.equal(due('2026-12-31T10:00')[0], '3 gün kaldı');
assert.equal(due('2026-12-20T10:00', 'bitti')[1], '', 'biten görev gecikmiş sayılmaz'); assert.equal(C.dueInfo({ due_at: null, status: 'yapilacak' })[0], 'Tarih yok');

// Sekmeler: tek kişilik hesapta ekip sekmeleri yok, geçmiş yalnız sahipte
const keys = (o) => C.tabsFor(o).map(t => t[0]); assert.ok(!keys({ owner: true, team: false }).includes('bana')); assert.ok(keys({ owner: true, team: true }).includes('gecmis')); assert.ok(!keys({ owner: false, team: true }).includes('gecmis'));
for (const o of [true, false]) assert.match(C.scopeSql(o), /^t\.workspace_id=\$1/); assert.match(C.scopeSql(false), /created_by=\$2/); assert.doesNotMatch(C.scopeSql(true), /created_by/);

// Yetki: izleyen değiştiremez, sorumlu silemez
const t = { id: 5, created_by: 1, status: 'yapilacak', priority: 'acil', title: '<img src=x onerror=1>', ref_type: 'sayfa', ref_label: '<b>x</b>', people: [{ id: 2, name: '<i>Ece', role: 'sorumlu' }, { id: 3, name: 'Can', role: 'izleyen' }], checklist: [{ t: '<u>adım', d: 1 }] };
const u = (id, role = 'editor') => ({ id, role }); assert.ok(C.canEdit(t, u(2)) && C.canEdit(t, u(1)) && C.canEdit(t, u(9, 'owner'))); assert.ok(!C.canEdit(t, u(3))); assert.ok(C.canDelete(t, u(1)) && !C.canDelete(t, u(2)));

// Sayfaya bağlama ve geri dönüş: yalnız uygulama sayfaları
assert.deepEqual(C.refOf('/gonderi/12?yz=1'), { type: 'gonderi', id: 12, path: '/gonderi/12' }); assert.equal(C.refOf('/markalar/3').type, 'marka'); assert.deepEqual(C.refOf('/analitik'), { type: 'sayfa', id: null, path: '/analitik' });
for (const p of ['/', '/gorevler', '/gorev/5', '/hesabim', '/gonderi/yeni', '/ajans/is/4', '//kotu.example', 'https://kotu.example', '/cikis', '', null]) assert.equal(C.refOf(p), null, String(p));
assert.equal(C.pageBack('/takvim?ay=2026-12'), '/takvim?ay=2026-12'); for (const p of ['//kotu.example', '/\\kotu.example', '/cikis', '/medya/3', '/takvim\r\nX: 1', '/takvim#x', undefined]) assert.equal(C.pageBack(p), '/gorevler', String(p));

// Erteleme geçmiş tarihte şimdiden, gelecekte son tarihten başlar; güne taşımada saat korunur
assert.equal(+C.snoozed(at('2026-12-20T10:00'), 1, now), +now + 3600e3); assert.equal(+C.snoozed(at('2026-12-30T10:00'), 24, now), +at('2026-12-31T10:00')); assert.equal(+C.snoozed(null, 99999, now), +now + 720 * 3600e3);
assert.equal(+C.moveDay(at('2026-12-20T09:15'), '2027-01-02'), +at('2027-01-02T09:15')); assert.equal(+C.moveDay(null, '2027-01-02'), +at('2027-01-02T18:00')); assert.equal(C.moveDay(null, '2027-13-40'), null); assert.equal(C.moveDay(null, 'x'), null);

assert.deepEqual(C.parseSteps('a\r\n\n  b '), [{ t: 'a', d: 0 }, { t: 'b', d: 0 }]); assert.equal(C.parseSteps('x\n'.repeat(90)).length, 40);
assert.deepEqual(C.changes({ title: 'a', priority: 'normal', due_at: null }, { title: 'a', priority: 'acil', due_at: null }), [['Öncelik', 'Normal', 'Acil']]);

// Kullanıcı verisi kaçışlanır
const ctx = { user: { id: 1, role: 'owner', name: 'A' }, lim: { usable: true }, session: { csrf: 'j' }, brands: [], url: new URL('http://x/gorevler') };
const html = V.rows(ctx, [t], '/gorevler') + V.board(ctx, [t]) + V.detail(ctx, t, { users: [{ id: 2, name: '<i>Ece' }, { id: 1, name: 'A' }], comments: [{ author: '<s>', body: '<script>' }], files: [{ id: 1, name: '<q>.pdf', size: 9 }], history: [{ action: 'alan', author: '<s>', old_v: '<x>', at: now }], back: '/gorevler', panel: true }) + V.alertCard(ctx, { ...t, due_at: now }, 2);
for (const bad of ['<img src=x', '<b>x</b>', '<i>Ece', '<u>adım', '<script>', '<q>', '<s>', '<x>']) assert.ok(!html.includes(bad), bad);
assert.ok(!V.rows({ ...ctx, user: u(3) }, [t], '/').includes('<form'), 'izleyen satırda işlem görmez');
console.log('social_tasks tamam');
// görev paneli yenilenince kaydedilmemiş alanların hepsi (yorum, dosya, atananlar) korunur; yalnız belirli adlar değil
{ const { CLIENT_JS } = await import('../app/social/client.mjs'); assert.match(CLIENT_JS, /x\.form!==f&&x\.type!=='hidden'/); assert.match(CLIENT_JS, /i\.files=x\.files/); }
