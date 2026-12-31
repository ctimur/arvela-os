// Arvela Social 0.11 — yeni başlayanlar için adım adım marka kurulumu (logo ve marka görselleri zorunlu), Yol haritası ve Sözlük.
import { route, send, redirect, audit, need, needUsable } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf } from './ui.mjs';
import { esc, nn, clip, HttpError } from './lib.mjs';
import { PLATFORMS } from './plans.mjs';
import { FONTS, brandColors } from './templates.mjs';
import { saveImage } from './media.mjs';
import { saveLogo } from './brands.mjs';
import { setupFor, flowFor } from './agency-data.mjs';
import { SETUP_STEPS, MIN_VISUALS, TONE_CARDS, SECTORS, journey, GLOSSARY } from './setup-core.mjs';
import { settingsFor } from './guide.mjs';

const HEX = /^#[0-9a-fA-F]{6}$/;
const STEP_KEYS = [...SETUP_STEPS.map(s => s.k), 'ozet'];
const COLOR_ROLES = [['primary', 'Ana renk'], ['accent', 'Vurgu rengi'], ['bg', 'Açık zemin'], ['text', 'Yazı rengi']];

// Kurulum tamamlanmadan içerik üretimi açılmaz: ajan işleri, aylık plan, otomatik pilot
export async function requireSetup(ctx, res) {
  const st = ctx.brand ? await setupFor(ctx.brand.id) : null;
  if (st && !st.ready) { redirect(res, '/marka-kurulum?eksik=1'); return false; }
  return true;
}

function stepBody(ctx, k, b, st, extra) {
  const f = csrf(ctx); const c = brandColors(b);
  if (k === 'isletme') return `<label>Markanızın adı<input name="name" required maxlength="80" value="${esc(b.name)}"></label>
<label>Ne iş yapıyorsunuz?<input name="sector" required maxlength="80" list="sektorler" value="${esc(b.sector || '')}" placeholder="Örn. Kafe, diş kliniği, giyim mağazası"></label><datalist id="sektorler">${SECTORS.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
<label>Ne satıyorsunuz, en çok neyle tanınıyorsunuz?<textarea name="offer" required rows="3" maxlength="1000" placeholder="Örn. Kendi kavurduğumuz kahveler, ev yapımı tatlılar. Hafta sonu kahvaltımız çok sevilir.">${esc(b.offer || '')}</textarea></label>
<label>Web siteniz <small class="muted">(varsa)</small><input name="website" maxlength="200" inputmode="url" value="${esc(b.website || '')}" placeholder="https://"></label>`;
  if (k === 'kitle') return `<p class="muted" style="margin:0">Birkaç cümle yeterli. Şunları düşünün: Kimler alıyor? Yaşları? Nerede yaşıyorlar? Neden sizi seçiyorlar?</p>
<label>Müşterileriniz kimler?<textarea name="audience" required rows="5" maxlength="1000" placeholder="Örn. Çoğunlukla 25–40 yaş arası, yakındaki ofislerde çalışan ve sabah işe giderken kahve alan kişiler. Hafta sonu aileler geliyor. Lezzet ve güler yüze önem veriyorlar.">${esc(b.audience || '')}</textarea></label>`;
  if (k === 'logo') return `<div class="su-logo">${b.logo_id ? `<img src="/medya/${b.logo_id}" alt="Mevcut logo">` : '<span class="su-ph" aria-hidden="true">🔰</span>'}<div>
<strong>${b.logo_id ? '✓ Logo yüklü' : 'Logo gerekli'}</strong><p class="muted" style="margin:2px 0 0">${b.logo_id ? 'Değiştirmek için yeni dosya seçin.' : 'Arka planı şeffaf PNG en iyisidir; JPG de olur. En çok 2 MB.'}</p></div></div>
<label>Logo dosyası<input type="file" name="logo" accept="image/png,image/jpeg,image/webp" data-logo-colors ${b.logo_id ? '' : 'required'}></label>
<fieldset class="su-colors"><legend>Marka renkleri <small class="muted">· logoyu seçince kendiliğinden önerilir, isterseniz değiştirin</small></legend>
<div class="row">${COLOR_ROLES.map(([r, l]) => `<label>${l}<input type="color" name="c_${r}" value="${c[r]}" data-role="${r}"></label>`).join('')}</div></fieldset>
<fieldset class="su-cards"><legend>Yazı stili</legend><div class="su-grid">${Object.entries(FONTS).map(([fk, v]) => `<label class="su-card"><input type="radio" name="font" value="${fk}"${(b.font || 'modern') === fk ? ' checked' : ''}><span style="font-family:${esc(v.css)};font-size:22px">Aa</span><b>${esc(v.name)}</b></label>`).join('')}</div></fieldset>`;
  if (k === 'gorseller') return `<div class="su-count${st.visuals >= MIN_VISUALS ? ' ok' : ''}"><b>${st.visuals}</b> / ${MIN_VISUALS} fotoğraf${st.visuals >= MIN_VISUALS ? ' ✓ Yeterli; dilediğiniz kadar ekleyebilirsiniz.' : ` · ${MIN_VISUALS - st.visuals} tane daha gerekli`}</div>
<p class="muted" style="margin:0">Telefonunuzla çektiğiniz fotoğraflar yeterli: 📦 ürünleriniz, 🏠 mekânınız ya da ofisiniz, 🙋 siz ve ekibiniz, 🛠️ işinizi yaparken. Birden çok seçebilirsiniz.</p>
<label>Fotoğraf seçin<input type="file" name="files" accept="image/*" multiple ${st.visuals >= MIN_VISUALS ? '' : 'required'}></label>
${extra.visuals.length ? `<div class="su-thumbs">${extra.visuals.map(m => `<figure><img src="/medya/${m.id}?k=1" alt="${esc(m.name || 'Marka görseli')}" loading="lazy">${m.used ? '' : `<button class="su-del" form="sil-${m.id}" aria-label="Fotoğrafı kaldır" data-confirm="Bu fotoğraf kaldırılsın mı?">✕</button>`}</figure>`).join('')}</div>` : ''}`;
  if (k === 'ses') return `<fieldset class="su-cards"><legend>Paylaşımlarınız nasıl konuşsun?</legend><div class="su-tones">${Object.entries(TONE_CARDS).map(([tk, [e, t, ex]]) => `<label class="su-card su-tone"><input type="radio" name="tone" value="${tk}"${(b.tone || 'samimi') === tk ? ' checked' : ''}><span class="su-e" aria-hidden="true">${e}</span><span><b>${esc(t)}</b><small>“${esc(ex)}”</small></span></label>`).join('')}</div></fieldset>
<label class="chk"><input type="checkbox" name="emoji" value="1"${b.emoji !== false ? ' checked' : ''}> Paylaşımlarda emoji kullanılabilir 😊</label>
<details class="su-more"><summary>İsterseniz daha fazlası</summary><label>Nasıl konuşuruz? <small class="muted">(örn. “siz” deriz, kısa cümleler)</small><textarea name="voice_notes" rows="2" maxlength="2000">${esc(b.voice_notes || '')}</textarea></label>
<label>Asla kullanmayacağımız sözler <small class="muted">(her satıra bir)</small><textarea name="banned" rows="2" maxlength="1000" placeholder="en ucuz&#10;garantili">${esc(b.banned || '')}</textarea></label></details>`;
  if (k === 'hesaplar') return `${extra.accounts.length ? `<ul class="su-acc">${extra.accounts.map(a => `<li>✓ <b>${esc(PLATFORMS[a.platform]?.name || a.platform)}</b> ${esc(a.handle)}</li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Henüz hesap eklenmedi.</p>'}
<p class="muted" style="margin:0">Hangi platformda paylaşım yapalım? Kullanıcı adınızı yazmanız yeterli. Otomatik paylaşım için hesabı daha sonra <a href="/kanallar">Sosyal hesaplar</a> sayfasından bağlarsınız.</p>
<div class="row"><label>Platform<select name="platform">${Object.entries(PLATFORMS).map(([pk, v]) => `<option value="${pk}">${esc(v.name)}</option>`).join('')}</select></label><label>Kullanıcı adı<input name="handle" maxlength="80" placeholder="@markaniz"></label></div>`;
  // özet
  return `<ul class="su-sum">${st.steps.map(s => `<li class="${s.done ? 'ok' : s.req ? 'bad' : ''}"><span aria-hidden="true">${s.done ? '✅' : s.req ? '⛔' : '➖'}</span><div><b>${esc(s.t)}</b>${s.req ? '' : ' <small class="muted">(isteğe bağlı)</small>'}<small>${s.done ? 'Tamam' : s.req ? 'Eksik: bu adım zorunlu' : 'Daha sonra da yapabilirsiniz'}</small></div><a class="btn ghost sm" href="/marka-kurulum?adim=${s.k}">${s.done ? 'Düzenle' : 'Tamamla'}</a></li>`).join('')}</ul>
${st.ready ? `<div class="flash">🎉 Markanız hazır. Şimdi ${ctx.admin ? 'markayı yakından tanıyacağımız kısa görüşmeye' : 'ilk aylık planınıza'} geçebilirsiniz.</div>` : `<div class="note">Zorunlu adımlar tamamlanmadan içerik planı hazırlanamaz. Logo ve fotoğraflar her görselin temelidir.</div>`}`;
}

export function register() {
  route('GET', '/marka-kurulum', async (ctx, res) => {
    if (ctx.user.role === 'approver') return redirect(res, '/');
    if (!ctx.brand) return redirect(res, '/markalar');
    // Marka kartından gelindiyse o markayı seç (kurulum seçili markada çalışır)
    const pick = ctx.brands.find(x => x.id === Number(ctx.url.searchParams.get('marka')));
    if (pick) return redirect(res, '/marka-kurulum', { 'Set-Cookie': `sb=${pick.id}; Path=/; SameSite=Lax; Max-Age=31536000` });
    const st = await setupFor(ctx.brand.id); const b = st.brand;
    const k = STEP_KEYS.includes(ctx.url.searchParams.get('adim')) ? ctx.url.searchParams.get('adim') : st.first;
    const i = STEP_KEYS.indexOf(k); const step = SETUP_STEPS[i]; const prev = STEP_KEYS[i - 1]; const next = STEP_KEYS[i + 1];
    const extra = { visuals: k === 'gorseller' ? await all(`SELECT id, name, (SELECT count(*) FROM posts p WHERE m.id = ANY(p.media_ids))::int used FROM media m WHERE brand_id=$1 AND kind='upload' ORDER BY id DESC LIMIT 60`, [b.id]) : [],
      accounts: k === 'hesaplar' ? await all('SELECT platform, handle FROM accounts WHERE brand_id=$1 ORDER BY id', [b.id]) : [] };
    const f = csrf(ctx);
    const pills = `<ol class="su-pills" aria-label="Kurulum adımları">${st.steps.map((s, j) => `<li class="${s.done ? 'done' : ''}${s.k === k ? ' cur' : ''}"><a href="/marka-kurulum?adim=${s.k}"${s.k === k ? ' aria-current="step"' : ''}><span aria-hidden="true">${s.done ? '✓' : s.e}</span><small>${j + 1}. ${esc(s.t)}${s.req ? '' : ''}</small></a></li>`).join('')}<li class="${k === 'ozet' ? 'cur' : ''}${st.ready ? ' done' : ''}"><a href="/marka-kurulum?adim=ozet"><span aria-hidden="true">🏁</span><small>Bitti</small></a></li></ol>`;
    const title = step ? step.t : 'Son kontrol';
    const head = `<div class="su-head"><p class="eyebrow">🧩 Marka kurulumu · ${esc(b.name)} · %${st.pct}</p><div class="prog" role="progressbar" aria-valuenow="${st.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Kurulum ilerlemesi"><span style="width:${st.pct}%"></span></div>${pills}</div>`;
    const warn = ctx.url.searchParams.get('eksik') === '1' && !st.ready ? `<div class="err">Paylaşım hazırlamadan önce marka kurulumunu tamamlayalım. Eksik: ${st.missing.map(s => esc(s.t)).join(', ')}.</div>` : '';
    const delForms = extra.visuals.filter(m => !m.used).map(m => `<form id="sil-${m.id}" method="post" action="/medya/${m.id}/sil" hidden>${f}<input type="hidden" name="back" value="/marka-kurulum?adim=gorseller"></form>`).join('');
    const submit = k === 'ozet' ? (st.ready ? `<button class="gold">${ctx.admin ? 'Marka DNA görüşmesine geç →' : 'Aylık plana geç →'}</button>` : `<a class="btn gold" href="/marka-kurulum?adim=${st.first}">Eksik adıma git →</a>`)
      : `<button class="gold">Kaydet ve devam et →</button>`;
    const skip = step && !step.req && next ? `<a class="su-skip" href="/marka-kurulum?adim=${next}">Şimdilik geç</a>` : '';
    send(res, 200, layout(ctx, 'Marka kurulumu', `${head}${warn}<form class="card su-step stack" method="post" action="/marka-kurulum" enctype="multipart/form-data" data-busy="Kaydediliyor…"${k === 'gorseller' ? ' data-jpeg' : ''}>${f}<input type="hidden" name="adim" value="${k}">
<div class="su-t"><span class="su-big" aria-hidden="true">${step ? step.e : '🏁'}</span><div><h1>${esc(title)}${step?.req ? ' <span class="badge warn">Zorunlu</span>' : step ? ' <span class="badge">İsteğe bağlı</span>' : ''}</h1>${step ? `<p class="muted" style="margin:2px 0 0">${esc(step.d)}</p>` : '<p class="muted" style="margin:2px 0 0">Her şey yerinde mi? Eksik kalan zorunlu adım varsa tamamlayın.</p>'}</div></div>
${stepBody(ctx, k, b, st, extra)}
<div class="su-act">${prev ? `<a class="btn ghost" href="/marka-kurulum?adim=${prev}">← Geri</a>` : ''}${skip}${submit}</div></form>${delForms}`, '/marka-kurulum'));
  });

  route('POST', '/marka-kurulum', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka oluşturun.');
    const id = ctx.brand.id; const b = ctx.body; const k = String(b.adim || '');
    if (k === 'isletme') {
      if (!nn(b.name) || !nn(b.sector) || !nn(b.offer)) throw new HttpError(400, 'Marka adı, ne iş yaptığınız ve ne sattığınız gerekli.');
      await q('UPDATE brands SET name=$1, sector=$2, offer=$3, website=$4 WHERE id=$5 AND workspace_id=$6', [clip(nn(b.name), 80), clip(nn(b.sector), 80), clip(nn(b.offer), 1000), clip(nn(b.website), 200), id, ctx.ws.id]);
    } else if (k === 'kitle') {
      if (!nn(b.audience)) throw new HttpError(400, 'Müşterilerinizi birkaç cümleyle anlatın.');
      await q('UPDATE brands SET audience=$1 WHERE id=$2 AND workspace_id=$3', [clip(nn(b.audience), 1000), id, ctx.ws.id]);
    } else if (k === 'logo') {
      const file = ctx.files.find(x => x.field === 'logo' && x.data?.length);
      if (file) await saveLogo(ctx.ws.id, id, file, ctx.user.id);
      else if (!(await one('SELECT logo_id FROM brands WHERE id=$1', [id]))?.logo_id) throw new HttpError(400, 'Logo zorunlu. Lütfen logo dosyanızı seçin.');
      const colors = Object.fromEntries(COLOR_ROLES.map(([r]) => [r, HEX.test(b['c_' + r] || '') ? b['c_' + r] : null]).filter(([, v]) => v));
      await q('UPDATE brands SET colors=$1, font=$2 WHERE id=$3 AND workspace_id=$4', [JSON.stringify(colors), FONTS[b.font] ? b.font : 'modern', id, ctx.ws.id]);
    } else if (k === 'gorseller') {
      const files = ctx.files.filter(x => x.field === 'files' && x.data?.length).slice(0, 20);
      for (const x of files) await saveImage(ctx, x.data, x.name, 'upload', id);
      if (files.length) await audit(ctx, 'media.upload', { n: files.length, setup: true });
      const n = (await one(`SELECT count(*)::int n FROM media WHERE brand_id=$1 AND kind='upload'`, [id])).n;
      if (n < MIN_VISUALS) return redirect(res, '/marka-kurulum?adim=gorseller'); // eksikse aynı adımda kal
    } else if (k === 'ses') {
      await q('UPDATE brands SET tone=$1, emoji=$2, voice_notes=$3, banned=$4 WHERE id=$5 AND workspace_id=$6', [TONE_CARDS[b.tone] ? b.tone : 'samimi', b.emoji === '1', clip(nn(b.voice_notes), 2000), clip(nn(b.banned), 1000), id, ctx.ws.id]);
    } else if (k === 'hesaplar') {
      if (nn(b.handle)) {
        if (!PLATFORMS[b.platform]) throw new HttpError(400, 'Platform seçin.');
        const n = (await one('SELECT count(*)::int n FROM accounts a JOIN brands b ON b.id=a.brand_id WHERE b.workspace_id=$1', [ctx.ws.id])).n;
        if (n >= ctx.lim.accounts) throw new HttpError(402, `Paketiniz ${ctx.lim.accounts} sosyal hesap içeriyor.`);
        await q('INSERT INTO accounts (brand_id, platform, handle) VALUES ($1,$2,$3)', [id, b.platform, clip(nn(b.handle), 80)]);
        return redirect(res, '/marka-kurulum?adim=hesaplar'); // başka hesap da eklenebilsin
      }
    } else if (k === 'ozet') {
      const st = await setupFor(id); if (!st.ready) return redirect(res, `/marka-kurulum?adim=${st.first}`);
      await audit(ctx, 'brand.setup', { id });
      return redirect(res, ctx.admin ? '/dna' : ctx.ws.ai_consent_at ? '/planla' : '/yapay-zeka');
    } else throw new HttpError(400, 'Geçersiz adım.');
    await audit(ctx, 'brand.setup.step', { id, step: k });
    redirect(res, `/marka-kurulum?adim=${STEP_KEYS[STEP_KEYS.indexOf(k) + 1] || 'ozet'}`);
  });

  // Yol haritası: sistemi hiç bilmeyen biri için büyük resim ve tek düğmeli sıradaki iş
  route('GET', '/baslangic', async (ctx, res) => {
    const b = ctx.brand;
    if (!b) return send(res, 200, layout(ctx, 'Yol haritası', `<section class="hero"><p class="eyebrow">👋 Hoş geldiniz</p><h1>Önce markanızı ekleyelim</h1><p class="sub">Birkaç kısa adımda markanızı tanıtacaksınız; gerisini birlikte yürütürüz.</p>${ctx.user.role === 'owner' ? `<form method="post" action="/markalar" class="row">${csrf(ctx)}<input name="name" maxlength="80" required placeholder="Markanızın adı" aria-label="Markanızın adı"><button class="gold">Başla →</button></form>` : ''}</section>`, '/baslangic'));
    const s = ctx.flow || await flowFor(ctx); const rows = journey(s, { admin: ctx.admin }); const doneN = rows.filter(r => r.st === 2).length;
    send(res, 200, layout(ctx, 'Yol haritası', `<div class="page-head"><div><h1>Yol haritası</h1><p>${esc(b.name)} · ${doneN} / ${rows.length} aşama tamam. Sosyal medya bilgisi gerekmez; her aşamada ne yapacağınızı söyleriz.</p></div></div>
<ol class="journey">${rows.map((r, i) => `<li class="j-${r.st === 2 ? 'ok' : r.st === 1 ? 'go' : 'no'}${r.cur ? ' cur' : ''}"><span class="j-n" aria-hidden="true">${r.st === 2 ? '✓' : r.e}</span><div class="j-b"><small>${i + 1}. aşama · ${r.st === 2 ? 'Tamam' : r.st === 1 ? 'Sürüyor' : 'Sırada'}</small><b>${esc(r.t)}</b><p>${esc(r.d)}</p>${r.cur ? '<span class="badge gold">Şu an buradasınız</span>' : ''}</div><a class="btn ${r.cur ? 'gold' : 'ghost'} sm" href="${esc(r.href)}">${esc(r.label)}${r.cur ? ' →' : ''}</a></li>`).join('')}</ol>
<p class="muted center">Bir kelimeyi anlamadınız mı? <a href="/sozluk">Sözlüğe bakın</a> · Her sayfadaki <b>?</b> düğmesi o sayfanın nasıl kullanıldığını anlatır.</p>`, '/baslangic'));
  });

  route('GET', '/sozluk', async (ctx, res) => {
    send(res, 200, layout(ctx, 'Sözlük', `<div class="page-head"><div><h1>Sözlük</h1><p>Ekranlarda geçen kelimelerin sade açıklamaları.</p></div></div>
<dl class="gloss card">${GLOSSARY.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`, '/sozluk'));
  });
  // 0.13: Ayarlar merkezi — menüden çıkan seyrek sayfalar kartlarla
  route('GET', '/ayarlar', async (ctx, res) => {
    need(ctx); const groups = settingsFor({ admin: ctx.admin && ctx.user.role !== 'approver', owner: ctx.user.role === 'owner' });
    send(res, 200, layout(ctx, 'Ayarlar', `<div class="page-head"><div><h1>Ayarlar</h1><p>Her gün kullanmadığınız sayfalar burada. Günlük işler menüdeki altı başlıkta.</p></div></div>
${groups.map(([g, items]) => `<section class="set-g"><h2>${esc(g)}</h2><div class="set-grid">${items.map(([href, e, t, d]) => `<a class="set-c" href="${href}"><span class="set-e" aria-hidden="true">${e}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></a>`).join('')}</div></section>`).join('')}`, '/ayarlar'));
  });
}
