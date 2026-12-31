// Arvela Social — yapay zekâ destekli sosyal medya planlama (SaaS). Arvela OS'ten ayrı servis, ayrı veritabanı.
// Çalıştırma: node social/server.mjs (PORT, SOCIAL_DATABASE_URL). Bağımlılık yalnız "pg".
import http from 'node:http';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import { HttpError, token, safeEqual, parseCookies, cookie, readBody, esc } from './lib.mjs';
import { ensureDatabase, migrate, one, all, q } from './db.mjs';
import { CSS, authPage } from './ui.mjs';
import { CLIENT_JS } from './client.mjs';
import { limits } from './plans.mjs';
import { guideKey } from './guide.mjs';
import { flowFor } from './agency-data.mjs';
import { pageTasks } from './tasks-data.mjs';

export const VERSION = '0.20.0';
const PORT = Number(process.env.PORT || 3100);
const SECURE = process.env.NODE_ENV === 'production';
const SESSION_DAYS = 14;
export const ADMINS = String(process.env.SOCIAL_ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);

const routes = [];
let anonHome = null; export const setAnonHome = (fn) => { anonHome = fn; }; // giriş yapmamış ziyaretçiye "/" (tanıtım)
export const route = (method, pattern, fn, { open = false } = {}) => {
  const keys = []; const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return k === 'token' ? '([A-Za-z0-9_-]{20,80})' : k === 'sig' ? '([A-Za-z0-9_-]{16,64})' : k === 'code' ? '([A-Za-z0-9]{4,16})' : k === 'prov' ? '(meta|linkedin)' : '(\\d+)'; }) + '$');
  routes.push({ method, re, keys, fn, open });
};
export const redirect = (res, to, headers = {}) => { res.writeHead(303, { Location: to, ...headers }); res.end(); };
// Metin yanıtlar sıkıştırılır. Sorgulu sayfalar hariç: adresten gelen metin ile oturum anahtarı aynı sıkıştırılmış yanıtta buluşmasın (BREACH)
export const canGzip = (req, type, size) => size > 1400 && /^(text\/|application\/json|image\/svg)/.test(type) && /\bgzip\b/.test(req?.headers['accept-encoding'] || '') && (!/^text\/html/.test(type) || !String(req.url).includes('?'));
export const send = (res, status, html, type = 'text/html; charset=utf-8', extra = {}) => {
  if (typeof html === 'string' && canGzip(res.req, type, html.length)) { html = gzipSync(html, { level: 5 }); extra = { ...extra, 'Content-Encoding': 'gzip' }; }
  res.writeHead(status, { 'Content-Type': type, Vary: 'Accept-Encoding', ...extra }); res.end(html); };
const pack = (text, type) => { const gz = gzipSync(text, { level: 9 }); return (req, res) => { const z = canGzip(req, type, text.length); // içerik ?v= ile değişir; sürümlü adres kalıcı önbelleğe girer
  send(res, 200, z ? gz : Buffer.from(text), type, { 'Cache-Control': /[?&]v=/.test(req.url) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600', ...(z ? { 'Content-Encoding': 'gzip' } : {}) }); }; };
export async function audit(ctx, action, detail = {}) { await q('INSERT INTO audit (workspace_id, user_id, action, detail) VALUES ($1,$2,$3,$4)', [ctx.ws?.id || null, ctx.user?.id || null, action, detail]).catch(() => {}); }
export async function startSession(res, uid, to = '/') {
  const sid = token(); const csrfT = token(16);
  await q(`INSERT INTO sessions (id, user_id, csrf, expires_at) VALUES ($1,$2,$3, now() + interval '${SESSION_DAYS} days')`, [sid, uid, csrfT]);
  await q('UPDATE users SET last_login=now() WHERE id=$1', [uid]);
  redirect(res, to, { 'Set-Cookie': cookie('ss', sid, SESSION_DAYS * 86400, SECURE) });
}
export const endSession = async (ctx, res) => { if (ctx.session) await q('DELETE FROM sessions WHERE id=$1', [ctx.session.id]); redirect(res, '/giris', { 'Set-Cookie': cookie('ss', '', 0, SECURE) }); };
export function need(ctx, ...roles) {
  if (!ctx.user) throw new HttpError(401, 'Giriş gerekli.');
  if (roles.length && !roles.includes(ctx.user.role)) throw new HttpError(403, 'Bu işlem için yetkiniz yok.');
}
// Yazma işlemleri: hesap kullanılabilir olmalı (deneme sürüyor ya da aktif)
export function needUsable(ctx) { if (!ctx.lim?.usable) throw new HttpError(402, 'Hesabınız salt okunur. Devam etmek için Paket sayfasından paket seçin.'); }

async function loadSession(req, ctx) {
  const sid = parseCookies(req).ss; if (!sid) return;
  const s = await one(`SELECT s.id, s.csrf, u.id uid FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.expires_at > now() AND u.active`, [sid]);
  if (!s) return;
  ctx.session = s; ctx.user = await one('SELECT id, workspace_id, email, name, role, platform_admin, ui_size FROM users WHERE id=$1', [s.uid]);
  ctx.ws = await one('SELECT * FROM workspaces WHERE id=$1', [ctx.user.workspace_id]);
  // Platform yöneticisi: ortamdaki SOCIAL_ADMIN_EMAILS ya da veritabanında platform_admin (Yönetim ekranından / Arvela OS köprüsünden verilir)
  const envAdmin = ADMINS.includes(ctx.user.email.toLowerCase());
  ctx.admin = envAdmin || ctx.user.platform_admin === true;
  if (ctx.admin) ctx.user = { ...ctx.user, role: 'owner' }; // yönetici her alanda (kendi alanı dahil) hesap sahibi yetkisiyle çalışır
  // Arvela yöneticisinin çalışma alanı ajans hesabıdır: deneme süresi dolunca müşteri onay/DNA bağlantıları, otomatik paylaşım ve pilot durmasın
  // Yapay zekâ veri işleme onayını yönetici kendi ajans hesabı adına verir (ajans katmanı zaten Anthropic'e gönderiyor; gönderi düzeyi araçlar da açılsın)
  // Yalnız ortamdaki yöneticinin alanı kalıcı yükseltilir; veritabanında yönetici yapılan müşterinin alanı ve paketi değişmez
  if (envAdmin && (ctx.ws.plan !== 'agency' || ctx.ws.status !== 'aktif' || ctx.ws.paid_until || !ctx.ws.ai_consent_at)) ctx.ws = await one(`UPDATE workspaces SET plan='agency', status='aktif', paid_until=NULL, ai_consent_at=COALESCE(ai_consent_at, now()), ai_consent_by=COALESCE(ai_consent_by, $2) WHERE id=$1 RETURNING *`, [ctx.ws.id, ctx.user.id]);
  // Yönetici başka bir çalışma alanına geçtiyse (Yönetim → "Bu alana geç") o alanı hesap sahibi yetkisiyle yönetir
  const sw = ctx.admin ? Number(parseCookies(req).sw) : 0;
  if (sw && sw !== ctx.ws.id) { const o = await one('SELECT * FROM workspaces WHERE id=$1', [sw]); if (o) { ctx.home = ctx.ws; ctx.ws = o; } }
  ctx.lim = limits(ctx.ws);
  // Ajans (0.5): Arvela yöneticileri müşteri markalarını kendi çalışma alanında yönetir; paket sınırları uygulanmaz
  if (ctx.admin) ctx.lim = { ...ctx.lim, brands: Math.max(ctx.lim.brands, 200), users: Math.max(ctx.lim.users, 50), accounts: Math.max(ctx.lim.accounts, 500), postsPerMonth: Math.max(ctx.lim.postsPerMonth, 3000),
    aiPerMonth: Math.max(ctx.lim.aiPerMonth, 5000), aiImages: true, aiImagesPerMonth: Math.max(ctx.lim.aiImagesPerMonth, 600), approvals: true, clientLinks: true, automation: true, usable: true };
  ctx.brands = await all('SELECT id, name, sector, colors, font, logo_id FROM brands WHERE workspace_id=$1 ORDER BY id', [ctx.ws.id]);
  const pick = Number(parseCookies(req).sb);
  ctx.brand = ctx.brands.find(b => b.id === pick) || ctx.brands[0] || null;
}

// Yazı tipleri (ajans sitesiyle ortak dosyalar) ve tanıtım/giriş fotoğrafları: açılışta belleğe alınır, yalnız bu adlar sunulur
const files = (dir, re) => { const u = new URL(dir, import.meta.url); return Object.fromEntries(fs.readdirSync(u).filter(f => re.test(f)).map(f => [f, fs.readFileSync(new URL(f, u))])); };
const STATIC = { font: [files('../web/assets/', /\.woff$/), 'font/woff'], gorsel: [files('./assets/', /\.webp$/), 'image/webp'] };
const FAVICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14.08" fill="#0B0D12"/><path d="M41.53 15.77 37.53 33.29 25.06 33.29Z" fill="#E2BE7A"/><path d="M20.88 23.94 32.29 51.17 43.12 12.83" fill="none" stroke="#fff" stroke-width="5.18" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const sendCss = pack(CSS, 'text/css; charset=utf-8'), sendJs = pack(CLIENT_JS, 'text/javascript; charset=utf-8');
const SECURITY = { 'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://www.facebook.com https://www.linkedin.com https://www.tiktok.com https://www.pinterest.com https://www.canva.com https://accounts.google.com", // OAuth: bağla formu platformun izin sayfasına yönlenir; form-action yönlendirmeyi de denetler
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' };

export const server = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  const url = new URL(req.url, 'http://x'); const ctx = { req, url };
  try {
    if (url.pathname === '/healthz') return send(res, 200, JSON.stringify({ ok: true, version: VERSION }), 'application/json');
    if (url.pathname === '/app.css') return sendCss(req, res);
    if (url.pathname === '/app.js') return sendJs(req, res);
    if (url.pathname === '/favicon.svg') return send(res, 200, FAVICON, 'image/svg+xml', { 'Cache-Control': 'public, max-age=86400' });
    const st = /^\/(font|gorsel)\/([a-z0-9-]+\.\w+)$/.exec(url.pathname); const file = st && Object.hasOwn(STATIC[st[1]][0], st[2]) && STATIC[st[1]][0][st[2]];
    if (file) return send(res, 200, file, STATIC[st[1]][1], { 'Cache-Control': 'public, max-age=31536000, immutable' });
    await loadSession(req, ctx);
    if (req.method === 'POST') {
      ctx.body = await readBody(req, url.pathname === '/istem/zip' || url.pathname === '/marka-kurulum' || /^\/d\/[\w-]+\/gorsel$/.test(url.pathname) ? 42 * 1024 * 1024 : undefined); ctx.files = ctx.body.__files || []; delete ctx.body.__files;
      const r = routes.find(x => x.method === 'POST' && x.re.test(url.pathname));
      if (r?.open) { const o = req.headers.origin; const host = req.headers['x-forwarded-host'] || req.headers.host; if (o && host && new URL(o).host !== host) throw new HttpError(403, 'Geçersiz istek kaynağı.'); }
      else if (!ctx.session || !safeEqual(ctx.body.csrf || req.headers['x-csrf'] || '', ctx.session.csrf)) throw new HttpError(403, 'Oturum doğrulanamadı. Sayfayı yenileyip tekrar deneyin.');
    }
    if (req.method === 'GET' && url.pathname === '/' && !ctx.user && anonHome) return send(res, 200, await anonHome(), 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
    for (const r of routes) {
      if (r.method !== req.method) continue; const m = url.pathname.match(r.re); if (!m) continue;
      if (!r.open && !ctx.user) return redirect(res, '/giris');
      if (req.method === 'GET' && ctx.user && ctx.brand && guideKey(url.pathname) && !url.searchParams.has('parca')) ctx.flow = await flowFor(ctx).catch(e => { console.error('akış', e.message); return null; });
      if (req.method === 'GET' && ctx.user && guideKey(url.pathname) && !/\/(panel|uyari)$/.test(url.pathname) && !url.searchParams.has('parca')) ctx.tasks = await pageTasks(ctx).catch(e => { console.error('görevler', e.message); return null; });
      return await r.fn(ctx, res, Object.fromEntries(r.keys.map((k, i) => [k, m[i + 1]])));
    }
    throw new HttpError(404, 'Sayfa bulunamadı.');
  } catch (e) {
    const st = e instanceof HttpError ? e.status : 500; if (st === 500) console.error(e);
    if (res.headersSent) return res.end();
    if (req.headers.accept?.includes('application/json')) return send(res, st, JSON.stringify({ error: st === 500 ? 'Beklenmeyen bir hata oluştu.' : e.message }), 'application/json');
    send(res, st, authPage('Hata', `<h1>${st === 404 ? 'Bulunamadı' : 'Bir sorun var'}</h1><div class="err">${esc(st === 500 ? 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.' : e.message)}</div><a class="btn ghost" href="/">Ana sayfa</a>`));
  }
});

// Rotaları yükle ve başlat
const mods = ['./auth.mjs', './iki-adim.mjs', './brands.mjs', './posts.mjs', './media.mjs', './team.mjs', './billing.mjs', './admin.mjs', './ai.mjs', './approve.mjs', './notify.mjs', './report.mjs', './landing.mjs', './channels.mjs', './analytics.mjs', './automation.mjs', './legal.mjs', './agency.mjs', './connect.mjs', './catalog.mjs', './setup.mjs', './studio.mjs', './tasks.mjs', './baglanti.mjs', './pano.mjs'];
export async function start() {
  await ensureDatabase(); await migrate();
  for (const m of mods) (await import(m)).register();
  if (process.env.SOCIAL_REMINDERS !== '0') (await import('./notify.mjs')).startReminders();
  if (process.env.SOCIAL_PUBLISHER !== '0') (await import('./publisher.mjs')).startPublisher();
  if (process.env.SOCIAL_AUTOPILOT !== '0') (await import('./agency-run.mjs')).startAutopilot();
  if (process.env.SOCIAL_CATALOG !== '0') (await import('./catalog.mjs')).startCatalog();
  await (await import('./resume.mjs')).resumeJobs().catch(e => console.error('yarım kalan işler:', e.message));
  server.listen(PORT, () => console.log(`Arvela Social ${VERSION} :${PORT}`));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) start().catch(e => { console.error('başlatılamadı', e); process.exit(1); });
