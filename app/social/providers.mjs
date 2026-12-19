// Arvela Social — kanal sağlayıcıları: Meta (Facebook sayfası + Instagram işletme), LinkedIn (kişisel profil, onaylıysa şirket sayfası),
// TikTok (fotoğraf gönderisi) ve Pinterest (pano başına pin).
// Adresler ortam değişkeniyle değiştirilebilir (testlerde sahte sunucu kullanılır). Sürümler: META_GRAPH_VERSION, LINKEDIN_VERSION.
const env = (k, d) => process.env[k] || d;
const GRAPH = () => env('META_GRAPH_URL', 'https://graph.facebook.com').replace(/\/$/, '');
const META_WWW = () => env('META_OAUTH_URL', 'https://www.facebook.com').replace(/\/$/, '');
const GV = () => env('META_GRAPH_VERSION', 'v26.0');
const LI_API = () => env('LINKEDIN_API_URL', 'https://api.linkedin.com').replace(/\/$/, '');
const LI_WWW = () => env('LINKEDIN_OAUTH_URL', 'https://www.linkedin.com').replace(/\/$/, '');
const LIV = () => env('LINKEDIN_VERSION', '202609');
const base = () => String(process.env.SOCIAL_URL || 'https://social.arveladigital.com').replace(/\/$/, '');
export const redirectUri = (prov) => `${base()}/kanallar/${prov}/donus`;

export const META_SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'business_management', 'instagram_basic', 'instagram_content_publish', 'instagram_manage_insights', 'read_insights'];
export const LI_SCOPES = () => ['openid', 'profile', 'w_member_social', ...(process.env.LINKEDIN_ORG === '1' ? ['w_organization_social', 'r_organization_social', 'rw_organization_admin'] : [])];
export const PROVIDERS = {
  meta: { name: 'Instagram + Facebook', ready: () => !!(process.env.META_APP_ID && process.env.META_APP_SECRET) },
  linkedin: { name: 'LinkedIn', ready: () => !!(process.env.LINKEDIN_CLIENT_ID && process.env.LINKEDIN_CLIENT_SECRET) },
  tiktok: { name: 'TikTok', ready: () => !!(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET) },
  pinterest: { name: 'Pinterest', ready: () => !!(process.env.PINTEREST_APP_ID && process.env.PINTEREST_APP_SECRET) },
};
// Hesap türü → platform anahtarı (plans.PLATFORMS)
export const KIND_PLATFORM = { fb_page: 'facebook', ig_business: 'instagram', li_person: 'linkedin', li_org: 'linkedin', tt_user: 'tiktok', pin_board: 'pinterest' };
// Hesap türü → sağlayıcı anahtarı
export const KIND_PROV = { fb_page: 'meta', ig_business: 'meta', li_person: 'linkedin', li_org: 'linkedin', tt_user: 'tiktok', pin_board: 'pinterest' };

export class ProviderError extends Error {
  constructor(msg, { auth = false, retry = true, code } = {}) { super(msg); this.auth = auth; this.retry = retry; this.code = code; }
}
async function call(url, opts = {}) {
  let r; try { r = await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.timeout || 60_000) }); } catch (e) { throw new ProviderError('Platforma ulaşılamadı: ' + e.message); }
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : {}; } catch { j = { raw: text.slice(0, 300) }; }
  return { r, j };
}
const form = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, typeof v === 'object' ? JSON.stringify(v) : String(v)]));

// ---------------- Meta ----------------
function metaErr(j, status) {
  const e = j?.error || {}; const code = e.code; const msg = e.error_user_msg || e.message || `Meta hatası (${status})`;
  const auth = code === 190 || code === 102 || e.type === 'OAuthException' && /session|expired|token/i.test(e.message || '');
  const perm = code === 10 || code === 200 || (code >= 200 && code < 300);
  const rate = code === 4 || code === 17 || code === 32 || code === 613 || status === 429;
  return new ProviderError(perm ? `İzin eksik: ${msg}` : msg, { auth, retry: !auth && !perm && (rate || status >= 500 || code === 2 || code === 1), code });
}
async function graph(method, path, params = {}, token) {
  const u = new URL(`${GRAPH()}/${GV()}/${path.replace(/^\//, '')}`);
  const p = { ...params, ...(token ? { access_token: token } : {}) };
  const opts = { method };
  if (method === 'GET') for (const [k, v] of Object.entries(p)) u.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : v);
  else { opts.body = form(p); opts.headers = { 'content-type': 'application/x-www-form-urlencoded' }; }
  const { r, j } = await call(u, opts); if (!r.ok || j?.error) throw metaErr(j, r.status); return j;
}
export const meta = {
  authUrl(state) {
    const u = new URL(`${META_WWW()}/${GV()}/dialog/oauth`);
    // İşletme türü uygulamalarda (Facebook Login for Business) izinler yapılandırmadan gelir: scope yerine config_id
    const cfg = process.env.META_CONFIG_ID ? { config_id: process.env.META_CONFIG_ID } : { scope: META_SCOPES.join(',') };
    u.search = form({ client_id: process.env.META_APP_ID, redirect_uri: redirectUri('meta'), state, response_type: 'code', ...cfg }).toString(); return u.toString();
  },
  // Kod → uzun ömürlü kullanıcı anahtarı → sayfalar (+ bağlı Instagram işletme hesapları)
  async connect(code) {
    const short = await graph('GET', 'oauth/access_token', { client_id: process.env.META_APP_ID, client_secret: process.env.META_APP_SECRET, redirect_uri: redirectUri('meta'), code });
    const long = await graph('GET', 'oauth/access_token', { grant_type: 'fb_exchange_token', client_id: process.env.META_APP_ID, client_secret: process.env.META_APP_SECRET, fb_exchange_token: short.access_token });
    const pages = await graph('GET', 'me/accounts', { fields: 'id,name,access_token,picture{url},followers_count,instagram_business_account{id,username,name,profile_picture_url,followers_count}', limit: 100 }, long.access_token);
    const out = [];
    for (const pg of pages.data || []) {
      out.push({ kind: 'fb_page', external_id: pg.id, name: pg.name, handle: pg.name, avatar: pg.picture?.data?.url || null, token: pg.access_token, followers: pg.followers_count ?? null, expires: null });
      const ig = pg.instagram_business_account;
      if (ig?.id) out.push({ kind: 'ig_business', external_id: ig.id, name: ig.name || ig.username, handle: ig.username ? '@' + ig.username : ig.id, avatar: ig.profile_picture_url || null, token: pg.access_token, followers: ig.followers_count ?? null, expires: null, page_id: pg.id });
    }
    return out;
  },
  async publish(acc, token, post, media) {
    const text = post.text;
    if (acc.kind === 'fb_page') {
      let id;
      if (!media.length) id = (await graph('POST', `${acc.external_id}/feed`, { message: text }, token)).id;
      else if (media.length === 1) { const r = await graph('POST', `${acc.external_id}/photos`, { url: media[0].url, message: text }, token); id = r.post_id || r.id; }
      else {
        const ids = []; for (const m of media.slice(0, 10)) ids.push((await graph('POST', `${acc.external_id}/photos`, { url: m.url, published: 'false' }, token)).id);
        id = (await graph('POST', `${acc.external_id}/feed`, { message: text, attached_media: ids.map(x => ({ media_fbid: x })) }, token)).id;
      }
      if (post.first_comment) await graph('POST', `${id}/comments`, { message: post.first_comment }, token).catch(() => {});
      return { id, url: `https://www.facebook.com/${id}` };
    }
    if (acc.kind === 'ig_business') {
      const imgs = media.filter(m => m.mime === 'image/jpeg');
      if (!imgs.length) throw new ProviderError(media.length ? 'Instagram yalnız JPEG görsel kabul ediyor; görseli JPEG olarak yeniden kaydedin.' : 'Instagram gönderisi için en az bir görsel gerekli.', { retry: false });
      let creation;
      if (imgs.length === 1) creation = (await graph('POST', `${acc.external_id}/media`, { image_url: imgs[0].url, caption: text }, token)).id;
      else {
        const kids = []; for (const m of imgs.slice(0, 10)) kids.push((await graph('POST', `${acc.external_id}/media`, { image_url: m.url, is_carousel_item: 'true' }, token)).id);
        creation = (await graph('POST', `${acc.external_id}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption: text }, token)).id;
      }
      for (let i = 0; i < 15; i++) { // kapsayıcı hazır olana kadar bekle (görsellerde genelde hemen)
        const s = await graph('GET', creation, { fields: 'status_code' }, token);
        if (s.status_code === 'FINISHED' || !s.status_code) break;
        if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new ProviderError('Instagram görseli işleyemedi.', { retry: false });
        await new Promise(r => setTimeout(r, Number(process.env.META_POLL_MS || 2000)));
      }
      const id = (await graph('POST', `${acc.external_id}/media_publish`, { creation_id: creation }, token)).id;
      const link = await graph('GET', id, { fields: 'permalink' }, token).catch(() => ({}));
      if (post.first_comment) await graph('POST', `${id}/comments`, { message: post.first_comment }, token).catch(() => {});
      return { id, url: link.permalink || null };
    }
    throw new ProviderError('Bilinmeyen hesap türü.', { retry: false });
  },
  async postMetrics(acc, token, extId) {
    if (acc.kind === 'ig_business') {
      let j; try { j = await graph('GET', `${extId}/insights`, { metric: 'reach,likes,comments,saved,shares,views' }, token); }
      catch { j = await graph('GET', `${extId}/insights`, { metric: 'reach,likes,comments' }, token); }
      const m = {}; for (const d of j.data || []) m[d.name] = d.values?.[0]?.value ?? d.total_value?.value ?? 0; return m;
    }
    const j = await graph('GET', extId, { fields: 'shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)' }, token);
    return { likes: j.reactions?.summary?.total_count ?? 0, comments: j.comments?.summary?.total_count ?? 0, shares: j.shares?.count ?? 0 };
  },
  async followers(acc, token) {
    const j = await graph('GET', acc.external_id, { fields: 'followers_count' }, token); return j.followers_count ?? null;
  },
};

// ---------------- LinkedIn ----------------
// Gönderi metni "little text" biçiminde: ayrılmış karakterler kaçışlanır, #etiketler hashtag olarak işaretlenir.
export function liEscape(text) {
  const esc = (t) => t.replace(/[\\|{}@[\]()<>#*_~]/g, (c) => '\\' + c);
  return String(text || '').split(/(#[\p{L}\p{N}_]+)/u).map((part, i) => i % 2 ? `{hashtag|\\#|${part.slice(1)}}` : esc(part)).join('');
}
function liErr(j, status) {
  const msg = j?.message || j?.error_description || `LinkedIn hatası (${status})`;
  return new ProviderError(status === 403 ? `İzin eksik: ${msg}` : msg, { auth: status === 401, retry: status === 429 || status >= 500, code: j?.serviceErrorCode || j?.code });
}
const liHead = (token, json = true) => ({ Authorization: 'Bearer ' + token, 'Linkedin-Version': LIV(), 'X-Restli-Protocol-Version': '2.0.0', ...(json ? { 'content-type': 'application/json' } : {}) });
export const linkedin = {
  authUrl(state) {
    const u = new URL(`${LI_WWW()}/oauth/v2/authorization`);
    u.search = form({ response_type: 'code', client_id: process.env.LINKEDIN_CLIENT_ID, redirect_uri: redirectUri('linkedin'), state, scope: LI_SCOPES().join(' ') }).toString(); return u.toString();
  },
  async connect(code) {
    const { r, j } = await call(`${LI_WWW()}/oauth/v2/accessToken`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form({ grant_type: 'authorization_code', code, redirect_uri: redirectUri('linkedin'), client_id: process.env.LINKEDIN_CLIENT_ID, client_secret: process.env.LINKEDIN_CLIENT_SECRET }) });
    if (!r.ok || !j.access_token) throw liErr(j, r.status);
    const token = j.access_token; const expires = j.expires_in ? new Date(Date.now() + j.expires_in * 1000).toISOString() : null;
    const me = await call(`${LI_API()}/v2/userinfo`, { headers: { Authorization: 'Bearer ' + token } }); if (!me.r.ok) throw liErr(me.j, me.r.status);
    const out = [{ kind: 'li_person', external_id: 'urn:li:person:' + me.j.sub, name: me.j.name || 'LinkedIn profili', handle: me.j.name || me.j.sub, avatar: me.j.picture || null, token, expires, followers: null }];
    if (process.env.LINKEDIN_ORG === '1') { // şirket sayfaları (Community Management onayı gerekir)
      const o = await call(`${LI_API()}/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED`, { headers: liHead(token, false) });
      for (const el of o.r.ok ? o.j.elements || [] : []) {
        const urn = el.organization; const id = String(urn).split(':').pop();
        const org = await call(`${LI_API()}/rest/organizations/${id}`, { headers: liHead(token, false) });
        out.push({ kind: 'li_org', external_id: urn, name: org.j?.localizedName || urn, handle: org.j?.vanityName || id, avatar: null, token, expires, followers: null });
      }
    }
    return out;
  },
  async upload(owner, token, m) {
    const init = await call(`${LI_API()}/rest/images?action=initializeUpload`, { method: 'POST', headers: liHead(token), body: JSON.stringify({ initializeUploadRequest: { owner } }) });
    if (!init.r.ok) throw liErr(init.j, init.r.status);
    const put = await call(init.j.value.uploadUrl, { method: 'PUT', headers: { Authorization: 'Bearer ' + token, 'content-type': m.mime }, body: m.bytes, timeout: 120_000 });
    if (!put.r.ok) throw liErr(put.j, put.r.status);
    return init.j.value.image;
  },
  async publish(acc, token, post, media) {
    const imgs = media.filter(m => /^image\/(jpeg|png|gif)$/.test(m.mime)).slice(0, 20); const ids = [];
    for (const m of imgs) ids.push(await linkedin.upload(acc.external_id, token, m));
    const body = { author: acc.external_id, commentary: liEscape(post.text), visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false };
    if (ids.length === 1) body.content = { media: { id: ids[0] } }; else if (ids.length > 1) body.content = { multiImage: { images: ids.map(id => ({ id })) } };
    const { r, j } = await call(`${LI_API()}/rest/posts`, { method: 'POST', headers: liHead(token), body: JSON.stringify(body) });
    if (!r.ok) throw liErr(j, r.status);
    const id = r.headers.get('x-restli-id') || j.id; return { id, url: id ? `https://www.linkedin.com/feed/update/${id}/` : null };
  },
  async postMetrics(acc, token, extId) {
    if (acc.kind !== 'li_org') return null; // kişisel profil istatistikleri LinkedIn tarafından kapalı
    const u = `${LI_API()}/rest/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(acc.external_id)}&shares=List(${encodeURIComponent(extId)})`;
    const { r, j } = await call(u, { headers: liHead(token, false) }); if (!r.ok) throw liErr(j, r.status);
    const s = j.elements?.[0]?.totalShareStatistics || {}; return { views: s.impressionCount ?? 0, likes: s.likeCount ?? 0, comments: s.commentCount ?? 0, shares: s.shareCount ?? 0, clicks: s.clickCount ?? 0 };
  },
  async followers(acc, token) {
    if (acc.kind !== 'li_org') return null;
    const { r, j } = await call(`${LI_API()}/rest/networkSizes/${encodeURIComponent(acc.external_id)}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`, { headers: liHead(token, false) });
    return r.ok ? j.firstDegreeSize ?? null : null;
  },
};
export const providerFor = (kind) => ({ meta, linkedin, tiktok, pinterest })[KIND_PROV[kind]] || null;

// ---------------- Yenilenen anahtarlar (TikTok, Pinterest) ----------------
// Anahtar kasada JSON olarak durur: { a: erişim, r: yenileme, e: erişimin bittiği an (ms) }
export const packToken = (j, now = Date.now()) => JSON.stringify({ a: j.access_token, r: j.refresh_token || null, e: j.expires_in ? now + Number(j.expires_in) * 1000 : null });
export function unpackToken(tok) { try { const j = JSON.parse(tok); return j && j.a ? j : { a: tok }; } catch { return { a: tok }; } }
const dueRefresh = (t, now = Date.now()) => !!(t.r && t.e && t.e - now < 10 * 60e3);

// ---------------- TikTok (Content Posting API · fotoğraf gönderisi) ----------------
const TT_API = () => env('TIKTOK_API_URL', 'https://open.tiktokapis.com').replace(/\/$/, '');
const TT_WWW = () => env('TIKTOK_OAUTH_URL', 'https://www.tiktok.com').replace(/\/$/, '');
export const TT_SCOPES = ['user.info.basic', 'user.info.stats', 'video.publish', 'video.list'];
function ttErr(j, status) {
  const e = j?.error || {}; const code = e.code || j?.error; const msg = e.message || j?.error_description || `TikTok hatası (${status})`;
  const auth = status === 401 || /access_token_invalid|token_expired|scope_not_authorized/.test(String(code));
  return new ProviderError(/scope|unaudited|privacy/i.test(String(code) + msg) ? `İzin/denetim eksik: ${msg}` : msg, { auth, retry: status === 429 || status >= 500 || code === 'rate_limit_exceeded', code });
}
async function ttCall(path, token, body, method = 'POST') {
  const { r, j } = await call(`${TT_API()}${path}`, { method, headers: { Authorization: 'Bearer ' + token, 'content-type': 'application/json; charset=UTF-8' }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok || (j?.error?.code && j.error.code !== 'ok')) throw ttErr(j, r.status); return j.data || {};
}
async function ttToken(params) {
  const { r, j } = await call(`${TT_API()}/v2/oauth/token/`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: form({ client_key: process.env.TIKTOK_CLIENT_KEY, client_secret: process.env.TIKTOK_CLIENT_SECRET, ...params }) });
  if (!r.ok || !j.access_token) throw ttErr(j, r.status); return j;
}
export const tiktok = {
  authUrl(state) {
    const u = new URL(`${TT_WWW()}/v2/auth/authorize/`);
    u.search = form({ client_key: process.env.TIKTOK_CLIENT_KEY, scope: TT_SCOPES.join(','), response_type: 'code', redirect_uri: redirectUri('tiktok'), state }).toString(); return u.toString();
  },
  async connect(code) {
    const j = await ttToken({ code, grant_type: 'authorization_code', redirect_uri: redirectUri('tiktok') }); const tok = packToken(j);
    const u = (await ttCall('/v2/user/info/?fields=open_id,display_name,avatar_url,username,follower_count', j.access_token, null, 'GET')).user || {};
    return [{ kind: 'tt_user', external_id: u.open_id || j.open_id, name: u.display_name || 'TikTok hesabı', handle: u.username ? '@' + u.username : (u.display_name || ''), avatar: u.avatar_url || null, token: tok, expires: j.refresh_expires_in ? new Date(Date.now() + j.refresh_expires_in * 1000).toISOString() : null, followers: u.follower_count ?? null }];
  },
  async fresh(acc, tok) {
    const t = unpackToken(tok); if (!dueRefresh(t)) return tok;
    return packToken({ refresh_token: t.r, ...(await ttToken({ grant_type: 'refresh_token', refresh_token: t.r })) });
  },
  async publish(acc, tok, post, media) {
    const token = unpackToken(tok).a; const imgs = media.filter(m => /^image\/(jpeg|webp)$/.test(m.mime)).slice(0, 35);
    if (!imgs.length) throw new ProviderError(media.length ? 'TikTok yalnız JPEG ya da WEBP görsel kabul ediyor; görseli JPEG olarak kaydedin.' : 'TikTok fotoğraf gönderisi için en az bir görsel gerekli.', { retry: false });
    const info = await ttCall('/v2/post/publish/creator_info/query/', token, {});
    const opts = info.privacy_level_options || []; const want = process.env.TIKTOK_PRIVACY || 'PUBLIC_TO_EVERYONE';
    const text = String(post.text || '');
    const d = await ttCall('/v2/post/publish/content/init/', token, { media_type: 'PHOTO', post_mode: 'DIRECT_POST',
      post_info: { title: String(post.title || text.split('\n')[0]).slice(0, 90), description: text.slice(0, 4000), privacy_level: opts.includes(want) ? want : opts[0] || 'SELF_ONLY', disable_comment: false, auto_add_music: true },
      source_info: { source: 'PULL_FROM_URL', photo_cover_index: 0, photo_images: imgs.map(m => m.url) } });
    let id = null;
    for (let i = 0; i < 20 && !id; i++) { // yayın durumunu izle; herkese açık gönderi kimliği gelirse onu sakla
      await new Promise(r => setTimeout(r, Number(process.env.TIKTOK_POLL_MS || 3000)));
      const s = await ttCall('/v2/post/publish/status/fetch/', token, { publish_id: d.publish_id }).catch(() => ({}));
      if (s.status === 'FAILED') throw new ProviderError('TikTok gönderiyi işleyemedi: ' + (s.fail_reason || 'bilinmeyen neden'), { retry: false });
      if (s.status === 'PUBLISH_COMPLETE') id = (s.publicaly_available_post_id || [])[0] || d.publish_id;
    }
    // Tamamlandığı görülmeden "paylaşıldı" denmez; yeniden denemek ikinci kopya yükler, bu yüzden kalıcı hata ve bildirim
    if (!id) throw new ProviderError(`TikTok gönderiyi hâlâ işliyor (iş ${d.publish_id}); TikTok uygulamasından kontrol edin.`, { retry: false });
    return { id: String(id), url: /^\d+$/.test(String(id)) && acc.handle?.startsWith('@') ? `https://www.tiktok.com/${acc.handle}/photo/${id}` : null };
  },
  async postMetrics(acc, tok, extId) {
    if (!/^\d+$/.test(String(extId))) return null; // gönderi henüz herkese açık kimlik almadı
    const d = await ttCall('/v2/video/query/?fields=id,like_count,comment_count,share_count,view_count', unpackToken(tok).a, { filters: { video_ids: [String(extId)] } });
    const v = (d.videos || [])[0]; return v ? { views: v.view_count ?? 0, likes: v.like_count ?? 0, comments: v.comment_count ?? 0, shares: v.share_count ?? 0 } : null;
  },
  async followers(acc, tok) { const u = (await ttCall('/v2/user/info/?fields=follower_count', unpackToken(tok).a, null, 'GET')).user || {}; return u.follower_count ?? null; },
};

// ---------------- Pinterest (API v5 · her pano bir hesap) ----------------
const PIN_API = () => env('PINTEREST_API_URL', 'https://api.pinterest.com').replace(/\/$/, '');
const PIN_WWW = () => env('PINTEREST_OAUTH_URL', 'https://www.pinterest.com').replace(/\/$/, '');
export const PIN_SCOPES = ['boards:read', 'boards:write', 'pins:read', 'pins:write', 'user_accounts:read'];
function pinErr(j, status) {
  const msg = j?.message || j?.error_description || `Pinterest hatası (${status})`;
  return new ProviderError(status === 403 ? `İzin eksik: ${msg}` : msg, { auth: status === 401, retry: status === 429 || status >= 500, code: j?.code });
}
async function pinCall(path, token, body, method = 'GET') {
  const { r, j } = await call(`${PIN_API()}${path}`, { method, headers: { Authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw pinErr(j, r.status); return j;
}
async function pinToken(params) {
  const basic = Buffer.from(`${process.env.PINTEREST_APP_ID}:${process.env.PINTEREST_APP_SECRET}`).toString('base64');
  const { r, j } = await call(`${PIN_API()}/v5/oauth/token`, { method: 'POST', headers: { Authorization: 'Basic ' + basic, 'content-type': 'application/x-www-form-urlencoded' }, body: form(params) });
  if (!r.ok || !j.access_token) throw pinErr(j, r.status); return j;
}
export const pinterest = {
  authUrl(state) {
    const u = new URL(`${PIN_WWW()}/oauth/`);
    u.search = form({ client_id: process.env.PINTEREST_APP_ID, redirect_uri: redirectUri('pinterest'), response_type: 'code', scope: PIN_SCOPES.join(','), state }).toString(); return u.toString();
  },
  async connect(code) {
    const j = await pinToken({ grant_type: 'authorization_code', code, redirect_uri: redirectUri('pinterest'), continuous_refresh: 'true' }); const tok = packToken(j);
    const me = await pinCall('/v5/user_account', j.access_token);
    const boards = await pinCall('/v5/boards?page_size=50', j.access_token);
    const expires = j.refresh_token_expires_in ? new Date(Date.now() + j.refresh_token_expires_in * 1000).toISOString() : null;
    return (boards.items || []).filter(b => b.privacy !== 'SECRET').map(b => ({ kind: 'pin_board', external_id: b.id, name: b.name, handle: me.username ? `@${me.username} · ${b.name}` : b.name, avatar: me.profile_image || null, token: tok, expires, followers: me.follower_count ?? null }));
  },
  async fresh(acc, tok) {
    const t = unpackToken(tok); if (!dueRefresh(t)) return tok;
    return packToken({ refresh_token: t.r, ...(await pinToken({ grant_type: 'refresh_token', refresh_token: t.r, continuous_refresh: 'true' })) });
  },
  async publish(acc, tok, post, media) {
    const imgs = media.filter(m => /^image\/(jpeg|png|webp)$/.test(m.mime)).slice(0, 5);
    if (!imgs.length) throw new ProviderError('Pinterest pini için en az bir görsel gerekli.', { retry: false });
    const text = String(post.text || '');
    const media_source = imgs.length === 1 ? { source_type: 'image_url', url: imgs[0].url } : { source_type: 'multiple_image_urls', items: imgs.map(m => ({ url: m.url })) };
    const j = await pinCall('/v5/pins', unpackToken(tok).a, { board_id: acc.external_id, title: String(post.title || text.split('\n')[0]).slice(0, 100), description: text.slice(0, 800), ...(post.link ? { link: post.link } : {}), media_source }, 'POST');
    return { id: j.id, url: j.id ? `https://www.pinterest.com/pin/${j.id}/` : null };
  },
  async postMetrics(acc, tok, extId) {
    const end = new Date().toISOString().slice(0, 10); const start = new Date(Date.now() - 89 * 86400e3).toISOString().slice(0, 10);
    const j = await pinCall(`/v5/pins/${encodeURIComponent(extId)}/analytics?start_date=${start}&end_date=${end}&metric_types=IMPRESSION,SAVE,PIN_CLICK,OUTBOUND_CLICK`, unpackToken(tok).a);
    const s = j?.all?.summary_metrics || j?.summary_metrics || {}; return { views: s.IMPRESSION ?? 0, saved: s.SAVE ?? 0, clicks: (s.PIN_CLICK ?? 0) + (s.OUTBOUND_CLICK ?? 0) };
  },
  async followers(acc, tok) { const me = await pinCall('/v5/user_account', unpackToken(tok).a); return me.follower_count ?? null; },
};
