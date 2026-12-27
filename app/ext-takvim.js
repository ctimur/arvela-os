// Arvela OS — Google Takvim eşitlemesi (0.51). Kişi kendi Google hesabını bağlar; sistem orada "Arvela OS" adlı ayrı bir
// takvim açar ve yalnız onu görür (izin: calendar.app.created), kişinin öteki takvimlerine erişmez.
// Arvela OS → Google: kişinin tarihli açık görevleri. Google → Arvela OS: taşınan görevin tarihi, o takvime eklenen yeni iş.
// Aynı görev iki yanda da değiştiyse Arvela OS geçerlidir. Google'da silinen etkinlik görevi silmez.
import crypto from 'node:crypto';
import { seal, open } from './social/vault.mjs';
import * as K from './gorev-kural.js';

const API = 'https://www.googleapis.com/calendar/v3', IZIN = 'https://www.googleapis.com/auth/calendar.app.created';
const TUR = 150; // bir eşitlemede en çok yazma; kalanı sonraki tura kalır
class Koptu extends Error {}

// Görev → etkinlik. Saatsiz görev bütün gün, saatli görev yarım saat görünür; takvimde "meşgul" göstermez.
export function etkinlik(x, kok) {
  const son = x.h && K.istanbul(Date.parse(`${x.d}T${x.h}:00+03:00`) + 30 * 60e3);
  return { summary: x.title, description: `${kok}/gorev/${x.id}`, status: 'confirmed', transparency: 'transparent',
    start: x.h ? { dateTime: `${x.d}T${x.h}:00+03:00`, date: null } : { date: x.d, dateTime: null }, end: x.h ? { dateTime: `${son.d}T${son.h}:00+03:00`, date: null } : { date: K.gunEkle(x.d, 1), dateTime: null } };
}
// Etkinlik → { d, h } (İstanbul saati)
export function zaman(ev) {
  if (K.tarihMi(ev?.start?.date)) return { d: ev.start.date, h: null };
  const t = Date.parse(ev?.start?.dateTime || ''); return Number.isNaN(t) ? null : K.istanbul(t);
}
const iz = (x) => JSON.stringify([x.title, x.d, x.h || null]);
const kimlik = (uid, tid) => `arvos${uid}t${tid}`; // Google: yalnız a-v ve rakam

export async function migrateTakvim({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS takvim_bagla (user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, token_enc TEXT NOT NULL, takvim TEXT NOT NULL, sync_token TEXT, hata TEXT, son TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS takvim_olay (user_id INT NOT NULL REFERENCES takvim_bagla(user_id) ON DELETE CASCADE, task_id INT NOT NULL, olay TEXT NOT NULL, iz TEXT, d DATE, h TIME, PRIMARY KEY (user_id, task_id), UNIQUE (user_id, olay))`);
}

export function registerTakvim(d) {
  const { route, all, one, q, need, layout, h, badge, csrfField, HttpError, redirect, send, STAFF, audit, withTx, safeEqual, SETUP_TOKEN, APP_URL, env = process.env, fetchImpl = fetch } = d;
  const kok = (APP_URL || 'https://os.arveladigital.com').replace(/\/$/, ''); const DONUS = `${kok}/takvim/donus`; const EKIP = [...STAFF, 'freelancer'];
  const turet = (ad) => crypto.createHmac('sha256', SETUP_TOKEN).update(ad).digest(); const kasa = SETUP_TOKEN ? turet('arvela-takvim-kasa') : null;
  const id = () => env.GOOGLE_CLIENT_ID || '', kurulu = () => !!(id() && env.GOOGLE_CLIENT_SECRET && kasa);

  // ---------- Google ----------
  const istek = (url, o = {}) => fetchImpl(url, { ...o, signal: AbortSignal.timeout(20_000) });
  async function jeton(params) {
    const r = await istek('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...params, client_id: id(), client_secret: env.GOOGLE_CLIENT_SECRET }) });
    const j = await r.json().catch(() => ({})); if (r.ok) return j;
    if (j.error === 'invalid_grant') throw new Koptu('Google izni sona erdi; yeniden bağlayın.'); throw new Error(`Google jeton ${r.status} ${j.error || ''}`);
  }
  const yenile = async (b) => { const t = open(b.token_enc, kasa); if (!t) throw new Koptu('Google bağlantısı okunamadı; yeniden bağlayın.'); return (await jeton({ grant_type: 'refresh_token', refresh_token: t })).access_token; };
  const google = (at) => async (yol, method = 'GET', body) => {
    const r = await istek(API + yol, { method, headers: { Authorization: `Bearer ${at}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
    if (!r.ok && ![404, 409, 410].includes(r.status)) throw new Error(`Google Takvim ${r.status}`); return { kod: r.status, j: r.ok && r.status !== 204 ? await r.json() : null };
  };

  // ---------- eşitleme ----------
  const GOREV = `SELECT t.id, t.title, to_char(t.due_date,'YYYY-MM-DD') d, to_char(t.due_time,'HH24:MI') h FROM tasks t
    WHERE t.agency_id=$1 AND t.status<>'bitti' AND (t.stage_no IS NULL OR t.ready_at IS NOT NULL) AND t.due_date >= CURRENT_DATE - 30 AND (t.assignee_id=$2 OR EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$2 AND x.rol='sorumlu')) ORDER BY t.due_date, t.id LIMIT 500`;
  const surer = new Set();
  async function esitle(uid) {
    if (surer.has(uid)) return; surer.add(uid);
    try {
      const b = await one('SELECT b.*, u.agency_id, u.role, u.name FROM takvim_bagla b JOIN users u ON u.id=b.user_id WHERE b.user_id=$1', [uid]); if (!b) return;
      const ctx = { user: { id: uid, agency_id: b.agency_id, role: b.role, name: b.name } };
      try { const g = google(await yenile(b)); await cek(g, b, ctx); await it(g, b); await q('UPDATE takvim_bagla SET son=now(), hata=NULL WHERE user_id=$1', [uid]); }
      catch (e) {
        if (!(e instanceof Koptu)) throw e; // geçici sorun: sonraki turda yeniden denenir
        await q('UPDATE takvim_bagla SET hata=$2 WHERE user_id=$1', [uid, e.message]); if (!b.hata) await audit({ user: { id: null, agency_id: b.agency_id, role: 'api', name: 'Arvela OS' } }, 'calendar.broken', { kisi: uid });
      }
    } finally { surer.delete(uid); }
  }
  // Google'da değişenler
  async function cek(g, b, ctx) {
    const yol = `/calendars/${encodeURIComponent(b.takvim)}/events?maxResults=250`; let sayfa = '', sync = b.sync_token, yeni;
    do {
      const r = await g(yol + (sync ? `&syncToken=${encodeURIComponent(sync)}` : '') + (sayfa && `&pageToken=${encodeURIComponent(sayfa)}`));
      if (r.kod === 410 && sync) { sync = null; sayfa = ''; continue; } // eşitleme anahtarı eskidi: baştan okunur
      if (!r.j) throw new Koptu('Google\'daki "Arvela OS" takvimi silinmiş; yeniden bağlayın.');
      for (const ev of r.j.items || []) if (ev.status !== 'cancelled') await al(b, ctx, ev);
      sayfa = r.j.nextPageToken || ''; yeni = r.j.nextSyncToken;
    } while (sayfa || !yeni);
    await q('UPDATE takvim_bagla SET sync_token=$2 WHERE user_id=$1', [b.user_id, yeni]);
  }
  async function al(b, ctx, ev) {
    const z = zaman(ev); if (!z || ev.recurrence || ev.recurringEventId) return; const ekip = STAFF.includes(b.role);
    const o = await one(`SELECT task_id, iz, to_char(d,'YYYY-MM-DD') d, to_char(h,'HH24:MI') h FROM takvim_olay WHERE user_id=$1 AND olay=$2`, [b.user_id, ev.id]);
    if (!o) { // takvime elle eklenen iş, kişinin kendi görevi olur
      const ad = String(ev.summary || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (!ekip || !ad || ev.id.startsWith('arvos') || z.d < K.istanbul().d) return;
      const t = await withTx(async (tq) => { const x = (await tq('INSERT INTO tasks (agency_id, title, assignee_id, due_date, due_time, creator_id) VALUES ($1,$2,$3,$4,$5,$3) RETURNING id', [b.agency_id, ad, b.user_id, z.d, z.h])).rows[0];
        await tq('INSERT INTO takvim_olay (user_id, task_id, olay, iz, d, h) VALUES ($1,$2,$3,$4,$5,$6)', [b.user_id, x.id, ev.id, iz({ title: ad, ...z }), z.d, z.h]); return x; });
      return audit(ctx, 'task.create', { id: t.id, via: 'takvim' });
    }
    if (o.d === z.d && o.h === z.h) return;
    // Yalnız son eşitlemeden beri Arvela OS'te değişmemiş görev taşınır; değilse eşitleme Google'ı düzeltir.
    const ok = ekip && await one(`UPDATE tasks SET due_date=$1, due_time=$2 WHERE id=$3 AND agency_id=$4 AND status<>'bitti' AND to_char(due_date,'YYYY-MM-DD')=$5 AND to_char(due_time,'HH24:MI') IS NOT DISTINCT FROM $6 RETURNING id`, [z.d, z.h, o.task_id, b.agency_id, o.d, o.h]);
    if (!ok) return q('UPDATE takvim_olay SET iz=NULL WHERE user_id=$1 AND task_id=$2', [b.user_id, o.task_id]);
    // Etkinlik zaten yeni yerinde: iz de taşınır, kişinin verdiği süre yarım saate dönmez.
    await q('UPDATE takvim_olay SET d=$3, h=$4, iz=$5 WHERE user_id=$1 AND task_id=$2', [b.user_id, o.task_id, z.d, z.h, o.iz && iz({ title: JSON.parse(o.iz)[0], ...z })]);
    await audit(ctx, 'task.snooze', { id: o.task_id, via: 'takvim', degisen: { teslim: [[o.d, o.h].filter(Boolean).join(' '), [z.d, z.h].filter(Boolean).join(' ')] } });
  }
  // Arvela OS'te değişenler
  async function it(g, b) {
    const yol = `/calendars/${encodeURIComponent(b.takvim)}/events`; let n = 0;
    const [gorevler, olaylar] = await Promise.all([all(GOREV, [b.agency_id, b.user_id]), all('SELECT task_id, olay, iz FROM takvim_olay WHERE user_id=$1', [b.user_id])]);
    const var_ = new Map(olaylar.map(o => [o.task_id, o])); const ister = new Set(gorevler.map(x => x.id));
    for (const o of olaylar) if (!ister.has(o.task_id) && n++ < TUR) { await g(`${yol}/${o.olay}`, 'DELETE'); await q('DELETE FROM takvim_olay WHERE user_id=$1 AND task_id=$2', [b.user_id, o.task_id]); }
    for (const x of gorevler) {
      const o = var_.get(x.id); if (o?.iz === iz(x)) continue; if (n++ >= TUR) break;
      const olay = o?.olay || kimlik(b.user_id, x.id); const ev = etkinlik(x, kok); const yaz = () => g(`${yol}/${olay}`, 'PATCH', ev); const ekle = () => g(yol, 'POST', { ...ev, id: olay, reminders: { useDefault: false } });
      let r = o ? await yaz() : await ekle(); if (r.kod === 409) r = await yaz(); else if (o && !r.j) r = await ekle();
      if (!r.j) throw new Koptu('Google\'daki "Arvela OS" takvimi silinmiş; yeniden bağlayın.');
      await q(`INSERT INTO takvim_olay (user_id, task_id, olay, iz, d, h) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id, task_id) DO UPDATE SET iz=$4, d=$5, h=$6`, [b.user_id, x.id, olay, iz(x), x.d, x.h]);
    }
  }
  // Bağlantıyı kaldırır: açtığımız takvim silinir, izin Google'da geri verilir. Google yanıt vermese de bizdeki kayıt silinir.
  async function kopar(b) {
    try { const at = await yenile(b); await google(at)(`/calendars/${encodeURIComponent(b.takvim)}`, 'DELETE'); await istek('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: open(b.token_enc, kasa) }) }); }
    catch (e) { console.error('takvim kaldırma:', e.message); }
    await q('DELETE FROM takvim_bagla WHERE user_id=$1', [b.user_id]);
  }
  async function tur() {
    if (!kurulu()) return;
    for (const b of await all(`SELECT b.* FROM takvim_bagla b JOIN users u ON u.id=b.user_id WHERE NOT u.active OR u.role='client'`)) await kopar(b); // erişimi kapanan kişi
    for (const b of await all('SELECT user_id FROM takvim_bagla WHERE hata IS NULL ORDER BY son NULLS FIRST')) await esitle(b.user_id).catch(e => console.error('takvim eşitleme:', e.message));
  }
  let calisir = false;
  if (!d.noTimer) setInterval(() => { if (calisir) return; calisir = true; tur().catch(e => console.error('takvim:', e.message)).finally(() => { calisir = false; }); }, 5 * 60e3).unref?.();

  // ---------- sayfa ----------
  // İstek kişinin oturumuna bağlıdır: başkasının Google hesabı bu kişiye bağlanamaz.
  const imza = (ctx, son) => crypto.createHmac('sha256', turet('arvela-takvim-durum')).update(`${ctx.user.id}:${ctx.session.csrf}:${son}`).digest('base64url');
  route('GET', '/takvim', async (ctx, res) => {
    need(ctx, ...EKIP); const b = await one('SELECT * FROM takvim_bagla WHERE user_id=$1', [ctx.user.id]); const f = csrfField(ctx); const hata = { izin: 'Google izni verilmedi. Bağlamak için takvim iznini işaretleyin.', sure: 'Bağlantı isteğinin süresi doldu; yeniden deneyin.', baglanti: 'Google\'a bağlanılamadı; biraz sonra yeniden deneyin.' }[ctx.url.searchParams.get('hata')];
    const bagla = (ad) => `<a class="btn gold" href="/takvim/baglan">${ad}</a>`;
    const govde = !kurulu() ? (ctx.user.role === 'admin' ? `<section class="card"><h2>Bir kerelik kurulum gerekiyor</h2><ol style="overflow-wrap:anywhere"><li>Google Cloud Console’da bir proje açın ve Google Calendar API’yi etkinleştirin.</li><li>İzin ekranını yayınlayın (In production); eklenecek kapsam: <code>calendar.app.created</code></li><li>Web uygulaması türünde bir OAuth istemcisi açın. Yönlendirme adresi: <code>${h(DONUS)}</code></li><li>İstemci kimliğini ve gizli anahtarı GitHub’da deponun gizli değerlerine şu adlarla girin: <code>SOCIAL_GOOGLE_CLIENT_ID</code>, <code>SOCIAL_GOOGLE_CLIENT_SECRET</code></li></ol><a class="btn gold" href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Google Cloud Console’u aç</a></section>` : '<section class="card"><h2>Henüz hazır değil</h2><p class="muted">Yöneticinin bir kerelik Google kurulumunu tamamlaması gerekiyor.</p></section>')
      : !b ? `<section class="card"><h2>Google Takviminizi bağlayın</h2><p>Google hesabınızda “Arvela OS” adlı ayrı bir takvim açılır. Öteki takvimlerinizi görmeyiz.</p>${bagla('Google hesabını bağla')}</section>`
        : `<section class="card"><h2>${b.hata ? badge('Bağlantı koptu', 'bad') : badge('Hesabınız bağlı', 'ok')}</h2><p>${b.hata ? h(b.hata) : `Her 5 dakikada bir eşitlenir.${b.son ? ` <span class="muted">Son eşitleme: ${new Date(b.son).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Istanbul' })}</span>` : ''}`}</p><div class="row">${b.hata ? bagla('Yeniden bağla') : `<form method="post" action="/takvim/esitle">${f}<button class="gold">Şimdi eşitle</button></form>`}
<form method="post" action="/takvim/kaldir" data-confirm="Bağlantı kaldırılsın mı? Google’daki “Arvela OS” takvimi silinir, görevler burada kalır.">${f}<button class="ghost">Bağlantıyı kaldır</button></form></div></section>`;
    send(res, 200, layout(ctx, 'Google Takvim', `<nav class="crumb"><a href="/gorevler?gorunum=takvim">Görevler</a></nav><div class="page-head"><div><h1>Google Takvim</h1></div></div>${hata ? `<div class="err">${hata}</div>` : ''}${govde}
<section class="card"><h2>Nasıl çalışır?</h2><ul><li>📅 Size verilen tarihli görevler Google Takviminizde görünür; biten görev kalkar.</li>${ctx.user.role === 'freelancer' ? '<li>🔒 Tarihi yalnız ekip değiştirir; Google’da taşısanız da görev eski gününe döner.</li>' : '<li>↔️ Google’da taşıdığınız görevin tarihi burada da değişir.</li><li>➕ “Arvela OS” takvimine eklediğiniz iş, size atanmış bir görev olur. Tekrarlayan etkinlikler alınmaz.</li>'}<li>🗑️ Google’da sildiğiniz etkinlik görevi silmez.</li><li>🛡️ Google’a yalnız görevin adı, tarihi ve bağlantısı yazılır.</li></ul></section>`, '/gorevler'));
  });
  route('GET', '/takvim/baglan', async (ctx, res) => {
    need(ctx, ...EKIP); if (!kurulu()) throw new HttpError(503, 'Google Takvim bu sunucuda henüz kurulmadı.'); const son = Date.now() + 15 * 60e3;
    redirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: id(), redirect_uri: DONUS, response_type: 'code', scope: IZIN, access_type: 'offline', prompt: 'consent', state: `${son}.${imza(ctx, son)}` })}`);
  });
  route('GET', '/takvim/donus', async (ctx, res) => {
    need(ctx, ...EKIP); if (!kurulu()) throw new HttpError(503, 'Google Takvim bu sunucuda henüz kurulmadı.'); const sp = ctx.url.searchParams; const [son, im] = String(sp.get('state') || '').split('.');
    if (!(Number(son) > Date.now()) || !safeEqual(im || '', imza(ctx, Number(son)))) return redirect(res, '/takvim?hata=sure'); if (sp.get('error') || !sp.get('code')) return redirect(res, '/takvim?hata=izin');
    try {
      const j = await jeton({ grant_type: 'authorization_code', code: sp.get('code'), redirect_uri: DONUS }); if (!String(j.scope || '').split(' ').includes(IZIN) || !j.refresh_token) return redirect(res, '/takvim?hata=izin');
      const c = await google(j.access_token)('/calendars', 'POST', { summary: 'Arvela OS', timeZone: 'Europe/Istanbul' }); if (!c.j?.id) throw new Error('takvim açılamadı');
      const eski = await one('SELECT takvim FROM takvim_bagla WHERE user_id=$1', [ctx.user.id]); // yeniden bağlanınca önceki takvim ikiz kalmasın; başka hesaptaysa silinemez
      if (eski) await google(j.access_token)(`/calendars/${encodeURIComponent(eski.takvim)}`, 'DELETE').catch(() => {});
      await q('DELETE FROM takvim_bagla WHERE user_id=$1', [ctx.user.id]);
      await q('INSERT INTO takvim_bagla (user_id, token_enc, takvim) VALUES ($1,$2,$3)', [ctx.user.id, seal(j.refresh_token, kasa), c.j.id]);
    } catch (e) { console.error('takvim bağlantısı:', e.message); return redirect(res, '/takvim?hata=baglanti'); }
    await audit(ctx, 'calendar.connect', {}); esitle(ctx.user.id).catch(e => console.error('takvim eşitleme:', e.message)); redirect(res, '/takvim');
  });
  route('POST', '/takvim/esitle', async (ctx, res) => { need(ctx, ...EKIP); await esitle(ctx.user.id).catch(e => { console.error('takvim eşitleme:', e.message); throw new HttpError(502, 'Google şu an yanıt vermiyor; eşitleme birazdan yeniden denenir.'); }); redirect(res, '/takvim'); });
  route('POST', '/takvim/kaldir', async (ctx, res) => { need(ctx, ...EKIP); const b = await one('SELECT * FROM takvim_bagla WHERE user_id=$1', [ctx.user.id]); if (b) { await kopar(b); await audit(ctx, 'calendar.disconnect', {}); } redirect(res, '/takvim'); });
  return { esitle, tur };
}
