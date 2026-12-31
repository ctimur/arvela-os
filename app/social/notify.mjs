// Arvela Social — e-posta bildirimleri ve paylaşım hatırlatmaları. E-posta Arvela OS köprüsü üzerinden (n8n "E-posta gönderici") gider.
// SOCIAL_BRIDGE_KEY yoksa (yerel geliştirme) e-posta atlanır; uygulama içi akış etkilenmez.
import { keyCard } from './baglanti.mjs';
import { twoCard } from './iki-adim.mjs';
import { route, send, redirect, audit, need } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf, SIZES } from './ui.mjs';
import { withDone } from './galeri.mjs';
import { pageBack } from './tasks-core.mjs';
import { esc, nn, clip, HttpError, fmtDateTime, fmtDate, hashPassword, checkPassword, validPassword } from './lib.mjs';
import { PLATFORMS } from './plans.mjs';
import { signedMediaPath, vaultReady } from './vault.mjs';
import { galeri, galeriCoklu, COKLU } from '../eposta.js';

const BRIDGE = () => String(process.env.SOCIAL_BRIDGE_URL || 'http://app:3000').replace(/\/$/, '');
const KEY = () => process.env.SOCIAL_BRIDGE_KEY || '';
export const base = () => String(process.env.SOCIAL_URL || 'https://social.arveladigital.com').replace(/\/$/, '');
export const outbox = [];
const OS_URL = () => String(process.env.ARVELA_OS_URL || 'https://os.arveladigital.com').replace(/\/$/, '');
export const osClientUrl = (id) => id ? `${OS_URL()}/musteriler/${id}` : null;

// Arvela OS'e hesap bilgisi: paket isteği satış hattına, etkinleştirme aylık hizmetlere düşer. Sonuç müşteri numarası.
export async function syncAccount(ws, action, user) {
  if (!KEY()) return null;
  const owner = user || await one(`SELECT name, email FROM users WHERE workspace_id=$1 AND role='owner' ORDER BY id LIMIT 1`, [ws.id]);
  try {
    const r = await fetch(BRIDGE() + '/api/social/client', { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY(), 'User-Agent': 'arvela-social/1.0' },
      body: JSON.stringify({ workspace_id: ws.id, action, plan: action === 'talep' ? (ws.requested_plan || ws.plan) : ws.plan, name: ws.name, contact_name: owner?.name, email: owner?.email, billing: ws.billing || {}, extra_brands: ws.extra_brands, editor_service: !!ws.editor_service }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { console.error('Arvela OS aktarımı başarısız', r.status, j.error); return null; }
    if (j.client_id && j.client_id !== ws.arvela_client_id) await q('UPDATE workspaces SET arvela_client_id=$1 WHERE id=$2', [j.client_id, ws.id]);
    return j.client_id || null;
  } catch (e) { console.error('Arvela OS aktarımı:', e.message); return null; }
} // test ve yerel geliştirme için son e-postalar (içerik değil, özet)

// Galeri tasarımlı e-posta (app/eposta.js). lines: düz metin satırları; link: [etiket, yol]; diger: galeri() seçenekleri (resimler, yazi, marka, ek)
export const mailHtml = (title, lines, link, diger = {}) => galeri({ baslik: title, metin: lines, dugme: link && [link[0], base() + link[1]], ...diger });
// E-postada gösterilecek görsellerin süreli, imzalı adresleri (posta kutusunda oturum olmaz). WEBP bazı kutularda açılmadığı için alınmaz.
const MAIL_GUN = 30;
export async function mailImages(wsId, ids) {
  if (!ids?.length || !vaultReady()) return [];
  const var_ = new Set((await all(`SELECT id FROM media WHERE workspace_id=$1 AND id = ANY($2::int[]) AND mime IN ('image/jpeg','image/png','image/gif')`, [wsId, ids])).map(m => m.id));
  return ids.filter(id => var_.has(id)).map(id => base() + signedMediaPath(id, MAIL_GUN * 86400));
}

export async function sendMail(to, subject, html, kind = 'genel') {
  outbox.push({ to, subject, kind, at: Date.now() }); if (outbox.length > 50) outbox.shift();
  if (!KEY()) return false;
  try {
    const r = await fetch(BRIDGE() + '/api/social/mail', { method: 'POST', signal: AbortSignal.timeout(20_000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY(), 'User-Agent': 'arvela-social/1.0' }, body: JSON.stringify({ to, subject, html, kind }) });
    return r.ok;
  } catch (e) { console.error('e-posta gönderilemedi:', e.message); return false; }
}

// Çalışma alanında belirli rollerdeki, e-postası açık kullanıcılar (işlemi yapan hariç)
export const recipients = (wsId, roles, exceptId = 0) => all(`SELECT id, email, name FROM users WHERE workspace_id=$1 AND active AND NOT mail_off AND role = ANY($2::text[]) AND id<>$3`, [wsId, roles, exceptId || 0]);
const label = (p) => p.title || String(p.caption || 'Başlıksız gönderi').slice(0, 60);
const when = (p) => p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'tarihsiz';

// Durum değişikliğinden sonra ilgili kişilere e-posta. Hata uygulamayı durdurmaz.
export async function onStatus(ws, post, to, { actorId, actorName, comment, client } = {}) {
  try {
    const lim = ws.lim; let list = [], subject, title, lines, diger = { marka: post.brand };
    if (to === 'onay') {
      list = await recipients(ws.id, ['owner', 'approver'], actorId);
      subject = `Onayınız bekleniyor: ${label(post)}`; title = 'Bir gönderi onayınızı bekliyor';
      lines = [`${actorName || 'Ekip'} "${label(post)}" gönderisini onaya gönderdi.`, `Paylaşım zamanı: ${when(post)}`];
      if (list.length) diger = { ...diger, yazi: post.caption, resimler: await mailImages(ws.id, post.media_ids), ek: ['Düzeltme iste', `${base()}/gonderi/${post.id}?duzelt=1`] };
    } else if (to === 'duzeltme') {
      list = await recipients(ws.id, ['owner', 'editor'], actorId);
      subject = `Düzeltme istendi: ${label(post)}`; title = 'Bir gönderi için düzeltme istendi';
      lines = [`${actorName || 'Onaylayıcı'}${client ? ' (müşteri)' : ''} düzeltme istedi.`, comment ? `Not: ${comment}` : '', `Paylaşım zamanı: ${when(post)}`];
    } else if (to === 'onaylandi' && (client || lim?.approvals)) {
      list = await recipients(ws.id, ['owner', 'editor'], actorId);
      subject = `Onaylandı: ${label(post)}`; title = 'Gönderi onaylandı';
      lines = [`${actorName || 'Onaylayıcı'}${client ? ' (müşteri)' : ''} "${label(post)}" gönderisini onayladı.`, `Paylaşım zamanı: ${when(post)}. Zamanı gelince hatırlatacağız.`];
    } else return 0;
    for (const u of list) await sendMail(u.email, subject, mailHtml(title, lines, [to === 'onay' ? 'Aç ve onayla' : 'Gönderiyi aç', `/gonderi/${post.id}`], diger), to === 'onay' ? 'onay' : to === 'duzeltme' ? 'duzeltme' : 'karar');
    return list.length;
  } catch (e) { console.error('bildirim hatası:', e.message); return 0; }
}

// Toplu onaya gönderme: gönderi başına ayrı e-posta yerine hepsi tek e-postada.
export async function onBulkApproval(ws, posts, { actorId, actorName }) {
  if (posts.length < 2) return posts.length ? onStatus(ws, posts[0], 'onay', { actorId, actorName }) : 0;
  try {
    const list = await recipients(ws.id, ['owner', 'approver'], actorId); if (!list.length) return 0;
    const l = []; for (const p of posts) l.push({ yazi: p.caption || label(p), zaman: when(p), gun: p.scheduled_at ? fmtDate(p.scheduled_at).replace(/ \d{4}$/, '') : 'Tarihsiz', url: `${base()}/gonderi/${p.id}`, resim: l.length < COKLU ? (await mailImages(ws.id, p.media_ids))[0] : null });
    const markalar = [...new Set(posts.map(p => p.brand).filter(Boolean))];
    const html = galeriCoklu({ baslik: `${l.length} gönderi onayınızı bekliyor`, metin: [`${actorName || 'Ekip'} gönderileri onaya gönderdi.`], liste: l, hepsi: `${base()}/onaylar`, marka: markalar.length === 1 ? markalar[0] : '' });
    for (const u of list) await sendMail(u.email, `Onayınız bekleniyor: ${l.length} gönderi`, html, 'onay');
    return list.length;
  } catch (e) { console.error('bildirim hatası:', e.message); return 0; }
}

// Paylaşım zamanı yaklaşan (30 dk) ve paylaşıma hazır gönderiler için hatırlatma. Her gönderi bir kez.
export async function remindDue(now = new Date()) {
  const due = await all(`SELECT p.*, b.name brand, w.id ws, w.plan, w.status ws_status FROM posts p JOIN brands b ON b.id=p.brand_id JOIN workspaces w ON w.id=p.workspace_id
    WHERE p.reminded_at IS NULL AND p.scheduled_at IS NOT NULL AND p.scheduled_at <= $1::timestamptz + interval '30 minutes' AND p.scheduled_at > $1::timestamptz - interval '2 hours'
      AND (p.status='onaylandi' OR (p.status='taslak' AND w.plan='solo')) AND p.publish_mode<>'otomatik' AND w.status<>'askida' ORDER BY p.scheduled_at LIMIT 200`, [now.toISOString()]);
  let n = 0;
  for (const p of due) {
    const upd = await one('UPDATE posts SET reminded_at=now() WHERE id=$1 AND reminded_at IS NULL RETURNING id', [p.id]); if (!upd) continue; // aynı anda iki çalışmaya karşı
    const list = await recipients(p.ws, ['owner', 'editor']);
    const plats = (p.platforms || []).map(k => PLATFORMS[k]?.name || k).join(', ') || 'platform seçilmedi';
    for (const u of list) { await sendMail(u.email, `Paylaşım zamanı: ${label(p)} (${p.brand})`, mailHtml('Paylaşım zamanı geldi', [`${p.brand} · ${label(p)}`, `Zaman: ${when(p)} · ${plats}`, 'Telefonunuzdan paylaşım sayfasını açın: görseli indirin, metni kopyalayın, paylaşın ve "Paylaştım" deyin.'], ['Paylaşım sayfasını aç', `/gonderi/${p.id}/paylas`]), 'hatirlatma'); n++; }
  }
  return n;
}

let timer = null;
export function startReminders(everyMs = 5 * 60_000) {
  if (timer) return;
  const tick = async () => {
    await remindDue().catch(e => console.error('hatırlatma:', e.message));
    const T = await import('./tasks.mjs'); await T.tasksDue().catch(e => console.error('görev hatırlatma:', e.message)); await T.tasksDigest().catch(e => console.error('görev özeti:', e.message));
    const ist = new Date(Date.now() + 3 * 3600e3); // ayın 1'i, 09:00'dan sonra: önceki ayın raporları (her marka için bir kez)
    if (ist.getUTCDate() === 1 && ist.getUTCHours() >= 9) await (await import('./report.mjs')).sendMonthlyReports().catch(e => console.error('aylık rapor:', e.message));
  };
  timer = setInterval(tick, everyMs); timer.unref?.(); setTimeout(tick, 30_000).unref?.();
}

export function register() {
  // ---------- Hesabım: ad, şifre, e-posta tercihi ----------
  route('GET', '/hesabim', async (ctx, res) => {
    const u = await one('SELECT name, email, mail_off, ui_size FROM users WHERE id=$1', [ctx.user.id]); const f = csrf(ctx); const ok = ctx.url.searchParams.get('ok');
    send(res, 200, layout(ctx, 'Hesabım', `<div class="page-head"><div><h1>Hesabım</h1><p>${esc(u.email)}</p></div></div>${ok ? '<div class="flash">Kaydedildi.</div>' : ''}
<form class="card stack" method="post" action="/hesabim/gorunum" id="gorunum">${f}<h2>Görünüm boyutu</h2><p class="muted" style="margin:0">Yalnız sizin ekranınızı değiştirir; ekip arkadaşlarınız kendi boyutunu seçer.</p><div class="sz">${Object.entries(SIZES).map(([k, [t, d]]) => `<button name="boyut" value="${k}" class="sz-b sz-${k}" aria-pressed="${k === u.ui_size}"><span class="sz-i" aria-hidden="true"><i></i><i></i><i></i></span><b>${t}</b><small>${d}</small></button>`).join('')}</div></form>
<div class="grid2" style="align-items:start"><form class="card stack" method="post" action="/hesabim">${f}<h2>Bilgiler ve bildirimler</h2><label>Adınız<input name="name" maxlength="80" required value="${esc(u.name)}"></label>
<label class="chk"><input type="checkbox" name="mail" value="1"${u.mail_off ? '' : ' checked'}> Onay istekleri, düzeltmeler, görevler ve paylaşım hatırlatmaları e-postayla gelsin</label><div><button class="gold">Kaydet</button></div></form>
<form class="card stack" method="post" action="/hesabim/sifre">${f}<h2>Şifre değiştir</h2><label>Şu anki şifre<input type="password" name="current" required autocomplete="current-password"></label>
<label>Yeni şifre (en az 10 karakter)<input type="password" name="password" minlength="10" required autocomplete="new-password"></label><div><button class="ghost">Şifreyi değiştir</button></div></form></div>
${await twoCard(ctx)}
${await keyCard(ctx)}
${ctx.user.role === 'owner' ? `<details class="card"><summary style="cursor:pointer;font-weight:600;color:#9B2C2C">Hesabı ve verileri sil</summary><form class="stack" method="post" action="/hesabim/sil" style="margin-top:12px">${f}<p class="muted" style="margin:0">Markalar, gönderiler, görseller, kanal bağlantıları ve ekip kalıcı olarak silinir. Bu işlem geri alınamaz.</p><label>Onay için işletme adını yazın: <strong>${esc(ctx.ws.name)}</strong><input name="onay" required autocomplete="off"></label><div><button class="danger" data-confirm="Tüm veriler kalıcı olarak silinecek. Emin misiniz?">Hesabı kalıcı olarak sil</button></div></form></details>` : ''}`, '/hesabim'));
  });
  route('POST', '/hesabim', async (ctx, res) => {
    const name = clip(nn(ctx.body.name), 80); if (!name) throw new HttpError(400, 'Ad gerekli.');
    await q('UPDATE users SET name=$1, mail_off=$2 WHERE id=$3', [name, ctx.body.mail !== '1', ctx.user.id]); redirect(res, '/hesabim?ok=1');
  });
  route('POST', '/hesabim/gorunum', async (ctx, res) => { // kişiye özel: Kompakt / Normal / Geniş
    need(ctx); if (!Object.hasOwn(SIZES, String(ctx.body.boyut))) throw new HttpError(400, 'Boyut geçersiz.');
    await q('UPDATE users SET ui_size=$1 WHERE id=$2', [ctx.body.boyut, ctx.user.id]); redirect(res, ctx.body.back ? withDone(pageBack(ctx.body.back, '/hesabim'), 'boyut') : '/hesabim?ok=1');
  });
  route('POST', '/hesabim/sifre', async (ctx, res) => {
    const u = await one('SELECT pass_hash FROM users WHERE id=$1', [ctx.user.id]);
    if (!checkPassword(String(ctx.body.current || ''), u.pass_hash)) throw new HttpError(400, 'Şu anki şifre hatalı.');
    if (!validPassword(ctx.body.password)) throw new HttpError(400, 'Yeni şifre en az 10 karakter olmalı.');
    await q('UPDATE users SET pass_hash=$1 WHERE id=$2', [hashPassword(ctx.body.password), ctx.user.id]);
    await q('DELETE FROM sessions WHERE user_id=$1 AND id<>$2', [ctx.user.id, ctx.session.id]); await q('DELETE FROM task_keys WHERE user_id=$1', [ctx.user.id]); // diğer cihazlardan ve görev bağlantısından çıkış
    await audit(ctx, 'user.password'); redirect(res, '/hesabim?ok=1');
  });
}
