import { registerMetaForm, migrateMetaForm, cozumle } from '../app/ext-meta-form.js';
import { migrateCrm } from '../app/ext-crm.js';
import fs from 'node:fs';
import assert from 'node:assert';

const sorular = [{ key: 'konu', label: 'Hangi konuda inceleme istersiniz?', type: 'CUSTOM', options: [{ key: 'e', value: 'E-ticaret' }] }, { key: 'adres', label: 'Site, mağaza ya da Instagram adresiniz', type: 'CUSTOM' }, { key: 'email', type: 'EMAIL' }, { key: 'full_name', type: 'FULL_NAME' }, { key: 'phone_number', type: 'PHONE' }];
const lead = (id, x = {}) => ({ id, created_time: '2027-01-01T15:00:00+0000', ad_name: 'F2-1', field_data: Object.entries({ konu: 'e', adres: 'ornek.test', email: 'Deneme@Ornek.test', full_name: 'Deneme Kişi', phone_number: '+905550000001', ...x }).map(([name, v]) => ({ name, values: [v] })) });
const v = cozumle(lead('1'), sorular);
assert.deepEqual([v.ad, v.telefon, v.eposta, v.site, v.konu], ['Deneme Kişi', '+905550000001', 'deneme@ornek.test', 'ornek.test', 'E-ticaret']);
assert.equal(cozumle(lead('1')).telefon, '+905550000001', 'soru listesi gelmese de iletişim bilgisi okunur');

// KVKK metni: başvuru bilgisi yapay zekâya gitmez
assert.ok(!/yz-motor|ext-ai|anthropic|openai/i.test(fs.readFileSync(new URL('../app/ext-meta-form.js', import.meta.url), 'utf8').replace(/^\/\/.*$/gm, '')));

// Gerçek PostgreSQL ile uçtan uca (yalnız TEST_DATABASE_URL verilirse; boş bir veritabanı ister)
if (process.env.TEST_DATABASE_URL) {
  const pg = (await import('pg')).default; const pool = new pg.Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const q = (s, p) => pool.query(s, p), all = async (s, p) => (await q(s, p)).rows, one = async (s, p) => (await all(s, p))[0];
  await q(`CREATE TABLE agencies (id SERIAL PRIMARY KEY); CREATE TABLE users (id SERIAL PRIMARY KEY, agency_id INT, name TEXT, email TEXT, role TEXT, active BOOLEAN DEFAULT true);
    CREATE TABLE clients (id SERIAL PRIMARY KEY, agency_id INT, name TEXT NOT NULL, sector TEXT, contact_name TEXT, phone TEXT, email TEXT, notes TEXT, status TEXT DEFAULT 'lead', is_demo BOOLEAN NOT NULL DEFAULT false, anonymized_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now());
    INSERT INTO agencies DEFAULT VALUES; INSERT INTO users (agency_id, name, email, role) VALUES (1,'Y','yonetici@ornek.test','admin')`);
  await migrateCrm({ q }); await migrateMetaForm({ q }); await migrateMetaForm({ q });
  const R = {}, posta = [], denetim = [], istek = []; let gelen = [lead('1')], hata = null, postaVar = true, gitti, sayfa;
  const cevap = (s, j) => ({ ok: s < 300, status: s, json: async () => j });
  const fetchImpl = async (u, o) => { const url = new URL(u), y = url.pathname.replace('/v26.0/', ''); istek.push([y, url.searchParams, o.headers.Authorization]); if (hata) return cevap(400, { error: hata });
    if (y === 'oauth/access_token') return cevap(200, { access_token: 'kisi-anahtari' }); if (y === '77') return cevap(200, { id: '77', access_token: 'sayfa-anahtari' });
    if (y === '77/leadgen_forms') return cevap(200, { data: [{ id: 'f1', name: 'İnceleme', questions: sorular }] }); return cevap(200, { data: gelen }); };
  const withTx = async (fn) => { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn((t, p) => c.query(t, p)); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); } };
  const M = registerMetaForm({ noTimer: true, fetchImpl, all, one, q, withTx, SETUP_TOKEN: 't', APP_URL: 'https://x', env: { META_APP_ID: 'u', META_APP_SECRET: 's', META_FORM_CONFIG_ID: 'c', META_FORM_PAGE: '77' }, route: (m, y, f) => { R[`${m} ${y}`] = f; }, need: (c, r) => { if (c.user.role !== r) throw Object.assign(new Error('yetki'), { status: 403 }); },
    layout: (c, b, g) => g, h: (x) => String(x ?? ''), badge: (x) => x, csrfField: () => '', redirect: (r, y) => { gitti = y; }, send: (r, s, g) => { sayfa = g; }, safeEqual: (a, b) => a === b, audit: async (c, a, x) => denetim.push([a, x]), sendMail: async (a, m) => postaVar && !!posta.push(m) });
  const ctx = (y = '/ayarlar/meta-form', role = 'admin') => ({ user: { id: 1, agency_id: 1, role }, session: { csrf: 'k' }, url: new URL('https://x' + y) });
  for (const y of Object.keys(R)) await assert.rejects(R[y](ctx(undefined, 'staff'), {}), (e) => e.status === 403, y);
  await R['GET /ayarlar/meta-form/baglan'](ctx(), {}); const st = new URL(gitti).searchParams.get('state'); assert.equal(new URL(gitti).searchParams.get('config_id'), 'c');
  await R['GET /ayarlar/meta-form/donus'](ctx(`/ayarlar/meta-form/donus?code=k&state=${st}x`), {}); assert.match(gitti, /hata=sure/); assert.equal(await one('SELECT 1 FROM meta_form'), undefined);
  await R['GET /ayarlar/meta-form/donus'](ctx(`/ayarlar/meta-form/donus?code=k&state=${st}`), {}); assert.equal(gitti, '/ayarlar/meta-form');
  const kayit = await one('SELECT * FROM meta_form'); assert.ok(!/anahtari/.test(JSON.stringify(kayit)), 'anahtar şifreli'); assert.ok(istek.filter((x) => x[0].includes('leads')).every((x) => x[2] === 'Bearer sayfa-anahtari'));
  // aday + not + e-posta; ikinci okumada tekrar yok
  let c = await all('SELECT * FROM clients'); assert.equal(c.length, 1); assert.deepEqual([c[0].name, c[0].stage, c[0].status, c[0].lead_source, c[0].interest], ['Deneme Kişi', 'yeni', 'lead', 'meta', 'E-ticaret']);
  assert.equal(posta.length, 1); assert.equal(posta[0].to, 'yonetici@ornek.test'); for (const s of ['+905550000001', 'deneme@ornek.test', 'ornek.test', 'E-ticaret', 'tel:+905550000001', 'https://x/satis/1']) assert.ok(posta[0].html.includes(s), s);
  assert.deepEqual(denetim.find((x) => x[0] === 'lead.create')[1], { id: 1, via: 'meta-form' });
  await M.tur(); assert.equal((await all('SELECT 1 FROM clients')).length, 1); assert.equal(posta.length, 1); assert.ok(istek.at(-1)[1].get('filtering').includes('time_created'));
  // aynı kişi (telefonu başka biçimde) yeniden başvurur: tek kayıt, kaybedilmiş aday açılır; e-posta gidemezse sonraki turda gider
  await q(`UPDATE clients SET stage='kaybedildi', phone='0555 000 00 01', email=NULL`); gelen = [lead('1'), lead('2')]; postaVar = false; await M.tur(); assert.equal(posta.length, 1);
  c = await all('SELECT * FROM clients'); assert.equal(c.length, 1); assert.equal(c[0].stage, 'yeni'); assert.equal((await all('SELECT 1 FROM client_notes')).length, 2);
  postaVar = true; await M.tur(); assert.equal(posta.length, 2); await M.tur(); assert.equal(posta.length, 2);
  // telefonsuz iki ayrı kişi birbirine karışmaz
  gelen = [lead('3', { phone_number: '', email: 'a@ornek.test', full_name: '<b>A</b>' }), lead('4', { phone_number: '', email: 'b@ornek.test' })]; await M.tur(); assert.equal((await all('SELECT 1 FROM clients')).length, 3); assert.ok(!posta.some((m) => m.html.includes('<b>A</b>')));
  // aynı turda iki başvuru: her e-posta kendi cevabını taşır; yeni telefon nota ve düğmeye girer, kayıttaki telefon değişmez
  const k = posta.length; gelen = [lead('6', { phone_number: '+905550000009', adres: 'ikinci.test' }), lead('5', { adres: 'birinci.test' })]; await M.tur(); assert.equal(posta.length, k + 2);
  const [p1, p2] = [posta.slice(k).find((m) => m.html.includes('birinci.test')), posta.slice(k).find((m) => m.html.includes('ikinci.test'))]; assert.ok(p1 && p2 && p1 !== p2);
  assert.ok(p2.html.includes('tel:+905550000009') && !p1.html.includes('5550000009')); c = await one('SELECT phone, email FROM clients WHERE id=1'); assert.deepEqual([c.phone, c.email], ['0555 000 00 01', 'deneme@ornek.test']);
  // geçici sorun susar, kopan izin bir kez haber verir, düzelince uyarı sıfırlanır
  const n = posta.length; hata = { code: 4, message: 'limit' }; await M.tur(); assert.equal(posta.length, n); hata = { code: 190, message: 'expired' }; await M.tur(); await M.tur(); assert.equal(posta.length, n + 1); assert.match(posta.at(-1).subject, /gelmiyor/);
  await R['GET /ayarlar/meta-form'](ctx(), {}); assert.ok(sayfa.includes('Yeniden bağla')); hata = null; await M.tur(); assert.equal((await one('SELECT hata FROM meta_form')).hata, null);
  await R['POST /ayarlar/meta-form/kaldir'](ctx(), {}); assert.equal(await one('SELECT 1 FROM meta_form'), undefined); assert.equal((await all('SELECT 1 FROM clients')).length, 3);
  await pool.end();
}
console.log('meta form: tamam');
