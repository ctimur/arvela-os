// Arvela OS v0.1 — temel: çoklu ajans, roller, müşteriler, hizmetler, projeler, görevler, onaylar.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import pg from 'pg';
import { t, als, lang, M1, M2, exact, translateHtml, pickLang, locale, LANGS } from './i18n.js';
import { registerCrm, migrateCrm, crmActions } from './ext-crm.js';
import { registerFreelance, migrateFreelance, packageActions } from './ext-freelance.js';
import { registerRetention, migrateRetention } from './ext-retention.js';
import { registerSettings, loadThemes, currentThemeCss, currentTheme, themeOpts } from './ext-settings.js';
import { splitRecord } from './ext-settings.js';
import { registerEposta } from './eposta.js';
import { registerUfuk, ufukChrome, ufukBand, ufukGiris, ufukPortal, ufukRenk } from './ext-ufuk.js';
import { registerPlaybooks, migratePlaybooks } from './ext-playbooks.js';
import { registerFlow, migrateFlow } from './ext-flow.js';
import { applyGuide, basliktanSonra, findPage } from './ext-guide.js';
import { REHBER_CSS, neyKapali } from './ext-rehber.js';
import { BOYUT, BOYUT_CSS, boyutOf } from './boyut.js';
import { registerIcons, ICON_LINKS } from './ext-icons.js';
import { registerAi, migrateAi } from './ext-ai.js';
import { createMotor, migrateMotor } from './yz-motor.js';
import { registerToplanti, migrateToplanti } from './ext-toplanti.js';
import { registerTakvim, migrateTakvim } from './ext-takvim.js';
import { registerMetaForm, migrateMetaForm } from './ext-meta-form.js';
import { registerOzet, migrateOzet, OZET_CSS } from './ext-ozet.js';
import { registerSuggest, migrateSuggest } from './ext-suggest.js';
import { registerOps, migrateOps } from './ext-ops.js';
import { registerNotify, migrateNotify } from './ext-notify.js';
import { registerDecisions, migrateDecisions, parseMultipart, decisionForm, parseRequest, BODY_MAX, VIA } from './ext-decisions.js';
import { registerGorev, migrateGorev } from './ext-gorev.js';
import { migrateGorevPlan } from './ext-gorev-plan.js';
import { GOREV_CSS } from './gorev-ui.js';
import { registerPuan, migratePuan, PUAN_CSS } from './ext-puan.js';
import { registerHatirlat, migrateHatirlat } from './ext-hatirlat.js';
import { registerSure, migrateSure, SURE_CSS, MALIYET_YAZ } from './ext-sure.js';
import { registerUygulama, migrateUygulama } from './ext-uygulama.js';
import { registerMarka, migrateMarka, MARKA_CSS } from './ext-marka.js';
import { registerGelisme, migrateGelisme, GELISME_CSS } from './ext-gelisme.js';
import { guvenliYol } from './gorev-kural.js';
import { THEMES } from './themes.js';
import { NAV_CSS, DARK_CSS, NAV_ICON, navGroups } from './ext-look.js';

const VERSION = '0.59.1';
let settingsApi = null;
let notify = null;
const PORT = Number(process.env.PORT || 3000);
const SETUP_TOKEN = process.env.SETUP_TOKEN || '';
const COOKIE_SECURE = process.env.COOKIE_SECURE !== '0';
const SESSION_DAYS = 14;

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8 });
const q = (text, params = []) => pool.query(text, params);
const one = async (text, params) => (await q(text, params)).rows[0] || null;
const all = async (text, params) => (await q(text, params)).rows;

// ---------- veritabanı ----------
const SCHEMA = `
CREATE TABLE IF NOT EXISTS agencies (id SERIAL PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS clients (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), name TEXT NOT NULL, sector TEXT, contact_name TEXT, phone TEXT, email TEXT, notes TEXT,
  status TEXT NOT NULL DEFAULT 'lead' CHECK (status IN ('lead','active','paused','churned')), created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), email TEXT NOT NULL, name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','staff','freelancer','client')), client_id INT REFERENCES clients(id), pass_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ DEFAULT now(), last_login TIMESTAMPTZ, UNIQUE (agency_id, email));
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL);
CREATE TABLE IF NOT EXISTS service_categories (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), code TEXT NOT NULL, name TEXT NOT NULL, summary TEXT, sort INT DEFAULT 0, UNIQUE (agency_id, code));
CREATE TABLE IF NOT EXISTS services (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), category_id INT NOT NULL REFERENCES service_categories(id), code TEXT NOT NULL,
  sub TEXT, name TEXT NOT NULL, billing TEXT, unit TEXT, price_try INT, price_eur INT, availability TEXT, active BOOLEAN DEFAULT true, UNIQUE (agency_id, code));
CREATE TABLE IF NOT EXISTS client_services (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), client_id INT NOT NULL REFERENCES clients(id), service_id INT NOT NULL REFERENCES services(id),
  status TEXT NOT NULL DEFAULT 'teklif' CHECK (status IN ('teklif','kurulum','aktif','durduruldu')), start_date DATE, notes TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS projects (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), client_id INT NOT NULL REFERENCES clients(id), name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planlandi' CHECK (status IN ('planlandi','surecte','onayda','tamamlandi')), due_date DATE, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS tasks (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), project_id INT NOT NULL REFERENCES projects(id), title TEXT NOT NULL,
  assignee_id INT REFERENCES users(id), status TEXT NOT NULL DEFAULT 'yapilacak' CHECK (status IN ('yapilacak','yapiliyor','incelemede','bitti')), due_date DATE, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS approvals (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), client_id INT NOT NULL REFERENCES clients(id), project_id INT REFERENCES projects(id),
  title TEXT NOT NULL, body TEXT, status TEXT NOT NULL DEFAULT 'bekliyor' CHECK (status IN ('bekliyor','onaylandi','reddedildi')), requested_by INT REFERENCES users(id),
  decided_by INT REFERENCES users(id), decided_at TIMESTAMPTZ, comment TEXT, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE IF NOT EXISTS audit (id BIGSERIAL PRIMARY KEY, agency_id INT NOT NULL, user_id INT, action TEXT NOT NULL, detail JSONB, created_at TIMESTAMPTZ DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_approvals_client ON approvals(client_id, status);
CREATE INDEX IF NOT EXISTS idx_audit_agency ON audit(agency_id, created_at DESC);
`;

async function migrate() {
  for (let i = 0; i < 30; i++) {
    try { await q('SELECT 1'); break; } catch { await new Promise(r => setTimeout(r, 2000)); }
  }
  await q(SCHEMA);
  let agency = await one('SELECT * FROM agencies WHERE slug=$1', ['arvela']);
  if (!agency) agency = await one('INSERT INTO agencies (name, slug) VALUES ($1,$2) RETURNING *', ['Arvela', 'arvela']);
  // 0.23: Atlas yeni varsayılan tema; "Klasik" seçili ajanslar bir kez Atlas'a geçer (sonra seçim yine Yöneticinin)
  await q(`UPDATE settings s SET value='atlas' WHERE s.key='theme.id' AND s.value='klasik' AND NOT EXISTS (SELECT 1 FROM settings m WHERE m.agency_id=s.agency_id AND m.key='theme.atlas_v1')`).catch(() => {});
  await q(`INSERT INTO settings (agency_id, key, value) SELECT id, 'theme.atlas_v1', '1' FROM agencies ON CONFLICT (agency_id, key) DO NOTHING`).catch(() => {});
  const count = await one('SELECT count(*)::int AS n FROM services WHERE agency_id=$1', [agency.id]);
  if (count.n === 0 && fs.existsSync(new URL('./seed-catalog.json', import.meta.url))) {
    const cat = JSON.parse(fs.readFileSync(new URL('./seed-catalog.json', import.meta.url), 'utf8'));
    const ids = {};
    for (const [i, c] of cat.categories.entries()) {
      const r = await one('INSERT INTO service_categories (agency_id, code, name, summary, sort) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (agency_id, code) DO UPDATE SET name=EXCLUDED.name RETURNING id',
        [agency.id, c.code, c.name, c.summary, i]);
      ids[c.code] = r.id;
    }
    for (const m of cat.modules) {
      if (!ids[m.category]) continue;
      await q('INSERT INTO services (agency_id, category_id, code, sub, name, billing, unit, price_try, price_eur, availability) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT DO NOTHING',
        [agency.id, ids[m.category], m.code, m.sub, m.name, m.billing, m.unit, m.try, m.eur, m.status]);
    }
    console.log(`katalog yüklendi: ${cat.modules.length} modül`);
  }
}

// ---------- güvenlik yardımcıları ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function checkPassword(pw, stored) {
  const [alg, salt, hash] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const token = (n = 32) => crypto.randomBytes(n).toString('base64url');
function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
const loginHits = new Map();
// Giriş sınırı: yalnız BAŞARISIZ denemeler sayılır; hem IP hem e-posta için ayrı sayaç (paylaşılan ofis IP'si kilitlenmez,
// tek hesaba dağıtık deneme de durur). 15 dakikada IP başına 20, e-posta başına 8 başarısız deneme.
const failCount = (key) => { const now = Date.now(); const l = (loginHits.get(key) || []).filter(t => now - t < 15 * 60 * 1000); loginHits.set(key, l); return l.length; };
const failHit = (key) => { failCount(key); loginHits.get(key).push(Date.now()); };
function rateLimited(ip, email = '') { return failCount('ip:' + ip) >= 20 || (email && failCount('em:' + email.toLowerCase()) >= 8); }
// İstemci IP'si: Traefik X-Forwarded-For'un SONUNA gerçek adresi ekler; baştaki değerler istemcinin uydurabileceği şeylerdir.
const clientIp = (req) => { const x = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean); return x.at(-1) || req.socket.remoteAddress; };
function validPassword(pw) { return typeof pw === 'string' && pw.length >= 10; }

// ---------- HTML ----------
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// İngilizcede kullanıcı verisi işaretlenir (çeviriye girmez); sabit etiketler tam eşleşmeyle çevrilir.
const h = (v) => lang() === 'en' ? M1 + escHtml(exact(v ?? '')) + M2 : escHtml(v);
const fmtDate = (d) => d ? new Date(d).toLocaleDateString(locale()) : '—';
const fmtMoney = (n) => n == null ? '—' : new Intl.NumberFormat(locale()).format(n);
const ROLE = { admin: 'Yönetici', staff: 'Ekip üyesi', freelancer: 'Freelancer', client: 'Müşteri' };
const CLIENT_ST = { lead: 'Aday', active: 'Aktif', paused: 'Duraklatıldı', churned: 'Ayrıldı' };
const CS_ST = { teklif: 'Teklifte', kurulum: 'Kurulumda', aktif: 'Aktif', durduruldu: 'Durduruldu' };
const PR_ST = { planlandi: 'Planlandı', surecte: 'Süreçte', onayda: 'Onayda', tamamlandi: 'Tamamlandı' };
const TK_ST = { yapilacak: 'Yapılacak', yapiliyor: 'Yapılıyor', incelemede: 'İncelemede', bitti: 'Bitti' };
const AP_ST = { bekliyor: 'Karar bekliyor', onaylandi: 'Onaylandı', reddedildi: 'Düzeltme istendi' };
const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === sel ? ' selected' : ''}>${h(v)}</option>`).join('');
const badge = (txt, tone = '') => `<span class="badge ${tone}">${h(txt)}</span>`;

const CSS = `
:root{--night:#0B0D12;--ink:#141A22;--graphite:#2A2F38;--gold:#B08433;--champ:#E2BE7A;--champ-l:#F3E6CC;--stone:#5E5849;--paper:#F7F4EE;--sand:#F2EEE5;--line:#E6E0D3;--line2:#ECE6DA;--surf:#fff;--soft:#FBF9F5;--gold-soft:#FBF6EA;--chip:#EEE9DF;--ok-bg:#E3EFE4;--warn-bg:#F7E9CF;--bad-bg:#F6E1DE;--track:#E3DCCD;--dot:#C9C1B0;--acc-t:#7A5A1E;--ink2:#4A4538;--stone2:#6B6558;--bad-t:#7A2418;--ok-t:#24502B;--warn-t:#6B4A0F;--line3:#DDD6C7;--gold-line:#E9D9B4;--bad-line:#E2B1A9;--btn:#141A22;--btn-t:#fff;--btn-h:#2A2F38;--ok:#5E9E6A;--bad:#D9663A}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:Inter,system-ui,sans-serif;background:var(--paper);color:var(--ink);font-size:15px;line-height:1.5}
a{color:var(--acc-t)}a:hover{color:var(--ink)}h1,h2,h3{font-family:Poppins,Inter,sans-serif;font-weight:500;margin:0;letter-spacing:-.2px}
h1{font-size:34px;line-height:1.15}h2{font-size:21px}h3{font-size:17px}
:focus-visible{outline:3px solid var(--champ);outline-offset:2px}
.side{position:fixed;inset:0 auto 0 0;width:248px;background:var(--night);color:#fff;display:flex;flex-direction:column;padding:20px 16px 14px;gap:14px;z-index:20}
.brand{font-family:Poppins,sans-serif;font-size:21px;font-weight:500;color:#fff;text-decoration:none;letter-spacing:.4px;padding:0 10px}.brand span{color:var(--champ);font-size:11px;letter-spacing:3px;margin-left:8px}
.side nav{display:flex;flex-direction:column;gap:1px;overflow-y:auto;flex:1;min-height:0;margin-right:-8px;padding-right:8px}
.side nav a{display:flex;align-items:center;gap:10px;padding:7px 14px;border-radius:10px;color:#C9CED6;text-decoration:none;font-size:15px}
.side nav a:hover{background:#1A1F27;color:#fff}.side nav a.on{background:var(--graphite);color:#fff;box-shadow:inset 3px 0 0 var(--champ)}
.side .who{margin-top:auto;border-top:1px solid #1F242C;padding:10px 6px 0;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12px;color:#A3ABB8}.side .who>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.who strong{color:#fff;font-weight:600;font-size:14px}
.btn-out{font:inherit;font-size:13px;background:transparent;color:#C9CED6;border:1px solid var(--graphite);border-radius:10px;padding:8px 12px;cursor:pointer;min-height:36px;align-self:flex-start}
.shell{margin-left:248px;min-height:100vh}
.shell.bare{margin-left:0}
main{display:block}.page-main{max-width:1240px;margin:0 auto;padding:28px 40px 72px;display:flex;flex-direction:column;gap:24px;min-width:0}
.grid{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.card{background:var(--surf);border:1px solid var(--line);border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:12px}
a.card:hover{border-color:var(--champ)}
.stat{font-family:Poppins,sans-serif;font-size:34px;font-weight:500;line-height:1.1}.muted{color:var(--stone);font-size:13px}
.eyebrow{margin:0;font-size:12px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;color:var(--acc-t)}
table{width:100%;border-collapse:collapse;background:var(--surf);border:1px solid var(--line);border-radius:16px;overflow:hidden}
th,td{text-align:left;padding:12px 14px;border-bottom:1px solid var(--line2);vertical-align:top}tr:last-child td{border-bottom:0}
th{font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--stone);background:var(--soft);font-weight:600}
.tbl{overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:16px}
.card .tbl table,.card>table{border:0;border-radius:0}
form.inline{display:inline}form.stack{display:flex;flex-direction:column;gap:12px}
.row{display:flex;flex-wrap:wrap;gap:10px;align-items:end}
label{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:600}
input,select,textarea{font:inherit;padding:10px 12px;border:1px solid var(--line3);border-radius:12px;background:var(--surf);min-height:44px;color:var(--ink)}
input:focus,select:focus,textarea:focus{border-color:var(--gold);outline:0;box-shadow:0 0 0 3px rgba(226,190,122,.35)}
button,.btn{font:inherit;font-weight:600;border:0;border-radius:14px;padding:11px 18px;background:var(--btn);color:var(--btn-t);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px}
button:hover,.btn:hover{background:var(--btn-h);color:var(--btn-t)}button:disabled{opacity:.45;cursor:not-allowed}
button.gold,.btn.gold{background:var(--champ);color:var(--night)}button.gold:hover,.btn.gold:hover{background:#D8B06A;color:var(--night)}
button.ghost,.btn.ghost,.btn.sec{background:var(--surf);color:var(--ink);border:1px solid var(--line3)}button.ghost:hover,.btn.sec:hover{background:var(--sand);color:var(--ink)}
.btn.pri{background:var(--btn);color:var(--btn-t)}
.badge{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.4px;padding:4px 10px;border-radius:999px;background:var(--chip);color:var(--ink2);text-transform:uppercase}
.badge.ok{background:var(--ok-bg);color:var(--ok-t)}.badge.warn{background:var(--warn-bg);color:var(--warn-t)}.badge.bad{background:var(--bad-bg);color:var(--bad-t)}
.flash{background:var(--champ-l);border:1px solid var(--champ);padding:12px 16px;border-radius:14px}
.err{background:var(--bad-bg);border:1px solid var(--bad-line);padding:12px 16px;border-radius:14px;color:var(--bad-t)}
.auth{min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--night);padding:24px}
.auth .card{width:100%;max-width:420px;border-radius:24px;padding:32px}@media (max-width:480px){.auth{padding:10px}.auth .card{padding:22px 16px;border-radius:18px}.auth .card .card{padding:16px}}
details summary{cursor:pointer;font-weight:600}
.dot{width:10px;height:10px;border-radius:50%;background:var(--dot);flex:none}.dot.bad{background:var(--bad)}.dot.warn{background:var(--gold)}.dot.ok{background:var(--ok)}
.grow{flex:1;min-width:0;display:flex;flex-direction:column}
.today{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:28px;align-items:start}
.today-main{display:flex;flex-direction:column;gap:20px;min-width:0}
.today-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.today-head h1{font-size:40px;letter-spacing:-.5px}.lead{font-size:16px;margin:6px 0 0}
.today-count{display:flex;flex-direction:column;align-items:flex-end}
.act{background:var(--surf);border-radius:24px;padding:24px;display:flex;flex-direction:column;gap:12px;box-shadow:0 1px 0 var(--line),0 10px 30px rgba(20,26,34,.06)}
.act.hero{background:var(--night);color:#fff;box-shadow:none}.act.hero h2{color:#fff}.act.hero p{color:#C9CDD4}.act.hero .muted{color:#A3ABB8}.act.hero .btn.pri{background:var(--champ);color:var(--night)}.act.hero .btn.sec{background:transparent;color:#fff;border:1px solid #3A404B}.act.hero .btn.sec:hover{background:#1A1F27;color:#fff}
.seg{display:inline-flex;gap:0;margin-left:auto}.seg .btn{border-radius:0;min-height:40px}.seg .btn:first-child{border-radius:12px 0 0 12px}.seg .btn:last-child{border-radius:0 12px 12px 0}
.brief{background:var(--gold-soft);border:1px solid var(--gold-line);border-radius:18px;padding:14px 18px;margin:0;line-height:1.6}.brief b{color:var(--acc-t)}
.cmdk{border:0;border-radius:18px;padding:0;width:min(560px,calc(100vw - 24px));max-height:70vh;box-shadow:0 30px 80px rgba(11,13,18,.35)}.cmdk::backdrop{background:rgba(11,13,18,.45)}.cmdk form{padding:12px;border-bottom:1px solid var(--line)}.cmdk input{width:100%;min-height:48px;font-size:16px;border:0;outline:0;padding:0 8px}.cmdk nav{padding:8px;overflow:auto;max-height:50vh;display:flex;flex-direction:column}.cmdk nav a{display:flex;align-items:center;min-height:44px;padding:0 12px;border-radius:10px;color:var(--ink);text-decoration:none}.cmdk nav a:hover,.cmdk nav a.on{background:var(--sand)}.cmdk nav a span{margin-left:auto;color:var(--stone);font-size:12px}.cmdk .hint{padding:8px 14px 12px;font-size:12px;color:var(--stone);margin:0}
input[type=radio],input[type=checkbox]{accent-color:var(--gold)}
.rec{display:grid;grid-template-columns:340px minmax(0,1fr);gap:24px;align-items:start}.rec-side{display:flex;flex-direction:column;gap:16px;position:sticky;top:20px}.rec-main{display:flex;flex-direction:column;gap:20px;min-width:0}
.rec-side .page-head{flex-direction:column;align-items:flex-start}.rec-side h1{font-size:26px}.rec-side .act-btns{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%}.rec-side .act-btns .btn{padding:10px 8px}
.kv.rec-kv{grid-template-columns:120px minmax(0,1fr);gap:0}.rec-kv dt,.rec-kv dd{padding:9px 0;border-top:1px solid var(--line2);overflow-wrap:anywhere}
.summary{background:var(--gold-soft);border:1px solid var(--gold-line);border-radius:14px;padding:16px 18px;display:flex;flex-direction:column;gap:6px}.summary h2{font-size:15px;font-family:Inter,sans-serif;font-weight:600;color:var(--acc-t)}.summary p{margin:0;line-height:1.6}
@media (max-width:1000px){.rec{grid-template-columns:1fr}.rec-side{display:contents}.rec-side>.page-head{order:1}.rec-main{order:2}.rec-side>.rec-kv{order:3}.rec-side>details{order:4}}
.pb .lead{font-size:17px;max-width:900px;margin:0}.pb{display:flex;flex-direction:column;gap:20px}.pb ul{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px}.pb h3{margin-top:8px}.pb-stats .stat{font-size:28px}
.pb-edit textarea{font-size:14px}.pb-stages{border:1px solid var(--line);border-radius:14px;padding:10px;margin:0}.pb-stages input,.pb-stages select{min-height:38px;padding:6px 8px;font-size:13px;min-width:90px}.pb-stages td{padding:6px}.pb-stages td:first-child input{min-width:200px}
.preview-bar{position:sticky;top:0;z-index:50;background:var(--night);color:#fff;padding:10px 16px;font-size:13px;text-align:center}.preview-bar a{color:var(--champ);margin-left:10px}
.theme-card.is-sel{border-color:var(--gold)}.swatch{display:flex;height:56px;border-radius:12px;overflow:hidden;border:1px solid var(--line)}.swatch span{flex:1}
.theme-grp-nav{display:flex;flex-wrap:wrap;gap:8px}.theme-grp-nav .chip{text-decoration:none;color:var(--ink);border:1px solid var(--line);padding:6px 12px;font-size:13px;font-weight:600;min-height:36px;display:inline-flex;align-items:center}
.theme-grp{border:1px solid var(--line);border-radius:var(--r-card,14px);padding:0;scroll-margin-top:72px}.theme-grp>summary{cursor:pointer;padding:14px 16px;display:flex;flex-direction:column;gap:2px;min-height:44px}.theme-grp>summary .muted{font-size:13px}.theme-grp[open]>summary{border-bottom:1px solid var(--line)}.theme-grp>.theme-opts{padding:16px}
.theme-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}.theme-opts fieldset{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:0;display:flex;flex-direction:column;gap:4px}.theme-opts legend{font-weight:600;font-size:13px;padding:0 4px}
label.opt{flex-direction:row;align-items:center;gap:10px;font-weight:500;min-height:40px}label.opt input{min-height:0;width:18px;height:18px}.sw{width:18px;height:18px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.1)}
.kbd{font-size:11px;border:1px solid #3A404B;border-radius:5px;padding:1px 6px;color:#A3ABB8}.act.hero h2{font-size:28px;line-height:1.2}.act p{margin:0;color:var(--ink2);font-size:16px;line-height:1.55;max-width:720px}
.act-meta{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.act-btns{display:flex;gap:10px;flex-wrap:wrap;margin-top:4px}.act-btns .btn{min-height:48px}
.act-pair{display:grid;grid-template-columns:1fr 1fr;gap:20px}.act.mid h3{font-size:20px}
.later{display:flex;flex-direction:column;gap:10px}
.later-row,.pulse-row{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--ink)}
.later-row{background:var(--surf);border-radius:18px;padding:14px 16px;border:1px solid transparent}.later-row:hover{border-color:var(--champ);color:var(--ink)}
.later-row strong{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chev{font-size:22px;color:var(--stone2);line-height:1}
.pulse{position:sticky;top:24px;border:0;border-radius:24px;gap:0}.pulse h2{margin-bottom:8px}
.pulse-row{padding:12px 0;border-top:1px solid var(--line2);font-size:14px}.pulse-row:first-of-type{border-top:0}.pulse-row:hover .grow{color:var(--acc-t)}
.pulse-all{margin-top:12px;font-size:14px}
.lang{display:inline-flex;border:1px solid var(--line3);border-radius:10px;overflow:hidden}.lang button{min-height:34px;padding:4px 10px;font-size:12px;border-radius:0;background:transparent;color:var(--stone);font-weight:600}.lang button.on{background:var(--btn);color:var(--btn-t)}.lang button:hover{background:var(--sand);color:var(--ink)}
.lang.dark{border-color:var(--graphite)}.lang.dark button{color:#A3ABB8}.lang.dark button.on{background:var(--champ);color:var(--night)}.lang.dark button:hover{background:#1A1F27;color:#fff}
.who-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.chk{flex-direction:row;align-items:center;gap:8px;font-weight:500}.chk input{min-height:auto;width:18px;height:18px}
.evgrp{border:1px solid var(--line2);border-radius:12px;padding:8px 12px;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 16px}.evgrp legend{font-weight:600;font-size:13px;padding:0 6px}.evgrp code{color:var(--stone);font-size:11px}
.files{margin:8px 0 0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:2px;max-height:260px;overflow:auto}
.steps{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:10px}.steps li{line-height:1.6}
.keybox{display:inline-block;margin:6px 0;padding:8px 10px;background:var(--surf);border:1px solid var(--champ);border-radius:10px;word-break:break-all;font-size:13px}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px 16px;flex-wrap:wrap}
.chips{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:8px;font-size:14px}
.crumb{font-size:14px;color:var(--stone);display:flex;flex-wrap:wrap;gap:6px}.crumb a{text-decoration:none}
.jump{display:flex;gap:6px;flex-wrap:wrap}.jump a{padding:8px 14px;border-radius:999px;background:var(--surf);border:1px solid var(--line);text-decoration:none;color:var(--ink);font-size:14px}.jump a:hover{border-color:var(--champ)}
button.textbtn{background:none;border:0;padding:0;min-height:0;color:var(--stone);font-size:13px;text-decoration:underline;cursor:pointer}.kv{display:grid;grid-template-columns:max-content 1fr;gap:6px 16px;margin:0 0 12px}.kv dt{color:var(--stone);font-size:13px}.kv dd{margin:0}div.stack{display:flex;flex-direction:column;gap:20px}
.desc{margin:0;white-space:pre-wrap;color:var(--ink2);max-width:860px}
.filters{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.filters input[type=search]{flex:1 1 260px}
.prog{height:6px;border-radius:999px;background:var(--track);overflow:hidden;min-width:80px}.prog span{display:block;height:100%;background:var(--gold);border-radius:999px}.prog.big{height:8px}
.late{color:var(--bad-t);font-weight:600}
.kanban{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;align-items:start}
.kcol{background:var(--sand);border-radius:18px;padding:12px;display:flex;flex-direction:column;gap:10px;min-height:120px}.kcol h3{font-size:14px;font-family:Inter,sans-serif;font-weight:600;padding:4px 4px 0}
.kcard{background:var(--surf);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px;border:1px solid transparent}.kcard:hover{border-color:var(--champ)}.kcard.is-late{border-left:3px solid var(--bad)}
.kt{color:var(--ink);text-decoration:none;font-weight:600;line-height:1.35}.kmeta{display:flex;flex-wrap:wrap;gap:4px 10px;font-size:12px;color:var(--stone)}.kempty{padding:4px}
.inline-status{display:flex;gap:6px;align-items:center}.inline-status select{min-height:36px;padding:6px 10px;font-size:13px;border-radius:10px}.inline-status button{min-height:36px;padding:6px 12px;font-size:13px}
.auto-hide{display:none}
.two{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}.two.wide-first{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)}
.line{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line2);text-decoration:none;color:var(--ink)}.line:first-of-type{border-top:0}.line:hover strong{color:var(--acc-t)}
.note{border-top:1px solid var(--line2);padding-top:10px}.note:first-of-type{border-top:0;padding-top:0}.note-h{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:14px}.note p{margin:4px 0 0;white-space:pre-wrap}
.svc{border-top:1px solid var(--line2);padding-top:12px}.svc:first-of-type{border-top:0;padding-top:0}.svc-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.svc details{margin-top:6px}.svc details summary{font-size:13px;color:var(--acc-t)}.svc details form{margin-top:10px}
details.danger summary{color:var(--bad-t);font-size:14px}details.danger form{margin-top:10px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
button.danger{background:var(--surf);color:var(--bad-t);border:1px solid var(--bad-line)}button.danger:hover{background:var(--bad-bg);color:var(--bad-t)}
label.wide{flex:2 1 260px}
.side-search{display:flex;padding:0 4px}.side-search input{width:100%;background:#1A1F27;border:1px solid #262B34;color:#fff;min-height:40px;border-radius:10px;font-size:14px}.side-search input::placeholder{color:#7C8492}
.icon-btn{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:12px;border:1px solid var(--line3);background:var(--surf);color:var(--ink)}.icon-btn svg{width:20px;height:20px}
tr.is-late td:first-child{box-shadow:inset 3px 0 0 var(--bad)}
details.add>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:40px;font-weight:600;color:var(--ink)}details.add>summary::-webkit-details-marker{display:none}
details.add>summary::before{content:"+";display:inline-grid;place-items:center;width:24px;height:24px;border-radius:8px;background:var(--sand);font-weight:600;flex:none}details.add[open]>summary::before{content:"−"}
details.card.add{padding-top:12px;padding-bottom:12px}details.card.add[open]{padding-bottom:20px}details.add[open]>summary{margin-bottom:10px}
.seg{display:inline-flex;flex-wrap:wrap;gap:4px;background:var(--sand);padding:4px;border-radius:12px;margin:0}.seg button{min-height:36px;padding:0 14px;border:0;border-radius:9px;background:transparent;color:var(--ink2);font-weight:500;font-size:14px}
.seg button.on{background:var(--surf);color:var(--ink);box-shadow:0 1px 3px rgba(20,26,34,.12);font-weight:600}
.stack-col{display:flex;flex-direction:column;gap:16px;min-width:0}.note.sys{background:var(--soft);border-radius:10px;padding:10px 12px}.note.sys .note-h strong{color:var(--acc-t)}details.more>summary{font-size:13px;color:var(--acc-t)}
dl.kv dt{color:var(--stone2);font-size:13px}dl.kv dd{margin:0}
.info-btn{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surf);color:var(--ink);font-size:14px;font-weight:600;cursor:pointer}
.info-btn span{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--sand);font:600 12px/1 Georgia,serif;font-style:italic}
.info-on .info-btn{background:var(--btn);color:var(--btn-t);border-color:var(--btn)}.info-on .info-btn span{background:var(--gold);color:var(--ink)}
.g-hint{display:none}.info-on .g-hint{display:block}.more-info{display:none}.info-on .more-info{display:revert}
.nav-group{margin:10px 14px 2px;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#6E7682}.side nav .nav-group:first-child{margin-top:0}
.g-hint{margin:2px 0 8px;color:var(--stone2);font-size:13px;line-height:1.5}
.flowbar{background:var(--surf);border:1px solid var(--champ);border-radius:18px;padding:18px 20px;display:flex;flex-direction:column;gap:8px}.flowbar h2{margin:0;font-size:20px}.flowbar p{margin:0}.flowbar.small{padding:14px 18px}
.flowbar .row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}.flowbar form{margin:0}
.decision{background:var(--soft);display:flex;flex-direction:column;gap:8px}.decision h3{margin:0}.choices{border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:8px}.choices legend{font-weight:600;margin-bottom:6px}
.choices .opt{display:flex;gap:10px;align-items:center;background:var(--surf);border:1px solid var(--line);border-radius:10px;padding:10px 12px;min-height:44px;cursor:pointer}
.budget{background:var(--surf);border:1px solid var(--champ);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column}.budget strong{font-size:20px}.files{margin:4px 0 0;padding-left:18px}[hidden]{display:none!important}
.sug-list{display:flex;flex-direction:column;gap:8px}.sug{display:flex;flex-direction:row;gap:12px;align-items:flex-start;background:var(--surf);border:1px solid var(--line);border-radius:12px;padding:10px 12px;cursor:pointer}
.sug input[type=checkbox]{width:20px;height:20px;margin-top:4px;flex:none}.sug .grow{display:flex;flex-direction:column;gap:6px;min-width:0;font-weight:400}.sug .badge{align-self:flex-start}.sug input[name^=b_]{font-weight:600}
.check-row{display:flex;gap:10px;align-items:center;margin:0 0 6px}.chkbox{width:28px;height:28px;min-height:28px;padding:0;border-radius:8px;border:1px solid var(--line);background:var(--surf);font-weight:700}.chkbox.on{background:var(--gold);border-color:var(--gold)}.check-row .done{text-decoration:line-through;color:var(--stone2)}
.ai-out{white-space:pre-wrap;font-family:inherit;font-size:14px;line-height:1.55;background:var(--soft);border-radius:10px;padding:12px 14px;margin:0;max-height:70vh;overflow:auto}
.flow-warn{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--warn-bg);border-radius:10px;padding:8px 12px;font-size:14px}
.stages{margin:8px 0 0;padding-left:22px;display:flex;flex-direction:column;gap:6px}.stages li{display:list-item}.stages .dot{display:inline-block;margin-right:6px;vertical-align:middle}
@media (max-width:1100px){.kanban{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:900px){.two,.two.wide-first{grid-template-columns:1fr}}
@media (max-width:700px){
.two>*,.row>label,.stack>*{min-width:0}label.wide{flex-basis:100%}select,input[type=file]{max-width:100%}
.kanban{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:0 16px 6px;gap:12px}.kcol{flex:0 0 82%;scroll-snap-align:start}
table.rs,table.rs tbody,table.rs tr,table.rs td{display:block;width:100%}table.rs{border:0;background:transparent}
table.rs tr:first-child{display:none}table.rs tr{background:var(--surf);border:1px solid var(--line);border-radius:16px;padding:12px 14px;margin-bottom:10px}
table.rs td{border:0;padding:4px 0;display:flex;gap:12px;justify-content:space-between;align-items:center;text-align:right}
table.rs td[data-label]::before{content:attr(data-label);font-size:11px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;color:var(--stone);text-align:left;flex:none}
table.rs td:first-child{display:block;text-align:left;font-size:16px;padding-bottom:8px}table.rs td:first-child::before{display:none}
table.rs td[colspan]{display:block;text-align:left}table.rs td[colspan]::before{display:none}
table.rs tr.is-late{border-left:3px solid var(--bad)}tr.is-late td:first-child{box-shadow:none}
.tbl{overflow:visible}.filters select,.filters button{flex:1 1 auto}
.svc-h .inline-status{width:100%}.svc-h .inline-status select{flex:1}
}
@media (max-width:1100px){.today{grid-template-columns:1fr}.pulse{position:static}}
@media (max-width:900px){
.page-main{padding:16px 16px 40px;gap:18px}
h1{font-size:28px}.today-head h1{font-size:30px}.today-count{display:none}
.act{padding:20px;border-radius:22px}.act.hero h2{font-size:22px}.act p{font-size:15px}
.act-pair{grid-template-columns:1fr}.act-btns .btn{flex:1 1 140px;min-height:52px}.act.hero .act-btns .btn:first-child{flex-basis:100%}
.card{padding:18px;border-radius:18px}
th,td{padding:10px 12px}
.row>label,.row>input,.row>select{flex:1 1 160px}
}
${NAV_CSS}
`;

// İkonlar: Tabler Icons (outline), MIT, Copyright (c) 2020-2026 Paweł Kuna — https://tabler.io/icons
const ICON = {
  home: '<path d="M5 12l-2 0l9 -9l9 9l-2 0"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-7"/><path d="M9 21v-6a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v6"/>',
  users: '<path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>',
  check: '<path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14"/><path d="M9 12l2 2l4 -4"/>',
  doc: '<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2"/><path d="M9 9l1 0"/><path d="M9 13l6 0"/><path d="M9 17l6 0"/>',
  globe: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0"/><path d="M3.6 9h16.8"/><path d="M3.6 15h16.8"/><path d="M11.5 3a17 17 0 0 0 0 18"/><path d="M12.5 3a17 17 0 0 1 0 18"/>',
  menu: '<path d="M4 6l16 0"/><path d="M4 12l16 0"/><path d="M4 18l16 0"/>',
  search: '<path d="M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0"/><path d="M21 21l-6 -6"/>',
  bell: '<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/>',
  flow: '<path d="M4 4l6 0"/><path d="M14 4l6 0"/><path d="M4 10a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -8"/><path d="M14 10a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2l0 -2"/>',
  receipt: '<path d="M5 21v-16a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v16l-3 -2l-2 2l-2 -2l-2 2l-2 -2l-3 2m4 -14h6m-6 4h6m-2 4h2"/>',
  folder: '<path d="M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2"/>',
  box: '<path d="M12 3l8 4.5l0 9l-8 4.5l-8 -4.5l0 -9l8 -4.5"/><path d="M12 12l8 -4.5"/><path d="M12 12l0 9"/><path d="M12 12l-8 -4.5"/>',
  book: '<path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6l0 13"/><path d="M12 6l0 13"/><path d="M21 6l0 13"/>',
  bolt: '<path d="M13 3l0 7l6 0l-8 11l0 -7l-6 0l8 -11"/>',
  wallet: '<path d="M17 8v-3a1 1 0 0 0 -1 -1h-10a2 2 0 0 0 0 4h12a1 1 0 0 1 1 1v3m0 4v3a1 1 0 0 1 -1 1h-12a2 2 0 0 1 -2 -2v-12"/><path d="M20 12v4h-4a2 2 0 0 1 0 -4h4"/>',
  gear: '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>',
  decide: '<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/><path d="M9 12l2 2l4 -4"/>',
  chev: '<path d="M6 9l6 6l6 -6"/>',
  close: '<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>',
  moon: '<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008"/>',
  sun: '<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
const icon = (k) => `<span class="ti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg></span>`;

// Menü: personel için işlevine göre gruplar (akordiyon); müşteri ve freelancer için düz liste
// Ekip/Kayıtlar kenar çubuğunda değil Ayarlar'da; o sayfalarda Ayarlar seçili görünür
const ACTIVE_ALIAS = { '/ekip': '/ayarlar', '/kayitlar': '/ayarlar' };
const MODES = ['acik', 'koyu', 'sistem'];
const pv0 = (ctx) => { const v = ctx.user?.role === 'admin' ? ctx.url?.searchParams?.get('onizle') : null; return v && THEMES[v] ? v : null; };
// Kişinin seçimi yoksa temanın açılış görünümü (Ufuk: Ayarlar → Tema), o da yoksa cihazın ayarı.
export const modeOf = (cookies, varsayilan) => MODES.includes(cookies.mod) ? cookies.mod : varsayilan || 'sistem';
export function renderNav(u, active, closed = new Set()) {
  return navGroups(u).map(g => {
    const links = g.items.map(([href, t]) => `<a href="${href}" title="${t}"${active === href ? ' class="on" aria-current="page"' : ''}>${NAV_ICON[href] ? svg(NAV_ICON[href]) : ''}<span>${t}</span></a>`).join('');
    if (!g.key) return `<div class="ng flat">${links}</div>`;
    const hasActive = g.items.some(([href]) => href === active);
    const shut = closed.has(g.key) && !hasActive;
    return `<div class="ng${shut ? ' shut' : ''}" data-g="${g.key}"><button type="button" class="ng-h" aria-expanded="${shut ? 'false' : 'true'}" aria-controls="ng-${g.key}">${g.label}${svg('chev')}</button><div class="ng-b" id="ng-${g.key}"><div class="ng-i">${links}</div></div></div>`;
  }).join('');
}
function layout(ctx, title, body, active = '') {
  active = ACTIVE_ALIAS[active] || active;
  const u = ctx.user;
  const staffish = u && (u.role === 'admin' || u.role === 'staff');
  const cookies = parseCookies(ctx.req || { headers: {} });
  const closed = new Set(String(cookies.menu || '').split('.').filter(Boolean));
  const themeId = pv0(ctx) || currentTheme(u?.agency_id).id; const darkOk = THEMES[themeId]?.dark !== false;
  const mode = darkOk ? modeOf(cookies, themeOpts(ctx).gorunum) : 'acik';
  const out = u ? `<form class="inline" method="post" action="/cikis">${csrfField(ctx)}<button class="btn-out">Çıkış</button></form>` : '';
  const flash = ctx.flash ? `<div class="flash" role="status">${h(ctx.flash)}</div>` : '';
  const pv = u?.role === 'admin' ? ctx.url?.searchParams?.get('onizle') : null; const pvCss = pv && settingsApi ? settingsApi.previewCss(pv, u.agency_id) : null;
  const pageTheme = pvCss !== null && pvCss !== undefined ? { css: pvCss, banner: `<div class="preview-bar" role="status">Önizleme: ${escHtml(THEMES[pv].name)} · yalnız size görünür <a href="/ayarlar/tema?tema=${escHtml(pv)}">Ayarlara dön</a></div>` } : { css: currentThemeCss(u?.agency_id), banner: '' };
  const back = ctx.url ? ctx.url.pathname + ctx.url.search : '/';
  const modeBtn = `<form class="inline mode-f" method="post" action="/mod"><input type="hidden" name="back" value="${escHtml(back)}"><input type="hidden" name="mod" value="${mode === 'koyu' ? 'acik' : 'koyu'}"><button class="icon-btn mode-btn" data-mode-btn aria-label="Açık / koyu mod" title="Açık / koyu mod">${svg('moon')}${svg('sun')}</button></form>`;
  // Atlas iskeleti: sayfa yolu üst çubukta, sağ bilgi paneli (aside.insp) ayrı sütunda
  const crumbM = /<nav class="crumb">([\s\S]*?)<\/nav>/.exec(body);
  if (crumbM && u) body = body.replace(crumbM[0], '');
  const inspM = /<aside class="insp"[^>]*>[\s\S]*?<\/aside>/.exec(body);
  if (inspM) body = body.replace(inspM[0], '');
  const path = ctx.url?.pathname || '';
  const guided = u && findPage(path);
  let main = u ? applyGuide(body, { path, lang: lang(), M1: lang() === 'en' ? M1 : '', M2: lang() === 'en' ? M2 : '', rol: u.role, kapali: neyKapali(cookies.ney, path) }) : body;
  const insp = inspM ? inspM[0] : '';
  const crumbHtml = `${crumbM ? `<span class="tb-path">${crumbM[1]}</span><span class="tb-sep" aria-hidden="true">›</span>` : ''}<b class="tb-title">${h(title)}</b>`;
  const NEW = staffish ? [['/gorevler/yeni', 'Görev'], ['/satis#yeni-aday', 'Aday'], ['/projeler#yeni-proje', 'Proje'], ['/paketler#yeni-paket', 'İş paketi'], ...(u.role === 'admin' ? [['/teklifler#yeni-teklif', 'Teklif'], ['/faturalar', 'Fatura']] : [])] : [];
  const gorevYol = `/gorevler/yeni?yol=${encodeURIComponent(path)}`;
  const newMenu = NEW.length ? `${ctx.sayac || ''}<a class="btn ghost tb-gorev" href="${gorevYol}" data-gorev title="Ctrl + G">✅ <span>Görev ekle</span></a><details class="tb-new"><summary class="btn">+ <span>Yeni</span></summary><div class="tb-menu" role="menu">${NEW.map(([href, t], i) => `<a role="menuitem" href="${i ? href : gorevYol}"${i ? '' : ' data-gorev'}>${t}</a>`).join('')}</div></details>` : '';
  const infoBtn = guided ? `<button type="button" class="info-btn" data-info aria-pressed="false" aria-controls="icerik"><span aria-hidden="true">i</span><b>Ayrıntılar</b></button>` : '';
  const boyut = boyutOf(u, themeId);
  const boyutSec = u ? `<form class="lang dark boyut" method="post" action="/boyut" aria-label="Yazı ve boşluk">${csrfField(ctx)}<input type="hidden" name="back" value="${escHtml(back)}">${Object.entries(BOYUT).map(([k, v]) => `<button name="boyut" value="${k}"${k === boyut ? ' aria-pressed="true" class="on"' : ''}>${v}</button>`).join('')}</form>` : '';
  let top = u ? `<header class="topbar"><button type="button" class="icon-btn menu-btn" data-menu aria-controls="menu" aria-expanded="false" aria-label="Menüyü aç">${svg('menu')}</button><a class="brand tb-brand" href="/">Arvela<span>OS</span></a>
<nav class="tb-crumb" aria-label="Sayfa yolu">${crumbHtml}</nav><span class="tb-sp"></span>${staffish ? `<a class="tb-search" href="/ara" data-cmdk>${svg('search')}<span>Ara ya da komut yaz…</span><kbd>⌘K</kbd></a><a class="icon-btn tb-s2" href="/ara" data-cmdk aria-label="Ara">${svg('search')}</a>` : ''}${u.role !== 'client' ? `<a class="icon-btn bell" href="/bildirimler" aria-label="Bildirimler${ctx.unread ? ` (${ctx.unread} okunmamış)` : ''}">${svg('bell')}${ctx.unread ? `<span class="bdg">${ctx.unread > 99 ? '99+' : ctx.unread}</span>` : ''}</a>` : ''}${infoBtn}${darkOk ? modeBtn : ''}${newMenu}</header>` : '';
  let side = u ? `<aside class="side" id="menu" aria-label="Ana menü"><div class="side-top"><a class="brand" href="/">Arvela<span>OS</span></a><button type="button" class="icon-btn side-x" data-menu-close aria-label="Menüyü kapat">${svg('close')}</button></div>
<nav aria-label="Ana menü" class="side-nav">${renderNav(u, active, closed)}</nav><div class="who"><span><strong>${h(u.name)}</strong><br>${h(ROLE[u.role])}</span><div class="who-row">${boyutSec}${out}${langSwitch(ctx, 'dark')}${darkOk ? modeBtn : ''}</div></div></aside><div class="scrim" data-menu-close aria-hidden="true"></div>` : '';
  let sky = '';
  if (ctx.sayfaGorev) main += ctx.sayfaGorev;
  if (u && themeId === 'ufuk') { const c = ufukChrome({ ctx, active, svg, out, langSwitch: langSwitch(ctx, 'dark'), boyut: boyutSec, newMenu, infoBtn, crumb: crumbM?.[1], rol: h(ROLE[u.role]), mod: mode }); top = c.top; side = c.side; sky = c.sky; main = c.pre + basliktanSonra(main, ctx.band); }
  return `<!doctype html><html lang="tr" data-mode="${mode}"${u ? ` data-boyut="${boyut}"` : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${themeId === 'ufuk' ? ufukRenk(mode) : '<meta name="theme-color" content="#F6F5F2" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0E1116" media="(prefers-color-scheme: dark)">'}
<title>${h(title)} · Arvela OS</title>${ICON_LINKS}<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Poppins:wght@500&display=swap" rel="stylesheet"><style>${CSS}${u && u.role !== 'client' ? GOREV_CSS + SURE_CSS + GELISME_CSS : ''}${u ? REHBER_CSS + PUAN_CSS + MARKA_CSS + OZET_CSS : ''}${pageTheme.css}${darkOk ? DARK_CSS : ''}${u ? BOYUT_CSS : ''}</style></head><body${cookies.ayrinti === '1' ? ' class="info-on"' : ''}><a class="skip" href="#icerik">İçeriğe geç</a>${pageTheme.banner}
${side}<div class="shell${u ? '' : ' bare'}">${sky}${top}
<main id="icerik" class="${insp ? 'has-insp' : ''}"><div class="page-main">${flash}${main}</div>${insp}</main></div>${staffish ? cmdk(u) : ''}<script src="/app.js?v=${VERSION}" defer></script></body></html>`;
}
const cmdk = (u) => {
  const items = [['/gorevler/yeni', 'Yeni görev', 'Ctrl G'], ['/satis#yeni-aday', 'Yeni aday', 'A'], ['/paketler#yeni-paket', 'Yeni iş paketi', ''], ...(u.role === 'admin' ? [['/teklifler#yeni-teklif', 'Yeni teklif', 'T']] : []),
    ['/panel', 'Bugün', 'G B'], ['/satis', 'Satış hattı', 'G S'], ['/musteriler', 'Müşteriler', 'G M'], ['/gorevler', 'Görevler', 'G G'], ['/onaylar', 'Müşteri kararları', ''], ['/projeler', 'Projeler', ''],
    ['/paketler', 'İş paketleri', ''], ['/siteler', 'Siteler', ''], ...(u.role === 'admin' ? [['/faturalar', 'Faturalar', ''], ['/odemeler', 'Freelancer ödemeleri', ''], ['/karlilik', 'Kârlılık', '']] : [])];
  return `<dialog class="cmdk" id="cmdk" aria-label="Komut paleti"><form method="get" action="/ara" role="search"><input type="search" name="q" placeholder="Ara ya da komut seç…" aria-label="Ara ya da komut seç" autocomplete="off"></form><nav>${items.map(([href, t, k]) => `<a href="${href}">${t}${k ? `<span>${k}</span>` : ''}</a>`).join('')}</nav><p class="hint">Enter: aç ya da ara · Esc: kapat · ⌘K / Ctrl+K: her yerden aç</p></dialog>`;
};
const langSwitch = (ctx, cls = '') => {
  const cur = lang(); const back = ctx.url ? ctx.url.pathname + ctx.url.search : '/';
  return `<form class="lang ${cls}" method="post" action="/dil"><input type="hidden" name="back" value="${escHtml(back)}">${Object.keys(LANGS).map(k => `<button name="lang" value="${k}"${k === cur ? ' aria-pressed="true" class="on"' : ''} title="${LANGS[k]}">${k.toUpperCase()}</button>`).join('')}</form>`;
};
const csrfField = (ctx) => ctx.session ? `<input type="hidden" name="csrf" value="${h(ctx.session.csrf)}">` : '';

function authPage(title, body) {
  const tema = currentTheme(1), uf = tema.id === 'ufuk'; const mod = uf ? modeOf({ mod: als.getStore()?.mod }, tema.opts.gorunum) : 'sistem'; const dil = langSwitch({ url: { pathname: '/giris', search: '' } });
  return `<!doctype html><html lang="tr" data-mode="${mod}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${uf ? ufukRenk(mod) : '<meta name="theme-color" content="#0B0D12">'}<title>${h(title)} · Arvela OS</title>${ICON_LINKS}
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Poppins:wght@500&display=swap" rel="stylesheet"><style>${CSS}${PUAN_CSS}${OZET_CSS}${currentThemeCss(1)}${DARK_CSS}</style></head>
<body>${uf ? ufukGiris(body, dil, mod) : `<div class="auth"><div class="card"><div class="row" style="justify-content:space-between;align-items:center"><p class="brand" style="color:var(--ink);margin:0">Arvela<span>OS</span></p>${dil}</div>${body}</div></div>`}</body></html>`;
}

// ---------- istek altyapısı ----------
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
// Dosya yüklemesi yalnız karar ve görev formlarında kabul edilir (multipart/form-data, en çok ~26 MB).
const MULTIPART_PATHS = /^\/(karar\/[^/]+\/onay|portal\/onay|onaylar)\/\d+(\/karar)?$|^\/gorevler\/yeni$|^\/gorev\/\d+\/dosya$|^\/portal\/gorunum$|^\/musteriler\/\d+\/gorunum$/;
function readMultipart(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > BODY_MAX) { reject(new HttpError(413, 'Dosyalar çok büyük (en çok 5 dosya, her biri 8 MB).')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { const { fields, files } = parseMultipart(Buffer.concat(chunks), req.headers['content-type']); resolve({ ...fields, __files: files }); });
    req.on('error', reject);
  });
}
function readBody(req, path = '') {
  if (/^multipart\/form-data/i.test(req.headers['content-type'] || '')) {
    if (!MULTIPART_PATHS.test(path)) return Promise.reject(new HttpError(415, 'Bu adreste dosya yüklenemez.'));
    return readMultipart(req);
  }
  return new Promise((resolve, reject) => {
    let data = ''; req.setEncoding('utf8');
    req.on('data', c => { data += c; if (data.length > 1e6) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => {
      if (/application\/json/i.test(req.headers['content-type'] || '')) { try { const j = JSON.parse(data || '{}'); return resolve(j && typeof j === 'object' && !Array.isArray(j) ? j : {}); } catch { return reject(new HttpError(400, 'Geçersiz JSON.')); } }
      resolve(Object.fromEntries(new URLSearchParams(data)));
    });
    req.on('error', reject);
  });
}
function send(res, status, html, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
    'Strict-Transport-Security': 'max-age=31536000',
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; form-action 'self'; frame-ancestors 'none'",
    ...headers,
  });
  res.end(translateHtml(html));
}
const redirect = (res, to, headers = {}) => { res.writeHead(303, { Location: to, ...headers }); res.end(); };
const cookie = (name, val, maxAgeSec) => `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${COOKIE_SECURE ? '; Secure' : ''}`;

async function loadSession(req) {
  const sid = parseCookies(req).sid; if (!sid) return {};
  const row = await one(`SELECT s.id sid, s.csrf, u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.expires_at>now() AND u.active`, [sid]);
  if (!row) return {};
  const { sid: id, csrf, pass_hash, ...user } = row;
  return { session: { id, csrf }, user };
}
let hooks = null; // otomasyon kancaları (ext-automation.js)
let flow = null; // aşama akışı (ext-flow.js)
let puan = null; // memnuniyet puanı (ext-puan.js)
let ozet = null; // aylık müşteri özeti (ext-ozet.js)
let sure = null; // süre tutma ve kârlılık (ext-sure.js)
let marka = null; // portalda müşteri logosu ve kapağı (ext-marka.js)
let decisions = null; // müşteri kararları (ext-decisions.js)
let ai = null; // yapay zekâ işleri (ext-ai.js)
let suggest = null; // yapay zekâ önerileri, alt görev, kontrol listesi, hatırlatma (ext-suggest.js)
async function audit(ctx, action, detail = {}) {
  await q('INSERT INTO audit (agency_id, user_id, action, detail) VALUES ($1,$2,$3,$4)', [ctx.user.agency_id, ctx.user.id, action, detail]);
  if (flow) await flow.onAudit(ctx, action, detail).catch((e) => console.error('akış:', e.message)); // sıradaki aşamayı aç, onayları bağla
  if (sure) await sure.onAudit(ctx, action, detail).catch((e) => console.error('süre:', e.message));
  if (decisions) decisions.onAudit(ctx, action, detail).catch((e) => console.error('karar e-postası:', e.message));
  if (ai) ai.onAudit(ctx, action, detail).catch((e) => console.error('yapay zekâ:', e.message)); // beklemez: n8n'e gönderim isteği yavaşlatmasın
  if (hooks) hooks.onAudit(ctx, action, detail).catch((e) => console.error('otomasyon:', e.message));
  if (notify) notify.onAudit(ctx, action, detail).catch((e) => console.error('bildirim:', e.message)); // akıştan sonra: açılan aşamayı görür
}
class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const need = (ctx, ...roles) => { if (!ctx.user) throw new HttpError(401); if (!roles.includes(ctx.user.role)) throw new HttpError(403, 'Bu sayfaya erişim yetkiniz yok.'); };
const STAFF = ['admin', 'staff'];
const int = (v) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) ? n : null; };
const nn = (v) => (v === undefined || v === null || String(v).trim() === '') ? null : String(v).trim();

// ---------- rotalar ----------
const routes = [];
const route = (method, pattern, fn) => {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return k === 'token' ? '([A-Za-z0-9_-]{20,80})' : '(\\d+)'; }) + '$');
  routes.push({ method, re, keys, fn });
};

route('GET', '/healthz', async (ctx, res) => { await q('SELECT 1'); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, version: VERSION })); });

route('GET', '/', async (ctx, res) => {
  if (!ctx.user) return redirect(res, (await usersExist()) ? '/giris' : '/kurulum');
  redirect(res, ctx.user.role === 'client' ? '/portal' : ctx.user.role === 'freelancer' ? '/paketler' : '/panel');
});

const usersExist = async () => (await one('SELECT count(*)::int n FROM users')).n > 0;

route('GET', '/kurulum', async (ctx, res) => {
  if (await usersExist()) return redirect(res, '/giris');
  send(res, 200, authPage('Kurulum', `<h1>İlk kurulum</h1><p class="muted">Yönetici hesabını oluşturun. Kurulum anahtarı sunucu ayarlarındadır; bir kez kullanılır.</p>
<form class="stack" method="post" action="/kurulum"><label>Kurulum anahtarı<input name="token" required autocomplete="off"></label>
<label>Ad soyad<input name="name" required></label><label>E-posta<input type="email" name="email" required></label>
<label>Şifre (en az 10 karakter)<input type="password" name="password" required minlength="10" autocomplete="new-password"></label><button class="gold">Hesabı oluştur</button></form>`));
});
route('POST', '/kurulum', async (ctx, res) => {
  if (await usersExist()) return redirect(res, '/giris');
  const b = ctx.body;
  if (!SETUP_TOKEN || !safeEqual(b.token || '', SETUP_TOKEN)) return send(res, 403, authPage('Kurulum', `<div class="err">Kurulum anahtarı hatalı.</div><a href="/kurulum">Geri dön</a>`));
  if (!validPassword(b.password) || !nn(b.email) || !nn(b.name)) return send(res, 400, authPage('Kurulum', `<div class="err">Bilgiler eksik ya da şifre çok kısa.</div><a href="/kurulum">Geri dön</a>`));
  const ag = await one('SELECT id FROM agencies WHERE slug=$1', ['arvela']);
  await q('INSERT INTO users (agency_id, email, name, role, pass_hash) VALUES ($1,lower($2),$3,$4,$5)', [ag.id, b.email.trim(), b.name.trim(), 'admin', hashPassword(b.password)]);
  redirect(res, '/giris?ok=1');
});

route('GET', '/giris', async (ctx, res) => {
  if (ctx.user) return redirect(res, '/');
  const ok = ctx.url.searchParams.get('ok') ? '<div class="flash">Hesap oluşturuldu. Giriş yapabilirsiniz.</div>' : '';
  send(res, 200, authPage('Giriş', `<h1>Giriş</h1>${ok}<form class="stack" method="post" action="/giris">
<label>E-posta<input type="email" name="email" required autocomplete="username"></label><label>Şifre<input type="password" name="password" required autocomplete="current-password"></label>
<button class="gold">Giriş yap</button></form>`));
});
route('POST', '/giris', async (ctx, res) => {
  const ip = clientIp(ctx.req); const em = String(ctx.body.email || '').trim().slice(0, 200);
  if (rateLimited(ip, em)) return send(res, 429, authPage('Giriş', `<div class="err">Çok fazla deneme. 15 dakika sonra tekrar deneyin.</div>`));
  const u = await one('SELECT * FROM users WHERE lower(email)=lower($1) AND active', [ctx.body.email || '']);
  if (!u || !checkPassword(ctx.body.password || '', u.pass_hash)) { failHit('ip:' + ip); if (em) failHit('em:' + em.toLowerCase()); return send(res, 401, authPage('Giriş', `<div class="err">E-posta ya da şifre hatalı.</div><a href="/giris">Tekrar dene</a>`)); }
  await startSession(res, u.id, '/');
});
async function startSession(res, uid, to) {
  const sid = token(); const csrf = token(16);
  await q(`INSERT INTO sessions (id, user_id, csrf, expires_at) VALUES ($1,$2,$3, now() + interval '${SESSION_DAYS} days')`, [sid, uid, csrf]);
  await q('UPDATE users SET last_login=now() WHERE id=$1', [uid]);
  await q('DELETE FROM sessions WHERE expires_at < now()');
  redirect(res, to, { 'Set-Cookie': cookie('sid', sid, SESSION_DAYS * 86400) });
}
// Dil seçimi: giriş öncesi çerezde, giriş sonrası kullanıcı tercihinde tutulur.
route('POST', '/dil', async (ctx, res) => {
  const l = LANGS[ctx.body.lang] ? ctx.body.lang : 'tr';
  if (ctx.user) await q('UPDATE users SET lang=$1 WHERE id=$2', [l, ctx.user.id]);
  const back = String(ctx.body.back || '/');
  redirect(res, back.startsWith('/') && !back.startsWith('//') ? back : '/', { 'Set-Cookie': `lang=${l}; Path=/; SameSite=Lax; Max-Age=31536000${COOKIE_SECURE ? '; Secure' : ''}` });
});
// Açık / koyu mod: yalnız görünüm tercihi, çerezde (JS anında da uygular)
route('POST', '/mod', async (ctx, res) => {
  const m = ['acik', 'koyu', 'sistem'].includes(ctx.body.mod) ? ctx.body.mod : 'sistem';
  const back = String(ctx.body.back || '/');
  redirect(res, back.startsWith('/') && !back.startsWith('//') ? back : '/', { 'Set-Cookie': `mod=${m}; Path=/; SameSite=Lax; Max-Age=31536000${COOKIE_SECURE ? '; Secure' : ''}` });
});
// Yazı ve boşluk: kişisel tercih, yalnız bu hesabın ekranlarını etkiler
route('POST', '/boyut', async (ctx, res) => {
  need(ctx, 'admin', 'staff', 'freelancer', 'client');
  if (BOYUT[ctx.body.boyut]) await q('UPDATE users SET boyut=$1 WHERE id=$2', [ctx.body.boyut, ctx.user.id]);
  redirect(res, guvenliYol(ctx.body.back, '/'));
});
route('POST', '/cikis', async (ctx, res) => {
  if (ctx.session) await q('DELETE FROM sessions WHERE id=$1', [ctx.session.id]);
  redirect(res, '/giris', { 'Set-Cookie': cookie('sid', '', 0) });
});

// ----- panel -----
route('GET', '/panel', async (ctx, res) => { // müşteri ve freelancer kendi ana sayfasına gider (403 yerine)
  if (ctx.user?.role === 'client') return redirect(res, '/portal'); if (ctx.user?.role === 'freelancer') return redirect(res, '/paketler');
  return todayPage(ctx, res, send);
});

// ----- müşteriler -----
route('GET', '/musteriler', async (ctx, res) => {
  need(ctx, ...STAFF);
  const rows = await all(`SELECT c.*, (SELECT count(*) FROM client_services cs WHERE cs.client_id=c.id AND cs.status='aktif')::int svc,
    (SELECT count(*) FROM projects p WHERE p.client_id=c.id AND p.status<>'tamamlandi')::int prj FROM clients c WHERE c.agency_id=$1
    AND ($2 = '' OR c.status = $2) AND ($3 = '' OR c.name ILIKE $4 OR c.contact_name ILIKE $4 OR c.sector ILIKE $4 OR c.phone ILIKE $4) ORDER BY c.status, c.name`,
    [ctx.user.agency_id, CLIENT_ST[ctx.url.searchParams.get('durum')] ? ctx.url.searchParams.get('durum') : '', (ctx.url.searchParams.get('q') || '').trim(), '%' + (ctx.url.searchParams.get('q') || '').trim().slice(0, 80).replace(/[\\%_]/g, (x) => '\\' + x) + '%']);
  const sq = ctx.url.searchParams.get('q') || ''; const sd = ctx.url.searchParams.get('durum') || '';
  const tone = { active: 'ok', lead: 'warn', paused: '', churned: 'bad' };
  send(res, 200, layout(ctx, 'Müşteriler', `<div class="page-head"><h1>Müşteriler</h1></div>
<details class="card" id="yeni-musteri"><summary>Yeni müşteri ekle</summary><form class="stack" method="post" action="/musteriler">${csrfField(ctx)}
<div class="row"><label>Firma adı<input name="name" required></label><label>Sektör<input name="sector" placeholder="Emlak, e-ticaret…"></label><label>Durum<select name="status">${opts(CLIENT_ST, 'lead')}</select></label></div>
<div class="row"><label>Yetkili<input name="contact_name"></label><label>Telefon<input name="phone"></label><label>E-posta<input type="email" name="email"></label></div>
<label>Not<textarea name="notes" rows="2"></textarea></label><div><button class="gold">Kaydet</button></div></form></details>
<form class="filters" method="get" action="/musteriler"><input type="search" name="q" value="${h(sq)}" placeholder="Firma, yetkili, sektör ya da telefon" aria-label="Ara"><select name="durum" aria-label="Durum" data-auto><option value="">Tüm durumlar</option>${opts(CLIENT_ST, sd)}</select><button class="ghost">Filtrele</button></form>
<div class="tbl"><table><tr><th>Firma</th><th>Sektör</th><th>Durum</th><th>Aktif hizmet</th><th>Açık proje</th><th>Yetkili</th></tr>
${rows.map(c => `<tr><td><a href="/musteriler/${c.id}"><strong>${h(c.name)}</strong></a>${c.is_demo ? ' ' + badge('Demo', 'warn') : ''}</td><td>${h(c.sector || '—')}</td><td>${badge(CLIENT_ST[c.status], tone[c.status])}</td><td>${c.svc}</td><td>${c.prj}</td><td>${h(c.contact_name || '—')}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Bu filtreye uyan müşteri yok.</td></tr>'}
</table></div>`, '/musteriler'));
});
route('POST', '/musteriler', async (ctx, res) => {
  need(ctx, ...STAFF); const b = ctx.body;
  if (!nn(b.name)) throw new HttpError(400, 'Firma adı gerekli.');
  const st = CLIENT_ST[b.status] ? b.status : 'lead';
  const r = await one(`INSERT INTO clients (agency_id, name, sector, contact_name, phone, email, notes, status, stage) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [ctx.user.agency_id, nn(b.name), nn(b.sector), nn(b.contact_name), nn(b.phone), nn(b.email), nn(b.notes), st, st === 'lead' ? 'yeni' : null]);
  await audit(ctx, st === 'lead' ? 'lead.create' : 'client.create', { id: r.id, name: b.name });
  redirect(res, st === 'lead' ? `/satis/${r.id}` : `/musteriler/${r.id}`);
});
async function clientFor(ctx, id) {
  const c = await one('SELECT * FROM clients WHERE id=$1 AND agency_id=$2', [id, ctx.user.agency_id]);
  if (!c) throw new HttpError(404, 'Müşteri bulunamadı.'); return c;
}
route('GET', '/musteriler/:id', async (ctx, res, p) => {
  need(ctx, ...STAFF); const c = await clientFor(ctx, int(p.id)); const a = ctx.user.agency_id;
  const svcs = await all(`SELECT cs.*, COALESCE(s.code, 'Özel') code, COALESCE(s.name, cs.name) name, COALESCE(s.billing, cs.billing) billing FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id WHERE cs.client_id=$1 ORDER BY cs.created_at`, [c.id]);
  const prjs = await all(`SELECT p.*, (SELECT count(*) FROM tasks t WHERE t.project_id=p.id)::int total, (SELECT count(*) FROM tasks t WHERE t.project_id=p.id AND t.status='bitti')::int done FROM projects p WHERE p.client_id=$1 ORDER BY p.created_at DESC`, [c.id]);
  const aps = await all('SELECT * FROM approvals WHERE client_id=$1 ORDER BY created_at DESC LIMIT 20', [c.id]);
  const cu = await all(`SELECT id, name, email, last_login, active, invite_hash, invite_expires FROM users WHERE client_id=$1 AND role='client'`, [c.id]);
  const catalog = await all(`SELECT s.id, s.code, s.name, sc.name cat FROM services s JOIN service_categories sc ON sc.id=s.category_id WHERE s.agency_id=$1 AND s.active ORDER BY sc.sort, s.code`, [a]);
  const f = csrfField(ctx);
  const HEAD = `
<div class="page-head"><div><h1>${h(c.name)}</h1><div class="chips">${badge(CLIENT_ST[c.status])}${c.is_demo ? badge('Demo verisi', 'warn') : ''}${c.contact_name ? `<span class="muted">${h(c.contact_name)}</span>` : ''}${c.phone ? `<a href="tel:${h(c.phone.replace(/[^+\d]/g, ''))}">${h(c.phone)}</a>` : ''}${c.email ? `<a href="mailto:${h(c.email)}">${h(c.email)}</a>` : ''}</div></div>
<nav class="jump" aria-label="Sayfa içi"><a href="#hizmetler">Hizmetler</a><a href="#projeler">Projeler</a><a href="#onaylar">Kararlar</a><a href="/musteriler/${c.id}/siteler">Siteler</a><a href="/satis/${c.id}">Satış geçmişi</a><a href="/musteriler/${c.id}/karar">Karar bağlantısı</a><a href="/musteriler/${c.id}/gorunum">Logo ve kapak</a><a href="/ozetler">Aylık özetler</a></nav></div>
`;
  const DET = `<details class="card"><summary>Firma bilgileri</summary><form class="stack" method="post" action="/musteriler/${c.id}">${f}
<div class="row"><label>Firma adı<input name="name" value="${h(c.name)}" required></label><label>Sektör<input name="sector" value="${h(c.sector)}"></label><label>Durum<select name="status">${opts(CLIENT_ST, c.status)}</select></label></div>
<div class="row"><label>Yetkili<input name="contact_name" value="${h(c.contact_name)}"></label><label>Telefon<input name="phone" value="${h(c.phone)}"></label><label>E-posta<input type="email" name="email" value="${h(c.email)}"></label></div>
<label>Not<textarea name="notes" rows="3">${h(c.notes)}</textarea></label><div><button>Güncelle</button></div></form></details>

`;
  const REST = `<section class="card" id="hizmetler"><h2>Hizmetler</h2>
${svcs.length ? svcs.map(s => `<div class="svc"><div class="svc-h"><span class="grow"><strong>${s.service_id ? `<a href="/hizmet/${s.id}/kitap">${h(s.code)} · ${h(s.name)}</a>` : `${h(s.name)} ${badge('Katalog dışı')}`}${s.playbook ? ' ' + badge('Özel kitap', 'warn') : ''}</strong><span class="muted">${h(s.billing || '')}${s.unit_price != null ? ` · ${Number(s.qty || 1) !== 1 ? Number(s.qty) + ' × ' : ''}${Number(s.unit_price).toLocaleString('tr-TR')} ${s.currency === 'EUR' ? '€' : 'TL'}` : ''}${s.promo_until ? ` · ${new Date(s.promo_until).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })} sonuna dek ${Number(s.promo_price).toLocaleString('tr-TR')} ${s.currency === 'EUR' ? '€' : 'TL'}` : ''}${s.start_date ? ' · başlangıç ' + fmtDate(s.start_date) : ''}${s.end_date ? ' · bitiş ' + fmtDate(s.end_date) : ''}${s.notes ? ' · ' + h(s.notes) : ''}</span></span>
<form class="inline-status" method="post" action="/hizmet/${s.id}">${f}<select name="status" data-auto aria-label="Durum">${opts(CS_ST, s.status)}</select><button class="ghost">Kaydet</button></form></div>
<details><summary>Düzenle</summary><form class="stack" method="post" action="/hizmet/${s.id}">${f}<div class="row"><label>Durum<select name="status">${opts(CS_ST, s.status)}</select></label><label>Başlangıç<input type="date" name="start_date" value="${s.start_date ? new Date(s.start_date).toISOString().slice(0, 10) : ''}"></label><label>Bitiş<input type="date" name="end_date" value="${s.end_date ? new Date(s.end_date).toISOString().slice(0, 10) : ''}"></label></div>
<div class="row"><label>Adet<input name="qty" inputmode="decimal" value="${s.qty != null ? Number(s.qty) : ''}" placeholder="1"></label><label>Anlaşılan birim fiyat (KDV hariç)<input name="unit_price" inputmode="decimal" value="${s.unit_price != null ? Number(s.unit_price) : ''}" placeholder="Boşsa katalog fiyatı"></label></div>
<label>Not<input name="notes" value="${h(s.notes)}" placeholder="Paket ayrıntısı, kapsam"></label><p class="muted" style="margin:0">Aylık faturada adet × anlaşılan fiyat kullanılır; boşsa katalog fiyatı.</p><div class="row"><button>Kaydet</button></div></form>
${ctx.user.role === 'admin' ? `<form method="post" action="/hizmet/${s.id}/sil" data-confirm="Bu hizmet kaydı silinsin mi?">${f}<button class="danger">Kaydı sil</button></form>` : ''}</details></div>`).join('') : '<p class="muted">Bu müşteriye henüz hizmet eklenmedi.</p>'}
<details class="add"><summary>Hizmet ekle</summary><form class="row" method="post" action="/musteriler/${c.id}/hizmet">${f}<label style="flex:1;min-width:260px">Katalogdan modül<select name="service_id" required>${catalog.map(s => `<option value="${s.id}">${h(s.cat)} — ${h(s.code)} ${h(s.name)}</option>`).join('')}</select></label>
<label>Durum<select name="status">${opts(CS_ST, 'teklif')}</select></label><label>Başlangıç<input type="date" name="start_date"></label><button class="gold">Ekle</button></form></details></section>

<section class="card" id="projeler"><h2>Projeler</h2>
${prjs.length ? `<div class="tbl"><table><tr><th>Proje</th><th>Durum</th><th>İlerleme</th><th>Teslim</th></tr>${prjs.map(p => `<tr><td><a href="/projeler/${p.id}">${h(p.name)}</a></td><td>${badge(PR_ST[p.status])}</td><td>${p.done}/${p.total}</td><td>${fmtDate(p.due_date)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Proje yok.</p>'}
<details class="add"><summary>Yeni proje</summary><form class="row" method="post" action="/musteriler/${c.id}/proje">${f}<label style="flex:1;min-width:240px">Proje adı<input name="name" required></label><label>Teslim<input type="date" name="due_date"></label><button class="gold">Proje aç</button></form></details></section>

${await gelisme.musteriKarti(ctx, c.id)}
<section class="card" id="onaylar"><h2>Müşteri kararları</h2>
${aps.length ? `<div class="tbl"><table><tr><th>Konu</th><th>Durum</th><th>Müşteri notu</th><th>Tarih</th></tr>${aps.map(x => `<tr><td><a href="/onaylar/${x.id}">${h(x.title)}</a></td><td>${badge(AP_ST[x.status], x.status === 'onaylandi' ? 'ok' : x.status === 'reddedildi' ? 'bad' : 'warn')}</td><td>${h([x.choice, x.comment].filter(Boolean).join(' · ') || '—')}</td><td>${fmtDate(x.decided_at || x.created_at)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Henüz onay istenmedi.</p>'}
<details class="add"><summary>Müşteriden karar iste</summary><form class="stack" method="post" action="/musteriler/${c.id}/onay">${f}<div class="row"><label style="flex:1;min-width:240px">Konu<input name="title" required placeholder="Kasım gönderi takvimi"></label>
<label>Proje<select name="project_id"><option value="">—</option>${prjs.map(p => `<option value="${p.id}">${h(p.name)}</option>`).join('')}</select></label></div>
<label>Açıklama ya da bağlantı<textarea name="body" rows="2"></textarea></label>${decisions.requestFields()}<div><button class="gold">Karar iste</button></div></form></details>
<p class="muted">Müşteri portala girmek zorunda değil: <a href="/musteriler/${c.id}/karar">karar bağlantısı</a> gönderin, e-postasını doğrulayıp giriş yapmadan karar versin.</p></section>

<section class="card" id="portal"><h2>Portal kullanıcıları</h2>
${cu.length ? `<div class="tbl"><table><tr><th>Ad</th><th>E-posta</th><th>Durum</th></tr>${cu.map(x => `<tr><td>${h(x.name)}</td><td>${h(x.email)}</td><td>${x.last_login ? t`Son giriş ${fmtDate(x.last_login)}` : x.invite_hash ? (new Date(x.invite_expires) > new Date() ? badge('Davet bekliyor', 'warn') : badge('Davetin süresi doldu', 'bad')) : badge('Hiç giriş yapmadı')}</td></tr>`).join('')}</table></div>` : '<p class="muted">Müşteri henüz portala davet edilmedi.</p>'}
${ctx.user.role === 'admin' ? `<details class="add"${cu.length ? '' : ' open'}><summary>${cu.length ? 'Davet gönder / yeniden davet et' : 'Portala davet et'}</summary><form class="row" method="post" action="/musteriler/${c.id}/davet">${f}
<label>Ad soyad<input name="name" required value="${h(cu.length ? '' : c.contact_name || '')}"></label><label>E-posta<input type="email" name="email" required value="${h(cu.length ? '' : c.email || '')}"></label>
<label class="chk"><input type="checkbox" name="mail" value="1" checked> Davet e-postası gönder</label><button class="gold">Davet bağlantısı oluştur</button></form>
<p class="muted">Müşteri bağlantıdan kendi şifresini belirler (${7} gün geçerli). Henüz giriş yapmamış bir e-postayı yeniden davet ederseniz eski bağlantı geçersiz olur.</p></details>` : ''}</section>`;
  if (!splitRecord(ctx)) return send(res, 200, layout(ctx, c.name, `<nav class="crumb"><a href="/musteriler">Müşteriler</a></nav>${HEAD}${DET}${REST}`, '/musteriler'));
  const lastNote = await one('SELECT n.kind, n.body, n.created_at FROM client_notes n WHERE n.client_id=$1 ORDER BY n.created_at DESC LIMIT 1', [c.id]).catch(() => null);
  const mem = await puan.ortalama(c.id);
  const activeSvc = svcs.filter(x => x.status === 'aktif').length; const openPrj = prjs.filter(x => x.status !== 'tamamlandi').length; const waitAp = aps.filter(x => x.status === 'bekliyor').length;
  const sum = [t`${activeSvc} aktif hizmet · ${openPrj} açık proje · ${waitAp} bekleyen onay`, lastNote ? t`Son temas: ${fmtDate(lastNote.created_at)} — ${String(lastNote.body || '').slice(0, 140)}` : 'Henüz temas kaydı yok.', ...(cu.length ? [] : ['Müşteri portalı hesabı yok.'])];
  const kv = [['Durum', badge(CLIENT_ST[c.status])], ['Yetkili', h(c.contact_name || '—')], ['Telefon', c.phone ? `<a href="tel:${h(c.phone.replace(/[^+\d]/g, ''))}">${h(c.phone)}</a>` : '—'],
    ['E-posta', c.email ? `<a href="mailto:${h(c.email)}">${h(c.email)}</a>` : '—'], ['Sektör', h(c.sector || '—')], ['Portal', h(t`${cu.length} hesap`)], ...(mem ? [['Memnuniyet', h(t`${mem.o.toLocaleString(locale())} / 5 (${mem.n} puan)`)]] : [])];
  const SIDE_HEAD = `<div class="page-head"><div><h1>${h(c.name)}</h1></div><nav class="jump" aria-label="Sayfa içi"><a href="#hizmetler">Hizmetler</a><a href="#projeler">Projeler</a><a href="#onaylar">Kararlar</a><a href="/musteriler/${c.id}/siteler">Siteler</a><a href="/satis/${c.id}">Satış geçmişi</a><a href="/musteriler/${c.id}/karar">Karar bağlantısı</a><a href="/musteriler/${c.id}/gorunum">Logo ve kapak</a><a href="/ozetler">Aylık özetler</a></nav></div>`;
  const SIDE_INFO = `<dl class="kv rec-kv">${kv.map(([k, v]) => `<dt class="muted">${k}</dt><dd>${v}</dd>`).join('')}</dl>${DET}`;
  const SIDE = SIDE_HEAD + '\n' + SIDE_INFO;
  if (['atlas', 'ufuk'].includes(themeOpts(ctx).id)) return send(res, 200, layout(ctx, c.name, `<nav class="crumb"><a href="/musteriler">Müşteriler</a></nav>${SIDE_HEAD}<section class="summary"><h2>Özet</h2>${sum.map(x => `<p>${h(x)}</p>`).join('')}</section>${REST}<aside class="insp"><section><h2>Müşteri bilgileri</h2>${SIDE_INFO}</section></aside>`, '/musteriler'));
  send(res, 200, layout(ctx, c.name, `<nav class="crumb"><a href="/musteriler">Müşteriler</a></nav><div class="rec"><aside class="rec-side">${SIDE}</aside><div class="rec-main"><section class="summary"><h2>Özet</h2>${sum.map(x => `<p>${h(x)}</p>`).join('')}</section>${REST}</div></div>`, '/musteriler'));
});
route('POST', '/musteriler/:id', async (ctx, res, p) => {
  need(ctx, ...STAFF); const c = await clientFor(ctx, int(p.id)); const b = ctx.body;
  await q('UPDATE clients SET name=$1, sector=$2, contact_name=$3, phone=$4, email=$5, notes=$6, status=$7 WHERE id=$8',
    [nn(b.name) || c.name, nn(b.sector), nn(b.contact_name), nn(b.phone), nn(b.email), nn(b.notes), CLIENT_ST[b.status] ? b.status : c.status, c.id]);
  await audit(ctx, 'client.update', { id: c.id }); redirect(res, `/musteriler/${c.id}`);
});
route('POST', '/musteriler/:id/hizmet', async (ctx, res, p) => {
  need(ctx, ...STAFF); const c = await clientFor(ctx, int(p.id));
  const s = await one('SELECT id, code FROM services WHERE id=$1 AND agency_id=$2', [int(ctx.body.service_id), ctx.user.agency_id]);
  if (!s) throw new HttpError(400, 'Modül bulunamadı.');
  await q('INSERT INTO client_services (agency_id, client_id, service_id, status, start_date) VALUES ($1,$2,$3,$4,$5)',
    [ctx.user.agency_id, c.id, s.id, CS_ST[ctx.body.status] ? ctx.body.status : 'teklif', nn(ctx.body.start_date)]);
  await audit(ctx, 'client_service.add', { client: c.id, service: s.code }); redirect(res, `/musteriler/${c.id}`);
});
route('POST', '/musteriler/:id/proje', async (ctx, res, p) => {
  need(ctx, ...STAFF); const c = await clientFor(ctx, int(p.id));
  if (!nn(ctx.body.name)) throw new HttpError(400, 'Proje adı gerekli.');
  const r = await one('INSERT INTO projects (agency_id, client_id, name, due_date) VALUES ($1,$2,$3,$4) RETURNING id', [ctx.user.agency_id, c.id, nn(ctx.body.name), nn(ctx.body.due_date)]);
  await audit(ctx, 'project.create', { id: r.id, client: c.id }); redirect(res, `/projeler/${r.id}`);
});
route('POST', '/musteriler/:id/onay', async (ctx, res, p) => {
  need(ctx, ...STAFF); const c = await clientFor(ctx, int(p.id)); const b = ctx.body;
  if (!nn(b.title)) throw new HttpError(400, 'Konu gerekli.');
  let pid = int(b.project_id);
  if (pid && !(await one('SELECT 1 FROM projects WHERE id=$1 AND client_id=$2', [pid, c.id]))) pid = null;
  const rq = parseRequest(b); if (rq.error) throw new HttpError(400, rq.error);
  const r = await one('INSERT INTO approvals (agency_id, client_id, project_id, title, body, requested_by, kind, options) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
    [ctx.user.agency_id, c.id, pid, nn(b.title), nn(b.body), ctx.user.id, rq.kind, rq.options ? JSON.stringify(rq.options) : null]);
  await audit(ctx, 'approval.request', { id: r.id, client: c.id }); redirect(res, `/musteriler/${c.id}`);
});

// projeler, görevler ve onaylar: ext-work.js

// ----- katalog -----
route('GET', '/katalog', async (ctx, res) => {
  need(ctx, ...STAFF);
  const cats = await all('SELECT * FROM service_categories WHERE agency_id=$1 ORDER BY sort', [ctx.user.agency_id]);
  const svcs = await all('SELECT * FROM services WHERE agency_id=$1 ORDER BY code', [ctx.user.agency_id]);
  const showPrice = ctx.user.role === 'admin';
  send(res, 200, layout(ctx, 'Katalog', `<h1>Hizmet kataloğu</h1><p class="muted">${svcs.length} modül · ${cats.length} kategori${showPrice ? ' · fiyatlar KDV hariç, yalnızca yöneticiye görünür' : ''}</p>
${cats.map(c => `<details class="card"><summary>${h(c.name)} <span class="muted">(${svcs.filter(s => s.category_id === c.id).length})</span></summary><p class="muted">${h(c.summary)}</p>
<div class="tbl"><table><tr><th>Kod</th><th>Modül</th><th>Alt grup</th><th>Faturalama</th>${showPrice ? '<th>TL</th><th>EUR</th>' : ''}<th>Durum</th></tr>
${svcs.filter(s => s.category_id === c.id).map(s => `<tr><td>${h(s.code)}</td><td><a href="/katalog/${s.id}">${h(s.name)}</a>${s.playbook ? ' ' + badge('Kitap', 'ok') : ''}</td><td>${h(s.sub)}</td><td>${h(s.billing)}</td>${showPrice ? `<td>${fmtMoney(s.price_try)}</td><td>${fmtMoney(s.price_eur)}</td>` : ''}<td>${h(s.availability)}</td></tr>`).join('')}</table></div></details>`).join('')}`, '/katalog'));
});

// ----- ekip -----
route('GET', '/ekip', async (ctx, res) => {
  need(ctx, 'admin');
  const rows = await all(`SELECT u.*, c.name client FROM users u LEFT JOIN clients c ON c.id=u.client_id WHERE u.agency_id=$1 ORDER BY u.role, u.name`, [ctx.user.agency_id]);
  const f = csrfField(ctx);
  send(res, 200, layout(ctx, 'Ekip', `<h1>Ekip ve erişim</h1>
<div class="grid"><div class="card"><h3>Yönetici</h3><p class="muted">Her şeyi görür; fiyatları, ekibi ve kayıtları yönetir.</p></div><div class="card"><h3>Ekip üyesi</h3><p class="muted">Müşteri, proje, görev ve onayları yönetir; fiyatları ve ekibi göremez.</p></div>
<div class="card"><h3>Freelancer</h3><p class="muted">Yalnızca kendisine atanan görevleri görür ve günceller.</p></div><div class="card"><h3>Müşteri</h3><p class="muted">Yalnızca kendi hizmetlerini, projelerini ve onaylarını görür.</p></div></div>
<details class="card"><summary>Ekip üyesi ekle</summary><form class="row" method="post" action="/ekip">${f}<label>Ad soyad<input name="name" required></label><label>E-posta<input type="email" name="email" required></label>
<label>Rol<select name="role"><option value="staff">Ekip üyesi</option><option value="freelancer">Freelancer</option><option value="admin">Yönetici</option></select></label>
<label>İlk şifre<input name="password" required minlength="10" autocomplete="off"></label><button class="gold">Ekle</button></form><p class="muted">Müşteri hesapları müşteri sayfasından açılır.</p></details>
<div class="tbl"><table><tr><th>Ad</th><th>E-posta</th><th>Rol</th><th>Firma</th><th>Telefon (WhatsApp) ve saat maliyeti</th><th>Son giriş</th><th></th></tr>
${rows.map(u => `<tr><td>${h(u.name)}</td><td>${h(u.email)}</td><td>${ROLE[u.role]}</td><td>${h(u.client || '—')}</td><td>${u.role === 'client' ? '—' : `<form class="inline" method="post" action="/ekip/${u.id}/telefon">${f}<input type="tel" name="telefon" value="${h(u.telefon)}" maxlength="20" aria-label="${h(t`Telefon: ${u.name}`)}" placeholder="05…" style="width:150px">${STAFF.includes(u.role) ? `<input type="number" name="saat_ucreti" value="${u.saat_ucreti ?? ''}" min="0" max="100000" aria-label="${h(t`Saat maliyeti (TL): ${u.name}`)}" placeholder="TL / saat" style="width:110px">` : ''}<button class="ghost">Kaydet</button></form>`}</td><td>${fmtDate(u.last_login)}</td>
<td>${u.id === ctx.user.id ? '<span class="muted">Siz</span>' : `<form class="inline" method="post" action="/ekip/${u.id}/durum">${f}<button class="ghost">${u.active ? 'Erişimi kapat' : 'Erişimi aç'}</button></form>`}</td></tr>`).join('')}</table></div>`, '/ekip'));
});
route('POST', '/ekip', async (ctx, res) => {
  need(ctx, 'admin'); const b = ctx.body;
  if (!ROLE[b.role]) throw new HttpError(400, 'Rol geçersiz.');
  if (!nn(b.name) || !nn(b.email) || !validPassword(b.password)) throw new HttpError(400, 'Ad, e-posta ve en az 10 karakterlik şifre gerekli.');
  let clientId = null;
  if (b.role === 'client') { clientId = (await clientFor(ctx, int(b.client_id))).id; }
  try {
    await q('INSERT INTO users (agency_id, email, name, role, client_id, pass_hash) VALUES ($1,lower($2),$3,$4,$5,$6)', [ctx.user.agency_id, b.email.trim(), b.name.trim(), b.role, clientId, hashPassword(b.password)]);
  } catch (e) { if (e.code === '23505') throw new HttpError(400, 'Bu e-posta zaten kayıtlı.'); throw e; }
  await audit(ctx, 'user.create', { email: b.email, role: b.role });
  redirect(res, clientId ? `/musteriler/${clientId}` : '/ekip');
});
route('POST', '/ekip/:id/telefon', async (ctx, res, p) => {
  need(ctx, 'admin'); const tel = nn(ctx.body.telefon);
  if (tel && !waNumber(tel)) throw new HttpError(400, 'Telefon numarası anlaşılmadı. Örnek: 0532 123 45 67');
  const ucret = nn(ctx.body.saat_ucreti) ? int(ctx.body.saat_ucreti) : null; if (ucret != null && !(ucret >= 0 && ucret <= 100000)) throw new HttpError(400, 'Saat maliyeti 0 ile 100.000 TL arasında olmalı.');
  const u = await one(`UPDATE users SET telefon=$1, saat_ucreti=$4 WHERE id=$2 AND agency_id=$3 AND role<>'client' RETURNING id`, [tel, int(p.id), ctx.user.agency_id, ucret]);
  if (!u) throw new HttpError(404, 'Kullanıcı bulunamadı.');
  if (ucret != null) await q(MALIYET_YAZ);
  await audit(ctx, 'user.phone', { id: u.id }); redirect(res, '/ekip');
});
route('POST', '/ekip/:id/durum', async (ctx, res, p) => {
  need(ctx, 'admin'); const id = int(p.id);
  if (id === ctx.user.id) throw new HttpError(400, 'Kendi erişiminizi kapatamazsınız.');
  const u = await one('UPDATE users SET active = NOT active WHERE id=$1 AND agency_id=$2 RETURNING id, active', [id, ctx.user.agency_id]);
  if (!u) throw new HttpError(404, 'Kullanıcı bulunamadı.');
  if (!u.active) await q('DELETE FROM sessions WHERE user_id=$1', [id]);
  await audit(ctx, 'user.toggle', { id, active: u.active }); redirect(res, '/ekip');
});
// Bugün: acil site uyarılarını 30 gün ertele (bakım kararı sonraya bırakıldıysa)
route('POST', '/bugun/site-ertele', async (ctx, res) => {
  need(ctx, 'admin'); const until = new Date(Date.now() + 30 * 864e5).toISOString();
  await q(`INSERT INTO settings (agency_id, key, value) VALUES ($1,'today.sites_snooze',$2) ON CONFLICT (agency_id, key) DO UPDATE SET value=EXCLUDED.value`, [ctx.user.agency_id, until]);
  await audit(ctx, 'settings.update', { key: 'today.sites_snooze', until }); redirect(res, '/panel');
});
// sayfa rehberini kişi başına gizle/göster (çerez, 1 yıl)
route('POST', '/rehber', async (ctx, res) => {
  if (!ctx.user) throw new HttpError(401);
  const back = /^\/[A-Za-z0-9/_-]*$/.test(ctx.body.back || '') ? ctx.body.back : '/';
  redirect(res, back, { 'Set-Cookie': cookie('rehber', ctx.body.rehber === 'kapali' ? 'kapali' : 'acik', 31536000) });
});
route('GET', '/kayitlar', async (ctx, res) => {
  need(ctx, 'admin');
  const rows = await all('SELECT a.*, u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id WHERE a.agency_id=$1 ORDER BY a.created_at DESC LIMIT 200', [ctx.user.agency_id]);
  send(res, 200, layout(ctx, 'Kayıtlar', `<div class="page-head"><h1>İşlem kayıtları</h1><a class="btn ghost" href="/veri-saklama">Veri saklama (KVKK)</a></div><div class="tbl"><table><tr><th>Zaman</th><th>Kişi</th><th>İşlem</th><th>Ayrıntı</th></tr>
${rows.map(r => `<tr><td>${new Date(r.created_at).toLocaleString(locale(), { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' })}</td><td>${h(r.name || (r.detail?.via === 'api' ? 'API (n8n)' : 'Sistem'))}</td><td>${h(EVENT_LABEL[r.action] || r.action)}<br><code class="muted">${h(r.action)}</code></td><td><code>${h(JSON.stringify(r.detail))}</code></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Kayıt yok.</td></tr>'}</table></div>`, '/kayitlar'));
});

// ----- müşteri portalı -----
route('GET', '/portal', async (ctx, res) => {
  need(ctx, 'client'); const cid = ctx.user.client_id;
  const c = await one('SELECT * FROM clients WHERE id=$1', [cid]);
  const svcs = await all(`SELECT cs.*, COALESCE(s.name, cs.name) name, COALESCE(sc.name, 'Özel hizmet') cat FROM client_services cs LEFT JOIN services s ON s.id=cs.service_id LEFT JOIN service_categories sc ON sc.id=s.category_id WHERE cs.client_id=$1 AND cs.status<>'durduruldu' ORDER BY cs.created_at`, [cid]);
  const aps = await all(`SELECT * FROM approvals WHERE client_id=$1 ORDER BY (status<>'bekliyor'), created_at DESC LIMIT 30`, [cid]);
  const prjs = await all(`SELECT p.*, (SELECT count(*) FROM tasks t WHERE t.project_id=p.id)::int total, (SELECT count(*) FROM tasks t WHERE t.project_id=p.id AND t.status='bitti')::int done FROM projects p WHERE p.client_id=$1 ORDER BY (p.status='tamamlandi'), p.created_at DESC`, [cid]);
  const f = csrfField(ctx); const pending = aps.filter(a => a.status === 'bekliyor');
  const todo = await portalActions({ all, cid, h, fmtMoney }) + (flow && themeOpts(ctx).id !== 'ufuk' ? await flow.portalFlow(cid).catch(() => '') : '');
  const puanla = await puan.form(cid, '/portal/puan', f) + await ozet.kart(cid); ctx.markaAd = c?.name;
  if (themeOpts(ctx).id === 'ufuk') return send(res, 200, layout(ctx, 'Portalım', await ufukPortal(ctx, { client: c, svcs, aps, todo: todo + puanla, logo: marka.logo(ctx), CS_ST, AP_ST, karar: (a) => decisionForm(a, `/portal/onay/${a.id}`, f, h) }), '/portal'));
  send(res, 200, layout(ctx, 'Portalım', `<div class="mk-ust${ctx.marka?.kapak ? ' kapakli' : ''}">${ctx.marka?.kapak ? `<img src="${ctx.marka.kapak}" alt="">` : ''}${marka.logo(ctx)}<p class="eyebrow">Müşteri portalı</p><h1>${h(c?.name || 'Portal')}</h1><a href="/portal/gorunum">Logo ve kapak</a> · <a href="/uygulama">Telefona kurun</a></div>
${todo}
${pending.length ? `<section class="card" style="border-color:var(--champ)"><h2>Onayınızı bekleyenler (${pending.length})</h2>${pending.map(a => decisionForm(a, `/portal/onay/${a.id}`, f, h)).join('')}</section>` : ''}
${puanla}
<section><h2 style="margin-bottom:12px">Hizmetleriniz</h2><div class="grid">${svcs.map(s => `<div class="card"><span class="muted">${h(s.cat)}</span><h3>${h(s.name)}</h3><div>${badge(CS_ST[s.status], s.status === 'aktif' ? 'ok' : 'warn')}</div></div>`).join('') || '<p class="muted">Hizmet kaydı yok.</p>'}</div></section>
<section class="card"><h2>Projeleriniz</h2>${prjs.length ? `<div class="tbl"><table><tr><th>Proje</th><th>Durum</th><th>İlerleme</th><th>Teslim</th></tr>${prjs.map(p => `<tr><td>${h(p.name)}</td><td>${badge(PR_ST[p.status])}</td><td>${p.total ? Math.round(100 * p.done / p.total) : 0}%</td><td>${fmtDate(p.due_date)}</td></tr>`).join('')}</table></div>` : '<p class="muted">Proje yok.</p>'}</section>
<section class="card"><h2>Geçmiş onaylar</h2>${aps.filter(a => a.status !== 'bekliyor').map(a => `<p style="margin:0">${badge(AP_ST[a.status], a.status === 'onaylandi' ? 'ok' : 'bad')} ${h(a.title)}${a.choice ? ` · ${h(a.choice)}` : ''} <span class="muted">· ${fmtDate(a.decided_at)}</span></p>`).join('') || '<p class="muted">Henüz yok.</p>'}</section>`, '/portal'));
});
// Müşterinin bütün kararları tek sayfada (Ufuk menüsündeki "Onaylar").
route('GET', '/portal/onaylar', async (ctx, res) => {
  need(ctx, 'client'); const cid = ctx.user.client_id; const f = csrfField(ctx);
  const [aps, quotes] = await Promise.all([all(`SELECT * FROM approvals WHERE client_id=$1 ORDER BY (status<>'bekliyor'), COALESCE(decided_at, created_at) DESC LIMIT 100`, [cid]),
    all(`SELECT id, title, status, sent_at FROM quotes WHERE client_id=$1 AND status<>'taslak' ORDER BY sent_at DESC LIMIT 50`, [cid])]);
  const pending = aps.filter(a => a.status === 'bekliyor'), done = aps.filter(a => a.status !== 'bekliyor'); const QT = { gonderildi: 'Kararınızı bekliyor', onaylandi: 'Onaylandı', reddedildi: 'Değişiklik istendi' };
  send(res, 200, layout(ctx, 'Onaylar', `<div class="page-head"><div><h1>Onaylar</h1><p class="muted lead">${pending.length ? 'Sizden karar bekleyenler üstte.' : 'Sizden beklediğimiz bir karar yok.'}</p></div></div>
${pending.map(a => `<section class="card">${decisionForm(a, `/portal/onay/${a.id}`, f, h)}</section>`).join('')}
${quotes.length ? `<section class="card"><h2>Teklifler</h2>${quotes.map(x => `<a class="line" href="/portal/teklifler/${x.id}"><span class="grow"><strong>${h(x.title)}</strong><span class="muted">${fmtDate(x.sent_at)}</span></span>${badge(QT[x.status] || x.status, x.status === 'onaylandi' ? 'ok' : 'warn')}</a>`).join('')}</section>` : ''}
<section class="card"><h2>Verdiğiniz kararlar</h2>${done.map(a => `<div class="line"><span class="grow"><strong>${h(a.title)}</strong><span class="muted">${h([a.choice, a.comment].filter(Boolean).join(' · '))}</span></span>${badge(AP_ST[a.status], a.status === 'onaylandi' ? 'ok' : 'bad')}<span class="muted">${fmtDate(a.decided_at)}</span></div>`).join('') || '<p class="muted">Henüz yok.</p>'}</section>`, '/portal'));
});
route('POST', '/portal/onay/:id', async (ctx, res, p) => {
  need(ctx, 'client');
  const ap = await one(`SELECT * FROM approvals WHERE id=$1 AND client_id=$2`, [int(p.id), ctx.user.client_id]);
  if (!ap || ap.status !== 'bekliyor') throw new HttpError(404, 'Onay bulunamadı ya da zaten karar verildi.');
  await decisions.decide(ctx, ap, ctx.body, ctx.files, 'portal', ctx.user.name);
  redirect(res, '/portal');
});

// ---------- sunucu ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const ctx = { req, url }; const store = { lang: 'tr' };
  return als.run(store, async () => { try {
    Object.assign(ctx, await loadSession(req));
    if (ctx.user && notify && ctx.user.role !== 'client' && req.method === 'GET') ctx.unread = await notify.unread(ctx.user.id);
    store.mod = parseCookies(req).mod;
    store.lang = ctx.lang = pickLang(ctx.user, parseCookies(req), req.headers['accept-language']);
    if (req.method === 'POST') {
      ctx.body = await readBody(req, url.pathname); ctx.files = ctx.body.__files || []; delete ctx.body.__files;
      const isApi = url.pathname.startsWith('/api/');
      // karar bağlantısı sayfaları oturumsuzdur: köken denetlenir, karar için doğrulanmış karar çerezi gerekir (SameSite=Lax)
      const open = isApi || ['/giris', '/kurulum', '/dil', '/mod'].includes(url.pathname) || url.pathname.startsWith('/karar/') || url.pathname.startsWith('/davet/');
      if (!open && (!ctx.session || !safeEqual(ctx.body.csrf || '', ctx.session.csrf))) throw new HttpError(403, 'Oturum doğrulanamadı. Sayfayı yenileyip tekrar deneyin.');
      if (open) {
        const origin = req.headers.origin; const host = req.headers['x-forwarded-host'] || req.headers.host;
        if (origin && host && new URL(origin).host !== host) throw new HttpError(403, 'Geçersiz istek kaynağı.');
      }
    }
    for (const r of routes) {
      if (r.method !== req.method) continue;
      const m = url.pathname.match(r.re); if (!m) continue;
      if (req.method === 'GET' && ctx.user && themeOpts(ctx).id === 'ufuk') ctx.band = await ufukBand(ctx).catch((e) => { console.error('ufuk bandı', e); return ''; });
      if (req.method === 'GET' && ctx.user?.role === 'client') ctx.marka = await marka.oku(ctx.user.client_id).catch((e) => { console.error('müşteri görselleri', e); return null; });
      if (req.method === 'GET' && ctx.user) ctx.sayac = await sure.rozet(ctx).catch((e) => { console.error('sayaç', e); return ''; });
      if (req.method === 'GET' && ctx.user) ctx.sayfaGorev = await gorev.sayfaGorevleri(ctx).catch((e) => { console.error('sayfa görevleri', e); return ''; });
      const params = Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]]));
      return await r.fn(ctx, res, params);
    }
    throw new HttpError(404, 'Sayfa bulunamadı.');
  } catch (e) {
    if (url.pathname.startsWith('/api/')) {
      const st = e instanceof HttpError ? e.status : 500; if (st === 500) console.error(e);
      if (!res.headersSent) { res.writeHead(st, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: st === 500 ? 'Beklenmeyen bir hata oluştu.' : (e.message || 'Hata') })); }
      return;
    }
    if (e instanceof HttpError && e.status === 401) return redirect(res, '/giris');
    if (e instanceof HttpError && e.status === 403 && req.method === 'GET' && ctx.user?.role === 'client' && !url.pathname.startsWith('/portal')) return redirect(res, '/portal');
    const status = e instanceof HttpError ? e.status : 500;
    if (status === 500) console.error(e);
    const msg = status === 500 ? 'Beklenmeyen bir hata oluştu.' : (e.message || 'Hata');
    const body = `<h1>${status === 404 ? 'Bulunamadı' : 'Olmadı'}</h1><div class="err">${h(msg)}</div><p><a href="/">Ana sayfaya dön</a></p>`;
    if (!res.headersSent) send(res, status, ctx.user ? layout(ctx, 'Hata', body) : authPage('Hata', body));
  } });
});

import { registerSites, migrateSites } from './ext-sites.js';
import { registerQuotes, migrateQuotes } from './ext-quotes.js';
import { registerDemo, migrateDemo } from './ext-demo.js';
import { registerInvite, migrateInvite } from './ext-invite.js';
import { registerInvoices, migrateInvoices } from './ext-invoices.js';
import { registerToday, portalActions, waNumber } from './ext-today.js';
import { registerWork, migrateWork } from './ext-work.js';
import { registerSync, migrateSync } from './ext-sync.js';
import { registerAutomation, migrateAutomation, EVENT_LABEL } from './ext-automation.js';
import { registerSocial, migrateSocial } from './ext-social.js';
import { registerBooking, migrateBooking } from './ext-booking.js';
registerSites({ route, all, one, q, need, layout, h, badge, fmtDate, csrfField, audit, HttpError, int, STAFF });
registerQuotes({ route, all, one, q, need, layout, h, badge, fmtDate, fmtMoney, csrfField, audit, HttpError, int, nn });
registerInvoices({ route, all, one, q, need, layout, h, badge, fmtDate, fmtMoney, csrfField, audit, HttpError, int, nn });
hooks = registerAutomation({ route, all, one, q, need, layout, h, badge, fmtDate, csrfField, HttpError, int, nn, redirect, send, STAFF, TK_ST, PR_ST, audit, safeEqual, SETUP_TOKEN, APP_URL: process.env.APP_URL });
const crm = registerCrm({ route, all, one, q, need, layout, h, badge, fmtMoney, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, opts });
const freelance = registerFreelance({ route, all, one, q, need, layout, h, badge, fmtDate, fmtMoney, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, opts });
registerRetention({ route, all, one, q, need, layout, h, csrfField, HttpError, redirect, send, audit, fmtDate });
const withTx = async (fn) => { const c = await pool.connect(); try { await c.query('BEGIN'); const r = await fn((t, p) => c.query(t, p)); await c.query('COMMIT'); return r; } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); } };
registerInvite({ route, one, q, need, layout, authPage, h, csrfField, HttpError, int, nn, send, audit, sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false), APP_URL: process.env.APP_URL, hashPassword, validPassword, token, startSession });
const demo = registerDemo({ route, one, all, q, need, layout, h, csrfField, redirect, send, HttpError, audit, withTx, hashPassword });
settingsApi = registerSettings({ route, all, q, need, layout, h, csrfField, redirect, send, audit });
const ops = registerOps({ route, all, need, layout, h, send });
const uygulama = registerUygulama({ route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, audit, fmtDate, APP_URL: process.env.APP_URL });
notify = registerNotify({ route, all, one, q, need, layout, h, csrfField, redirect, send, anlik: uygulama.kisiye });
const todayPage = registerToday({ all, one, h, layout, need, STAFF, csrfField, extraActions: async (a) => [...crmActions(await crm.openLeads(a)), ...packageActions(await freelance.awaitingReview(a)), ...(await flow.todayActions(a)), ...(await ops.todayActions().catch(() => []))] });
registerSync({ route, one, all, q, HttpError, safeEqual, SETUP_TOKEN, onSynced: (a, before) => hooks?.onSiteSync(a, before) });
registerSocial({ route, one, all, q, HttpError, safeEqual, SETUP_TOKEN, send, sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false) });
registerBooking({ route, one, all, q, HttpError, safeEqual, SETUP_TOKEN, send, need, layout, h, csrfField, redirect, audit, sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false) });
const hatirlat = registerHatirlat({ route, one, q, need, h, HttpError, int, redirect, STAFF, fmtDate, APP_URL: process.env.APP_URL });
puan = registerPuan({ hatirlat, route, one, q, need, h, csrfField, HttpError, int, redirect, STAFF, audit, fmtDate, VIA });
marka = registerMarka({ route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, STAFF, audit });
decisions = registerDecisions({ puan, ozet: () => ozet, route, all, one, q, need, layout, authPage, h, badge, fmtDate, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, AP_ST, APP_URL: process.env.APP_URL, cookie, parseCookies,
  sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false) });
const motor = createMotor({ one, all, q, withTx, HttpError });
ai = registerAi({ motor, route, all, one, q, need, layout, h, badge, fmtDate, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, postHook: hooks.postHook, api: hooks.api, apiBody: hooks.body, onResult: (...a) => suggest.onResult(...a) });
registerToplanti({ route, all, one, q, need, layout, h, badge, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, withTx, motor, aiConfig: ai.config });
registerTakvim({ route, all, one, q, need, layout, h, badge, csrfField, HttpError, redirect, send, STAFF, audit, withTx, safeEqual, SETUP_TOKEN, APP_URL: process.env.APP_URL });
registerMetaForm({ route, all, one, q, need, layout, h, badge, csrfField, redirect, send, audit, withTx, safeEqual, SETUP_TOKEN, APP_URL: process.env.APP_URL, sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false) });
ozet = registerOzet({ route, all, one, q, need, layout, h, badge, csrfField, HttpError, int, redirect, send, STAFF, audit, motor, aiConfig: ai.config, hatirlat });
suggest = registerSuggest({ route, all, one, q, need, h, badge, fmtDate, csrfField, HttpError, int, redirect, STAFF, audit, aiDraft: (...a) => ai.draft(...a) });
flow = registerFlow({ route, all, one, q, need, h, badge, fmtDate, csrfField, HttpError, int, redirect, STAFF, audit, TK_ST });
registerIcons({ route });
registerUfuk({ route, all, h, fmtMoney });
registerEposta({ route });
const playbooks = registerPlaybooks({ route, all, one, q, need, layout, h, badge, csrfField, HttpError, int, redirect, send, STAFF, audit, fmtDate });
const gorev = registerGorev({ hatirlat, route, all, one, q, need, layout, h, badge, csrfField, audit, HttpError, int, nn, opts, ROLE, TK_ST, STAFF, redirect, send, withTx, sendMail: (a, m) => hooks ? hooks.sendMail(a, m) : Promise.resolve(false), APP_URL: process.env.APP_URL });
sure = registerSure({ route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, STAFF, audit, fmtDate, fmtMoney, gorevBul: gorev.bul });
const gelisme = registerGelisme({ route, all, one, q, need, h, csrfField, HttpError, int, redirect, STAFF, audit });
registerWork({ sure, route, all, one, q, need, layout, h, badge, fmtDate, csrfField, audit, HttpError, int, nn, opts, ROLE, PR_ST, TK_ST, AP_ST, CS_ST, STAFF, redirect, send, puan, hatirlat, projectExtra: async (ctx, pr) => (await gelisme.projeKarti(ctx, pr)) + (await playbooks.projectCard(ctx, pr)) + (await ai.projectCard(ctx, pr)), flowBanner: (ctx, pr, tasks) => flow.projectBanner(ctx, pr, tasks),
  taskExtra: async (ctx, tk) => (await flow.taskCard(ctx, tk)) + (await ai.taskCard(ctx, tk)) + (await suggest.taskCards(ctx, tk)), decisions, gorev });

migrate().then(() => migrateDemo({ q })).then(() => migrateInvite({ q })).then(() => migrateOps({ q })).then(() => migrateNotify({ q })).then(() => migrateUygulama({ q })).then(() => migrateSites({ q, one })).then(() => migrateQuotes({ q })).then(() => migrateInvoices({ q })).then(() => migrateWork({ q })).then(() => migratePuan({ q })).then(() => migrateMarka({ q })).then(() => migrateHatirlat({ q })).then(() => migrateSync({ q, one })).then(() => migrateAutomation({ q })).then(() => migrateCrm({ q })).then(() => migrateFreelance({ q })).then(() => migrateRetention({ q })).then(() => migratePlaybooks({ q, all })).then((n) => n && console.log(`hizmet kitabı yazıldı: ${n}`)).then(() => migrateDecisions({ q })).then(() => migrateFlow({ q })).then(() => migrateMotor({ q })).then(() => migrateAi({ q })).then(() => migrateSuggest({ q })).then(() => migrateSocial({ q })).then(() => migrateBooking({ q })).then(() => migrateGorev({ q, one })).then(() => migrateGorevPlan({ q, one })).then(() => migrateToplanti({ q })).then(() => migrateTakvim({ q })).then(() => migrateMetaForm({ q })).then(() => migrateOzet({ q })).then(() => migrateSure({ q })).then(() => migrateGelisme({ q })).then(() => loadThemes(all)).then(() => server.listen(PORT, () => console.log(`Arvela OS ${VERSION} :${PORT}`))).catch(e => { console.error('başlatılamadı', e); process.exit(1); });
