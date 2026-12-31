// Arvela Social — Canva ve Google Drive bağlantıları (ajans çalışma alanı düzeyinde, OAuth; anahtarlar şifreli saklanır).
// Canva Connect API: gönderi görselini Canva'da tasarıma çevirir, bitmiş tasarımı PNG olarak geri alır.
// Google Drive: klasördeki görselleri medyaya/gönderilere alır; ayın gönderilerini (görsel + metin) Drive klasörüne yedekler.
import crypto from 'node:crypto';
import { route, send, redirect, audit, need } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf, badge } from './ui.mjs';
import { esc, nn, int, clip, sha, token, HttpError, fmtDateTime } from './lib.mjs';
import { FORMATS } from './plans.mjs';
import { sealJson, openJson, vaultReady } from './vault.mjs';
import { saveImage } from './media.mjs';
import { postIdFromName } from './agents-core.mjs';
import { mediaChanged, byUser } from './approval.mjs';

const BASE = () => (process.env.SOCIAL_URL || 'https://social.arveladigital.com').replace(/\/$/, '');
export const PROV = {
  canva: { name: 'Canva', id: 'SOCIAL_CANVA_CLIENT_ID', secret: 'SOCIAL_CANVA_CLIENT_SECRET', console: 'https://www.canva.com/developers/integrations',
    scopes: 'asset:read asset:write design:content:read design:content:write design:meta:read profile:read' },
  google: { name: 'Google Drive', id: 'SOCIAL_GOOGLE_CLIENT_ID', secret: 'SOCIAL_GOOGLE_CLIENT_SECRET', console: 'https://console.cloud.google.com/apis/credentials',
    scopes: 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/drive.file' },
};
export const configured = (p) => !!(process.env[PROV[p].id] && process.env[PROV[p].secret]) && vaultReady();
export const redirectUri = (p) => `${BASE()}/baglantilar/${p}/donus`;
const b64url = (b) => Buffer.from(b).toString('base64url');
export const pkce = (verifier) => b64url(crypto.createHash('sha256').update(verifier).digest());
const needConn = (ctx) => { need(ctx); if (!ctx.admin && ctx.user.role !== 'owner') throw new HttpError(403, 'Bu işlem için yetkiniz yok.'); };

async function http(url, opts = {}, what = 'Servis') {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.timeout || 60_000) });
  const ct = r.headers.get('content-type') || ''; const body = ct.includes('json') ? await r.json().catch(() => ({})) : opts.raw ? Buffer.from(await r.arrayBuffer()) : await r.text();
  if (!r.ok) { console.error(what, r.status, typeof body === 'object' && !Buffer.isBuffer(body) ? (body.error?.code || body.code || body.error) : ''); throw new HttpError(502, `${what} isteği başarısız (${r.status}). Bağlantıyı yenilemeyi deneyin.`); }
  return body;
}
async function tokenRequest(p, params) {
  const P = PROV[p]; const id = process.env[P.id], secret = process.env[P.secret];
  if (p === 'canva') return http('https://api.canva.com/rest/v1/oauth/token', { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) }, 'Canva');
  return http('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...params, client_id: id, client_secret: secret }) }, 'Google');
}
// Geçerli erişim anahtarı (süresi dolmuşsa yeniler)
export async function accessToken(wsId, p) {
  const row = await one('SELECT * FROM integrations WHERE workspace_id=$1 AND provider=$2', [wsId, p]); if (!row) throw new HttpError(400, `${PROV[p].name} bağlı değil. Bağlantılar sayfasından bağlayın.`);
  const tok = openJson(row.token_enc); if (!tok?.access) throw new HttpError(400, `${PROV[p].name} bağlantısı okunamadı; yeniden bağlayın.`);
  if (row.expires_at && new Date(row.expires_at) > new Date(Date.now() + 60_000)) return tok.access;
  if (!tok.refresh) throw new HttpError(400, `${PROV[p].name} oturumu sona erdi; yeniden bağlayın.`);
  const j = await tokenRequest(p, { grant_type: 'refresh_token', refresh_token: tok.refresh });
  await q('UPDATE integrations SET token_enc=$1, expires_at=$2 WHERE id=$3', [sealJson({ access: j.access_token, refresh: j.refresh_token || tok.refresh }), new Date(Date.now() + (j.expires_in || 3600) * 1000), row.id]);
  return j.access_token;
}

// ---------- Canva ----------
const canva = (wsId) => ({
  async call(path, opts = {}) { const t = await accessToken(wsId, 'canva'); return http(`https://api.canva.com/rest/v1${path}`, { ...opts, headers: { Authorization: `Bearer ${t}`, ...(opts.headers || {}) } }, 'Canva'); },
  async waitJob(path, key) { for (let i = 0; i < 30; i++) { const j = await this.call(path); const job = j.job || j; if (job.status === 'success') return job; if (job.status === 'failed') throw new HttpError(502, `Canva işi tamamlanamadı: ${job.error?.message || job.error?.code || ''}`); await new Promise(r => setTimeout(r, 1500)); } throw new HttpError(504, 'Canva yanıtı gecikti; biraz sonra tekrar deneyin.'); },
  async upload(buf, name) {
    const j = await this.call('/asset-uploads', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'Asset-Upload-Metadata': JSON.stringify({ name_base64: Buffer.from(String(name).slice(0, 50)).toString('base64') }) }, body: buf, timeout: 120_000 });
    const job = j.job?.status === 'success' ? j.job : await this.waitJob(`/asset-uploads/${encodeURIComponent(j.job.id)}`); return job.asset.id;
  },
});
export async function canvaPanel(ctx, p) {
  if (!configured('canva') || ctx.user.role === 'approver' || p.status === 'paylasildi') return '';
  const row = await one('SELECT account FROM integrations WHERE workspace_id=$1 AND provider=$2', [ctx.ws.id, 'canva']); const f = csrf(ctx);
  if (!row) return `<section class="card"><h2>Canva</h2><p class="muted">Gönderiyi Canva'da tasarlamak için <a href="/baglantilar">Canva'yı bağlayın</a>.</p></section>`;
  return `<section class="card" id="canva"><h2>Canva</h2><p class="muted" style="margin:0">${p.canva_design ? 'Bu gönderinin Canva tasarımı var. Düzenleyip bitirdikten sonra görseli geri alın.' : 'Gönderinin ilk görseliyle (yoksa boş tuvalle) gönderi boyutunda Canva tasarımı açılır.'}</p>
<div class="row"><form method="post" action="/gonderi/${p.id}/canva" data-busy="Canva hazırlanıyor…">${f}<button class="gold">${p.canva_design ? "Canva'da aç" : "Canva'da tasarla"}</button></form>
${p.canva_design ? `<form method="post" action="/gonderi/${p.id}/canva-al" data-busy="Canva'dan alınıyor…">${f}<button class="ghost">Tasarımı görsel olarak al</button></form>` : ''}</div></section>`;
}

// ---------- Google Drive ----------
const drive = (wsId) => ({
  async call(url, opts = {}) { const t = await accessToken(wsId, 'google'); return http(url.startsWith('http') ? url : `https://www.googleapis.com/drive/v3${url}`, { ...opts, headers: { Authorization: `Bearer ${t}`, ...(opts.headers || {}) } }, 'Google Drive'); },
  async folder(name, parent = null) {
    const qy = `name='${name.replace(/['\\]/g, ' ')}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parent ? ` and '${parent}' in parents` : ''}`;
    const f = await this.call(`/files?q=${encodeURIComponent(qy)}&fields=files(id,name)&pageSize=1`); if (f.files?.[0]) return f.files[0].id;
    return (await this.call('/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) })).id;
  },
  async upload(name, mime, data, parent) {
    const bd = 'arvela' + token(8); const meta = JSON.stringify({ name, parents: [parent] });
    const body = Buffer.concat([Buffer.from(`--${bd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${bd}\r\nContent-Type: ${mime}\r\n\r\n`), data, Buffer.from(`\r\n--${bd}--`)]);
    return this.call('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${bd}` }, body, timeout: 120_000 });
  },
});
export const folderIdFrom = (s) => { const t = String(s || '').trim(); const m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(t) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(t) || /^([A-Za-z0-9_-]{10,})$/.exec(t); return m ? m[1] : null; };

export function register() {
  route('GET', '/baglantilar', async (ctx, res) => {
    needConn(ctx); const f = csrf(ctx); const rows = await all('SELECT provider, account, created_at, expires_at FROM integrations WHERE workspace_id=$1', [ctx.ws.id]);
    const flash = ctx.url.searchParams.get('ok'); const err = ctx.url.searchParams.get('hata');
    const card = (p, desc, actions) => { const P = PROV[p]; const r = rows.find(x => x.provider === p);
      return `<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><h2>${P.name}</h2>${r ? badge('Bağlı', 'ok') : configured(p) ? badge('Bağlı değil') : badge('Kurulum gerekli', 'warn')}</div><p class="muted" style="margin:0">${desc}</p>
${!configured(p) ? `<div class="note">Bağlanmak için ${P.name} geliştirici konsolunda (<a href="${P.console}" target="_blank" rel="noopener">${esc(P.console.replace('https://', ''))}</a>) bir uygulama açıp yönlendirme adresine <code>${esc(redirectUri(p))}</code> ekleyin; anahtarları sunucu ortamına <code>${P.id}</code> ve <code>${P.secret}</code> olarak girin.</div>`
  : r ? `<p style="margin:0">${esc(r.account || 'Hesap')} · ${fmtDateTime(r.created_at)}</p>${actions}<form method="post" action="/baglantilar/${p}/kaldir">${f}<button class="danger" data-confirm="${P.name} bağlantısı kaldırılsın mı?">Bağlantıyı kaldır</button></form>`
  : `<form method="post" action="/baglantilar/${p}/baglan">${f}<button class="gold">${P.name} hesabını bağla</button></form>`}</section>`; };
    send(res, 200, layout(ctx, 'Canva ve Drive', `<div class="page-head"><div><h1>Canva ve Google Drive</h1><p>İçerik üretimini ajansın kullandığı araçlara bağlayın</p></div></div>
${flash ? `<div class="flash">${esc(flash)}</div>` : ''}${err ? `<div class="err">${esc(err)}</div>` : ''}
<div class="grid2">${card('canva', 'Gönderi düzenleyicisinde "Canva\'da tasarla": görsel gönderi boyutunda Canva tasarımı olur; bitince PNG olarak geri alınır ve gönderiye eklenir.', '<p class="muted" style="margin:0">Gönderi sayfalarındaki Canva kutusunu kullanın.</p>')}
${card('google', 'Drive klasöründen görselleri medyaya ya da (P123-1.png gibi adlarla) doğrudan gönderilere alın; ayın gönderilerini görsel ve metinleriyle Drive\'a yedekleyin.', ctx.brand ? `<form method="post" action="/baglantilar/google/al" class="row" data-busy="Drive'dan alınıyor…">${f}<label style="flex:1">Drive klasör bağlantısı<input name="folder" required placeholder="https://drive.google.com/drive/folders/…"></label><button class="ghost">${esc(ctx.brand.name)} için içe al</button></form>
<form method="post" action="/baglantilar/google/gonder" class="row" data-busy="Drive'a yükleniyor…">${f}<label>Ay<input type="month" name="ay" value="${new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 7)}"></label><button class="ghost">Gönderileri Drive'a yedekle</button></form>` : '')}</div>`, '/baglantilar'));
  });
  for (const p of Object.keys(PROV)) {
    route('POST', `/baglantilar/${p}/baglan`, async (ctx, res) => {
      needConn(ctx); if (!configured(p)) throw new HttpError(503, `${PROV[p].name} bağlantısı için sunucu anahtarları tanımlı değil.`); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka oluşturun.');
      const st = token(24); const verifier = token(48);
      await q('INSERT INTO oauth_states (token_hash, workspace_id, brand_id, user_id, provider, payload_enc) VALUES ($1,$2,$3,$4,$5,$6)', [sha(st), ctx.ws.id, ctx.brand.id, ctx.user.id, p, sealJson({ verifier })]);
      const u = p === 'canva'
        ? `https://www.canva.com/api/oauth/authorize?${new URLSearchParams({ code_challenge: pkce(verifier), code_challenge_method: 's256', scope: PROV.canva.scopes, response_type: 'code', client_id: process.env[PROV.canva.id], state: st, redirect_uri: redirectUri('canva') })}`
        : `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: process.env[PROV.google.id], redirect_uri: redirectUri('google'), response_type: 'code', scope: PROV.google.scopes, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state: st })}`;
      redirect(res, u);
    });
    route('GET', `/baglantilar/${p}/donus`, async (ctx, res) => {
      needConn(ctx); const sp = ctx.url.searchParams; const st = sp.get('state');
      if (sp.get('error')) return redirect(res, `/baglantilar?hata=${encodeURIComponent(`${PROV[p].name} izni verilmedi.`)}`);
      const row = st ? await one(`SELECT * FROM oauth_states WHERE token_hash=$1 AND provider=$2 AND user_id=$3 AND used_at IS NULL AND created_at > now() - interval '30 minutes'`, [sha(st), p, ctx.user.id]) : null;
      if (!row) throw new HttpError(400, 'Bağlantı isteğinin süresi doldu; tekrar deneyin.');
      await q('UPDATE oauth_states SET used_at=now(), payload_enc=NULL WHERE id=$1', [row.id]);
      const { verifier } = openJson(row.payload_enc) || {};
      const j = await tokenRequest(p, p === 'canva' ? { grant_type: 'authorization_code', code: sp.get('code') || '', code_verifier: verifier || '', redirect_uri: redirectUri(p) } : { grant_type: 'authorization_code', code: sp.get('code') || '', redirect_uri: redirectUri(p) });
      let account = null;
      try { account = p === 'canva' ? (await http('https://api.canva.com/rest/v1/users/me/profile', { headers: { Authorization: `Bearer ${j.access_token}` } }, 'Canva')).profile?.display_name
        : (await http('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)', { headers: { Authorization: `Bearer ${j.access_token}` } }, 'Google Drive')).user?.displayName; } catch { /* hesap adı isteğe bağlı */ }
      await q(`INSERT INTO integrations (workspace_id, provider, account, token_enc, expires_at, connected_by) VALUES ($1,$2,$3,$4,$5,$6)
        ON CONFLICT (workspace_id, provider) DO UPDATE SET account=$3, token_enc=$4, expires_at=$5, connected_by=$6, created_at=now()`, [row.workspace_id, p, clip(account, 120), sealJson({ access: j.access_token, refresh: j.refresh_token }), new Date(Date.now() + (j.expires_in || 3600) * 1000), ctx.user.id]);
      await audit(ctx, 'integration.connect', { provider: p }); redirect(res, `/baglantilar?ok=${encodeURIComponent(`${PROV[p].name} bağlandı.`)}`);
    });
    route('POST', `/baglantilar/${p}/kaldir`, async (ctx, res) => { needConn(ctx); await q('DELETE FROM integrations WHERE workspace_id=$1 AND provider=$2', [ctx.ws.id, p]); await audit(ctx, 'integration.remove', { provider: p }); redirect(res, '/baglantilar'); });
  }

  // Canva: gönderiyi tasarıma çevir / tasarımı geri al
  const postOf = async (ctx, id) => { need(ctx, 'owner', 'editor'); const p = await one('SELECT * FROM posts WHERE id=$1 AND workspace_id=$2', [int(id), ctx.ws.id]); if (!p) throw new HttpError(404, 'Gönderi bulunamadı.'); return p; };
  route('POST', '/gonderi/:id/canva', async (ctx, res, pr) => {
    const p = await postOf(ctx, pr.id); const c = canva(ctx.ws.id);
    if (p.canva_design) { const d = await c.call(`/designs/${encodeURIComponent(p.canva_design)}`).catch(() => null); if (d?.design?.urls?.edit_url) return redirect(res, d.design.urls.edit_url); }
    const F = FORMATS[p.format] || FORMATS.kare; let assetId = null;
    if (p.media_ids?.[0]) { const m = await one('SELECT bytes, name FROM media WHERE id=$1 AND workspace_id=$2', [p.media_ids[0], ctx.ws.id]); if (m) assetId = await c.upload(m.bytes, m.name || `P${p.id}`); }
    const d = await c.call('/designs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design_type: { type: 'custom', width: F.w, height: F.h }, ...(assetId ? { asset_id: assetId } : {}), title: clip(`P${p.id} · ${p.title || 'Arvela Social'}`, 200) }) });
    await q('UPDATE posts SET canva_design=$1 WHERE id=$2', [d.design.id, p.id]); await audit(ctx, 'canva.design', { post: p.id });
    redirect(res, d.design.urls?.edit_url || `/gonderi/${p.id}#canva`);
  });
  route('POST', '/gonderi/:id/canva-al', async (ctx, res, pr) => {
    const p = await postOf(ctx, pr.id); if (!p.canva_design) throw new HttpError(400, 'Bu gönderinin Canva tasarımı yok.'); const c = canva(ctx.ws.id);
    const j = await c.call('/exports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design_id: p.canva_design, format: { type: 'png' } }) });
    const job = j.job?.status === 'success' ? j.job : await c.waitJob(`/exports/${encodeURIComponent(j.job.id)}`);
    const url = job.urls?.[0]; if (!url) throw new HttpError(502, 'Canva dışa aktarım adresi vermedi.');
    const buf = await http(url, { raw: true, timeout: 120_000 }, 'Canva indirme');
    const m = await saveImage(ctx, buf, `P${p.id}-canva.png`, 'upload', p.brand_id);
    await q('UPDATE posts SET media_ids = array_prepend($1::int, media_ids), updated_at=now() WHERE id=$2', [m.id, p.id]); await mediaChanged(p.id, byUser(ctx)); await audit(ctx, 'canva.export', { post: p.id });
    redirect(res, `/gonderi/${p.id}`);
  });

  // Google Drive: içe al / yedekle
  route('POST', '/baglantilar/google/al', async (ctx, res) => {
    needConn(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.'); const fid = folderIdFrom(ctx.body.folder); if (!fid) throw new HttpError(400, 'Drive klasör bağlantısı geçersiz.');
    const d = drive(ctx.ws.id); const list = await d.call(`/files?q=${encodeURIComponent(`'${fid}' in parents and trashed=false and (mimeType contains 'image/' or mimeType='text/plain')`)}&fields=files(id,name,mimeType,size)&pageSize=60&supportsAllDrives=true&includeItemsFromAllDrives=true`);
    let attached = 0, library = 0, skipped = 0;
    for (const file of list.files || []) {
      if (Number(file.size || 0) > 8 * 1024 * 1024) { skipped++; continue; }
      const pid = postIdFromName(file.name); const post = pid ? await one('SELECT id, caption FROM posts WHERE id=$1 AND brand_id=$2', [pid, ctx.brand.id]) : null;
      const buf = await d.call(`/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`, { raw: true, timeout: 120_000 }).catch(() => null); if (!buf || !Buffer.isBuffer(buf)) { skipped++; continue; }
      if (file.mimeType === 'text/plain') { if (post && !String(post.caption || '').trim()) { await q('UPDATE posts SET caption=$1, updated_at=now() WHERE id=$2', [buf.toString('utf8').slice(0, 5000), post.id]); attached++; } else skipped++; continue; }
      try { const m = await saveImage(ctx, buf, file.name, 'upload', ctx.brand.id); if (post) { await q('UPDATE posts SET media_ids = array_append(media_ids, $1::int), updated_at=now() WHERE id=$2', [m.id, post.id]); await mediaChanged(post.id, byUser(ctx)); attached++; } else library++; } catch { skipped++; }
    }
    await audit(ctx, 'drive.import', { attached, library, skipped });
    redirect(res, `/baglantilar?ok=${encodeURIComponent(`Drive: ${attached} dosya gönderilere eklendi, ${library} dosya medya kütüphanesine alındı${skipped ? `, ${skipped} dosya atlandı` : ''}.`)}`);
  });
  route('POST', '/baglantilar/google/gonder', async (ctx, res) => {
    needConn(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.'); const month = /^\d{4}-\d{2}$/.test(ctx.body.ay || '') ? ctx.body.ay : null; if (!month) throw new HttpError(400, 'Ay geçersiz.');
    const posts = await all(`SELECT id, title, caption, hashtags, scheduled_at, status, media_ids FROM posts WHERE brand_id=$1 AND status<>'iptal' AND to_char(scheduled_at AT TIME ZONE 'Europe/Istanbul','YYYY-MM')=$2 ORDER BY scheduled_at`, [ctx.brand.id, month]);
    if (!posts.length) throw new HttpError(400, 'Bu ay gönderi yok.');
    const d = drive(ctx.ws.id); const root = await d.folder('Arvela Social'); const bf = await d.folder(ctx.brand.name.slice(0, 80), root); const mf = await d.folder(month, bf);
    let n = 0; const csv = ['id;tarih;durum;baslik;metin;etiketler'];
    for (const p of posts) {
      csv.push([p.id, fmtDateTime(p.scheduled_at), p.status, p.title, p.caption, p.hashtags].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'));
      for (const [i, mid] of (p.media_ids || []).slice(0, 10).entries()) { const m = await one('SELECT mime, bytes FROM media WHERE id=$1 AND workspace_id=$2', [mid, ctx.ws.id]); if (!m) continue; await d.upload(`P${p.id}-${i + 1}.${m.mime.split('/')[1].replace('jpeg', 'jpg')}`, m.mime, m.bytes, mf); n++; }
    }
    await d.upload(`gonderiler-${month}.csv`, 'text/csv', Buffer.from('\uFEFF' + csv.join('\n')), mf);
    await audit(ctx, 'drive.export', { month, posts: posts.length, files: n });
    redirect(res, `/baglantilar?ok=${encodeURIComponent(`Drive'a yüklendi: Arvela Social/${ctx.brand.name}/${month} · ${posts.length} gönderi, ${n} görsel ve metin tablosu.`)}`);
  });
}
