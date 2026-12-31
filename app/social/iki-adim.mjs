// Arvela Social — isteğe bağlı iki adımlı giriş (0.20). Şifreden sonra doğrulama uygulamasının 6 haneli kodu ya da kurtarma kodu istenir.
// Anahtar vault.mjs ile şifreli, kurtarma kodları karma saklanır. Telefon kaybolursa: kurtarma kodu → hesap sahibi (Ekip) → platform yöneticisi (Yönetim).
import { route, send, redirect, startSession, audit, ADMINS } from './server.mjs';
import { one, q } from './db.mjs';
import { authPage, layout, csrf } from './ui.mjs';
import { esc, HttpError, checkPassword, sha } from './lib.mjs';
import { seal, open, sealJson, openJson, vaultReady } from './vault.mjs';
import { newSecret, matchStep, otpUri, newBackupCodes, backupHash } from './totp.mjs';
import { qrSvg } from './qr.mjs';
import { failCount, failHit } from './auth.mjs';
import { sendMail, mailHtml } from './notify.mjs';

const NOSTORE = { 'Cache-Control': 'no-store' }; const CLEAR = `totp_enc=NULL, totp_at=NULL, totp_step=NULL, backup_codes='{}'`;
const TOO = 'Çok fazla deneme. 15 dakika sonra tekrar deneyin.';
const load = (id) => one('SELECT id, workspace_id, email, name, pass_hash, totp_enc, totp_at, backup_codes FROM users WHERE id=$1 AND active', [id]);
const tell = (u, title, lines) => sendMail(u.email, `Arvela Social: ${title}`, mailHtml(title, [...lines, 'Bu işlemi siz yapmadıysanız hemen şifrenizi değiştirin.'], ['Hesabımı aç', '/hesabim']), 'genel').catch(() => {});
const asCtx = (u) => ({ ws: { id: u.workspace_id }, user: { id: u.id } });

// Kod bir kez geçer: uygulama kodunun zaman dilimi ilerletilir, kurtarma kodu listeden silinir
async function passCode(u, code) {
  const secret = open(u.totp_enc); const step = secret && matchStep(secret, code);
  if (step) return await one('UPDATE users SET totp_step=$1 WHERE id=$2 AND (totp_step IS NULL OR totp_step < $1) RETURNING id', [step, u.id]) ? 'kod' : null;
  return await one('UPDATE users SET backup_codes=array_remove(backup_codes, $1) WHERE id=$2 AND $1 = ANY(backup_codes) RETURNING id', [backupHash(code), u.id]) ? 'kurtarma' : null;
}
const guard = (id) => { if (failCount('2a:' + id) >= 6) throw new HttpError(429, TOO); };
const INPUT = 'inputmode="text" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="14" required';

const codeForm = (ticket, err = '') => authPage('Doğrulama kodu', `<h1>Doğrulama kodunu girin</h1><p class="muted">Telefonunuzdaki doğrulama uygulamasını açın ve Arvela Social için görünen 6 haneli kodu yazın.</p>${err ? `<div class="err">${esc(err)}</div>` : ''}
<form class="stack" method="post" action="/giris/kod"><input type="hidden" name="adim" value="${esc(ticket)}"><label>Kod<input class="otp" name="kod" ${INPUT} autofocus></label><button class="gold">Giriş yap</button></form>
<details><summary>Telefonum yanımda değil</summary><p>Aynı kutuya kurtarma kodlarınızdan birini yazın. Kodlarınız da yoksa ekibinizdeki hesap sahibinden ya da Arvela'dan iki adımlı girişi sıfırlamasını isteyin.</p></details><p class="muted"><a href="/giris">Baştan başla</a></p>`);

// Şifreyi doğrulayan her yol (giriş, davet, şifre yenileme) buradan geçer
export async function signIn(res, uid) {
  const u = await load(uid); if (!u?.totp_at) return startSession(res, uid, '/');
  send(res, 200, codeForm(sealJson({ k: 'giris', u: u.id, p: sha(u.pass_hash).slice(0, 16), x: Date.now() + 10 * 60e3 })), undefined, NOSTORE);
}

export const canResetTwo = (ctx, u) => !!u?.totp_at && u.id !== ctx.user.id && (ctx.admin || !(u.platform_admin || ADMINS.includes(u.email.toLowerCase())));
export async function resetTwo(ctx, u) {
  if (!canResetTwo(ctx, u)) throw new HttpError(400, 'İki adımlı giriş sıfırlanamadı.');
  await q(`UPDATE users SET ${CLEAR} WHERE id=$1`, [u.id]); await audit(ctx, 'user.2fa_reset', { id: u.id });
  tell(u, 'İki adımlı giriş sıfırlandı', [`${ctx.user.name} hesabınızdaki iki adımlı girişi kapattı. Artık yalnız şifrenizle girersiniz; Hesabım sayfasından yeniden açabilirsiniz.`]);
}

export async function twoCard(ctx) {
  const u = await load(ctx.user.id); const f = csrf(ctx); if (!u.totp_at && !vaultReady()) return '';
  if (!u.totp_at) return `<section class="card stack" id="iki-adim"><h2>İki adımlı giriş</h2><p class="muted" style="margin:0">Şifreniz çalınsa bile hesabınıza girilemez: girişte telefonunuzdaki doğrulama uygulamasının kodu da sorulur. İsteğe bağlıdır, kurulumu yaklaşık iki dakika sürer.</p><div><a class="btn gold" href="/hesabim/iki-adim">Kur</a></div></section>`;
  const n = u.backup_codes.length; const pw = '<label>Şifreniz<input type="password" name="current" required autocomplete="current-password"></label>';
  return `<section class="card stack" id="iki-adim"><h2>🔐 İki adımlı giriş açık</h2><p class="${n < 3 ? 'note' : 'muted'}" style="margin:0">${n} kullanılmamış kurtarma kodunuz var.${n < 3 ? ' Telefonunuzu kaybederseniz hesabınıza girebilmek için yeni kod alın.' : ''}</p>
<details><summary>Yeni kurtarma kodları al</summary><form class="stack" method="post" action="/hesabim/iki-adim/kodlar" style="margin-top:12px">${f}<p class="muted" style="margin:0">Eski kodlar geçersiz olur.</p>${pw}<div><button class="ghost">Yeni kodları göster</button></div></form></details>
<details><summary>İki adımlı girişi kapat</summary><form class="stack" method="post" action="/hesabim/iki-adim/kapat" style="margin-top:12px">${f}${pw}<label>Uygulamadaki kod ya da kurtarma kodu<input name="kod" ${INPUT}></label><div><button class="ghost">Kapat</button></div></form></details></section>`;
}

export function register() {
  route('POST', '/giris/kod', async (ctx, res) => {
    const raw = String(ctx.body.adim || ''); const t = openJson(raw); const u = t?.k === 'giris' && t.x > Date.now() ? await load(t.u) : null;
    if (!u || sha(u.pass_hash).slice(0, 16) !== t.p) return redirect(res, '/giris');
    if (!u.totp_at) return startSession(res, u.id, '/'); // bu arada yönetici sıfırladı
    if (failCount('2a:' + u.id) >= 6) return send(res, 429, codeForm(raw, TOO), undefined, NOSTORE);
    failHit('2a:' + u.id); // önce say: aynı anda gelen denemeler sınırı aşamasın
    const how = await passCode(u, ctx.body.kod); if (!how) return send(res, 401, codeForm(raw, 'Kod hatalı ya da kullanılmış. Uygulamadaki yeni kodu bekleyip tekrar deneyin.'), undefined, NOSTORE);
    if (how === 'kurtarma') { await audit(asCtx(u), 'user.2fa_backup', {}); tell(u, 'Kurtarma koduyla giriş yapıldı', [`Kalan kurtarma kodunuz: ${u.backup_codes.length - 1}.`]); }
    await startSession(res, u.id, '/');
  }, { open: true });

  const page = (ctx, res, body, status = 200) => send(res, status, layout(ctx, 'İki adımlı giriş', `<div class="page-head"><div><p class="muted" style="margin:0"><a href="/hesabim">Hesabım</a></p><h1>İki adımlı giriş</h1></div></div>${body}`, '/hesabim'), undefined, NOSTORE);
  const askPass = (ctx, err = '') => `<form class="card stack two" method="post" action="/hesabim/iki-adim">${csrf(ctx)}<h2>1. Uygulamayı hazırlayın</h2><p>Telefonunuzda bir doğrulama uygulaması olmalı: Google Authenticator, Microsoft Authenticator ya da iPhone'un Parolalar uygulaması olur.</p>${err ? `<div class="err">${esc(err)}</div>` : ''}<label>Devam etmek için şifreniz<input type="password" name="current" required autocomplete="current-password"></label><div><button class="gold">Devam et</button></div></form>`;
  const scan = (ctx, u, secret, err = '') => { const uri = otpUri(secret, u.email);
    return `<form class="card stack two" method="post" action="/hesabim/iki-adim/ac">${csrf(ctx)}<h2>2. Kodu uygulamaya ekleyin</h2><p>Uygulamada "+" ile hesap ekleyin ve bu kareyi okutun.</p><div class="two-qr">${qrSvg(uri, 'Doğrulama uygulaması için QR kod')}</div>
<p><a class="btn ghost" href="${esc(uri)}">Bu telefondaki uygulamada aç</a></p><details><summary>Kareyi okutamıyorum</summary><p>Uygulamada "kurulum anahtarı gir" seçeneğine bunu yazın:</p><p><code id="anahtar">${secret.match(/.{4}/g).join(' ')}</code></p><button type="button" class="ghost" data-copy="#anahtar">Anahtarı kopyala</button></details>
<h2>3. Uygulamadaki kodu yazın</h2>${err ? `<div class="err">${esc(err)}</div>` : ''}<input type="hidden" name="kur" value="${esc(sealJson({ k: 'kur', u: u.id, s: secret, x: Date.now() + 30 * 60e3 }))}"><label>6 haneli kod<input class="otp" name="kod" ${INPUT}></label><div><button class="gold">Doğrula ve aç</button></div></form>`; };
  const showCodes = (codes, first) => `<section class="card stack two"><h2>${first ? '✅ İki adımlı giriş açıldı' : 'Yeni kurtarma kodlarınız'}</h2><p><strong>Bu kodları şimdi saklayın; bir daha gösterilmez.</strong> Telefonunuz yanınızda değilse her biri bir kez giriş yapmanızı sağlar.</p><pre class="codes" id="kodlar">${codes.join('\n')}</pre><div class="row"><button type="button" class="ghost" data-copy="#kodlar">Kodları kopyala</button><a class="btn gold" href="/hesabim#iki-adim">Kodları sakladım</a></div></section>`;
  const pass = async (ctx) => { const u = await load(ctx.user.id); guard(u.id); if (checkPassword(String(ctx.body.current || ''), u.pass_hash)) return u; failHit('2a:' + u.id); return null; };

  route('GET', '/hesabim/iki-adim', async (ctx, res) => (await load(ctx.user.id)).totp_at || !vaultReady() ? redirect(res, '/hesabim#iki-adim') : page(ctx, res, askPass(ctx)));
  route('POST', '/hesabim/iki-adim', async (ctx, res) => {
    if (!vaultReady()) throw new HttpError(503, 'İki adımlı giriş bu sunucuda henüz etkin değil.');
    const u = await pass(ctx); if (!u) return page(ctx, res, askPass(ctx, 'Şifre hatalı.'), 400); if (u.totp_at) return redirect(res, '/hesabim#iki-adim');
    page(ctx, res, scan(ctx, u, newSecret()));
  });
  route('POST', '/hesabim/iki-adim/ac', async (ctx, res) => {
    const t = openJson(ctx.body.kur); const u = await load(ctx.user.id); if (t?.k !== 'kur' || t.u !== u.id || t.x < Date.now() || u.totp_at) return redirect(res, '/hesabim#iki-adim');
    const step = matchStep(t.s, ctx.body.kod); if (!step) return page(ctx, res, scan(ctx, u, t.s, 'Kod eşleşmedi. Telefonunuzun saati otomatik ayarda olmalı; uygulamadaki yeni kodu yazın.'), 400);
    const codes = newBackupCodes(); if (!await one('UPDATE users SET totp_enc=$1, totp_at=now(), totp_step=$2, backup_codes=$3 WHERE id=$4 AND totp_at IS NULL RETURNING id', [seal(t.s), step, codes.map(backupHash), u.id])) return redirect(res, '/hesabim#iki-adim');
    await q('DELETE FROM sessions WHERE user_id=$1 AND id<>$2', [u.id, ctx.session.id]); await audit(asCtx(u), 'user.2fa_on', {});
    tell(u, 'İki adımlı giriş açıldı', ['Artık girişte şifrenizden sonra doğrulama uygulamanızdaki kod da istenecek. Diğer cihazlardaki oturumlar kapatıldı.']); page(ctx, res, showCodes(codes, true));
  });
  route('POST', '/hesabim/iki-adim/kodlar', async (ctx, res) => {
    const u = await pass(ctx); if (!u) throw new HttpError(400, 'Şifre hatalı.'); if (!u.totp_at) return redirect(res, '/hesabim#iki-adim');
    const codes = newBackupCodes(); await q('UPDATE users SET backup_codes=$1 WHERE id=$2 AND totp_at IS NOT NULL', [codes.map(backupHash), u.id]); await audit(asCtx(u), 'user.2fa_codes', {}); tell(u, 'Yeni kurtarma kodları alındı', ['Eski kurtarma kodlarınız artık geçersiz.']); page(ctx, res, showCodes(codes, false));
  });
  route('POST', '/hesabim/iki-adim/kapat', async (ctx, res) => {
    const u = await pass(ctx); if (!u) throw new HttpError(400, 'Şifre hatalı.'); if (!u.totp_at) return redirect(res, '/hesabim#iki-adim');
    failHit('2a:' + u.id); if (!await passCode(u, ctx.body.kod)) throw new HttpError(400, 'Kod hatalı ya da kullanılmış.');
    await q(`UPDATE users SET ${CLEAR} WHERE id=$1`, [u.id]); await audit(asCtx(u), 'user.2fa_off', {}); tell(u, 'İki adımlı giriş kapatıldı', ['Artık yalnız şifrenizle giriş yapılır.']); redirect(res, '/hesabim?ok=1');
  });
}
