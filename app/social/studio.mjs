// Arvela Social — "Galeri" ekranları (0.14): Stüdyo, Onay duvarı, Marka duvarı ve gönderinin yandan açılan paneli.
import { route, send, redirect, audit, need, needUsable } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf } from './ui.mjs';
import { esc, clip, HttpError, fmtDateTime, toLocalInput, fromLocalInput } from './lib.mjs';
import { transition } from './plans.mjs';
import { postFor, setStatus } from './posts.mjs';
import { setupFor } from './agency-data.mjs';
import { TONE_CARDS } from './setup-core.mjs';
import { brandColors } from './templates.mjs';
import { ring, meters, emojiFor } from './viz.mjs';
import { pic, phases, stateLabel, stateEmoji, titleOf, nextStep, nextButton, safeBack, withDone, doneCode } from './galeri.mjs';

const lastFix = async (ids) => new Map((ids.length ? await all(`SELECT DISTINCT ON (post_id) post_id, author, body FROM post_notes WHERE post_id = ANY($1::int[]) AND kind IN ('duzeltme','musteri') ORDER BY post_id, id DESC`, [ids]) : []).map(n => [n.post_id, n]));
const fixForm = (ctx, p, back) => transition('duzeltme', p, ctx.user.role, ctx.lim).error ? '' : `<details class="fix"><summary>Düzeltme iste</summary><form method="post" action="/gonderi/${p.id}/durum">${csrf(ctx)}<input type="hidden" name="action" value="duzeltme"><input type="hidden" name="back" value="${esc(back)}"><label>Ne değişsin?<textarea name="comment" rows="2" maxlength="1000" required placeholder="Örn. Metin biraz kısalsın."></textarea></label><button class="gold">Gönder</button></form></details>`;

export function register() {
  // ---------- Stüdyo: fikirden taslağa ----------
  route('GET', '/studyo', async (ctx, res) => {
    if (ctx.user.role === 'approver') return redirect(res, '/onaylar'); if (!ctx.brand) return redirect(res, '/baslangic');
    const [rows, mix] = await Promise.all([
      all(`SELECT * FROM posts WHERE brand_id=$1 AND status IN ('duzeltme','taslak','fikir') ORDER BY CASE status WHEN 'duzeltme' THEN 0 WHEN 'taslak' THEN 1 ELSE 2 END, scheduled_at NULLS LAST, id DESC LIMIT 60`, [ctx.brand.id]),
      all(`SELECT pillar, count(*)::int n FROM posts WHERE brand_id=$1 AND status<>'iptal' AND pillar IS NOT NULL AND scheduled_at > now() - interval '30 days' GROUP BY pillar ORDER BY n DESC LIMIT 6`, [ctx.brand.id])]);
    const fix = await lastFix(rows.filter(p => p.status === 'duzeltme').map(p => p.id));
    const work = rows.filter(p => p.status !== 'fikir'), ideas = rows.filter(p => p.status === 'fikir');
    const card = (p) => { const note = fix.get(p.id);
      return `<article class="ms"><a class="im" href="/gonderi/${p.id}" data-panel tabindex="-1" aria-hidden="true">${pic(p)}</a><div class="ms-b"><h3><a href="/gonderi/${p.id}" data-panel>${esc(titleOf(p))}</a></h3>
<p class="${note ? 'fx' : 'muted'}">${note ? `✏️ ${esc(String(note.body).slice(0, 120))}` : `${stateEmoji(p.status)} ${stateLabel[p.status]}${p.scheduled_at ? ' · ' + fmtDateTime(p.scheduled_at) : ''}`}</p>${ctx.lim.usable ? nextButton(p, ctx, csrf(ctx), '/studyo') : ''}</div></article>`; };
    const plan = ctx.admin ? ['/ajans#isler', 'Ayın planını hazırlat'] : ctx.ws.ai_consent_at ? ['/planla', 'Ayın planını hazırlat'] : ['/yapay-zeka', 'Yapay zekâyı açın'];
    send(res, 200, layout(ctx, 'Stüdyo', `<h1 class="sr">Stüdyo</h1>
${ctx.lim.usable ? `<form class="comp" method="post" action="/gonderi/yeni">${csrf(ctx)}<label for="yeni-baslik">Bugün ne anlatalım?</label><div><input id="yeni-baslik" name="title" maxlength="120" required placeholder="Örn. Hafta sonu kahvaltısı" autocomplete="off"><button class="gold">Hazırla</button></div><p>Metni ve görseli açılan sayfada birlikte tamamlarız. Tek tek uğraşmak istemezseniz <a href="${plan[0]}">${plan[1]}</a>.</p></form>` : ''}
${work.length ? `<section class="stack"><h2>Hazırlananlar</h2><div class="mas">${work.map(card).join('')}</div></section>` : `<div class="none"><span aria-hidden="true">🎨</span><h2>Masanız boş</h2><p>Yukarıya bir konu yazın ya da ayın planını hazırlatın; taslaklar burada birikir.</p></div>`}
${ideas.length ? `<section class="stack"><h2>Fikirler</h2><div class="mas">${ideas.map(card).join('')}</div></section>` : ''}
${mix.length > 1 ? `<section class="card"><h2>Neleri anlatıyorsunuz?</h2><p class="muted">Son 30 gün ve planlanan gönderilerin konulara dağılımı. Bir konu çok öndeyse diğerlerine yer açın.</p>${meters(mix.map(m => ({ label: `${emojiFor(m.pillar)} ${m.pillar}`, value: m.n })), { unit: '' })}</section>` : ''}`, '/studyo'));
  });

  // ---------- Onay duvarı ----------
  route('GET', '/onaylar', async (ctx, res) => {
    if (!ctx.brand) return redirect(res, '/baslangic');
    const noFlow = !ctx.lim.approvals; // Solo paket: onay adımı yok, hazır taslaklar doğrudan onaylanır
    const many = ctx.brands.length > 1; const every = many && ctx.url.searchParams.get('marka') === 'hepsi'; const here = every ? '/onaylar?marka=hepsi' : '/onaylar';
    const WAIT = noFlow ? `p.status IN ('taslak','duzeltme') AND coalesce(p.caption,'')<>'' AND cardinality(p.media_ids)>0` : `p.status='onay'`;
    const [rows, n, m] = await Promise.all([
      all(`SELECT p.*, b.name brand FROM posts p JOIN brands b ON b.id=p.brand_id WHERE p.workspace_id=$1 AND ($2::int IS NULL OR p.brand_id=$2) AND ${WAIT} ORDER BY p.scheduled_at NULLS LAST, p.id LIMIT 60`, [ctx.ws.id, every ? null : ctx.brand.id]),
      one(`SELECT count(*)::int all_, count(*) FILTER (WHERE p.brand_id=$2)::int mine FROM posts p WHERE p.workspace_id=$1 AND ${WAIT}`, [ctx.ws.id, ctx.brand.id]),
      one(`SELECT count(*) FILTER (WHERE status IN ('onaylandi','paylasildi'))::int ok, count(*)::int n FROM posts WHERE brand_id=$1 AND status NOT IN ('iptal','fikir') AND date_trunc('month', scheduled_at AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul')`, [ctx.brand.id])]);
    const ok = rows.filter(p => !transition('onayla', p, ctx.user.role, ctx.lim).error); const f = csrf(ctx); const msg = ctx.url.searchParams.get('sonuc');
    const card = (p) => `<article class="wc"><a class="im" href="/gonderi/${p.id}" data-panel tabindex="-1" aria-hidden="true">${pic(p)}</a><div class="wc-b">${every ? `<span class="brandtag">${esc(p.brand)}</span>` : ''}<p class="muted">${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'}</p><h2>${esc(titleOf(p))}</h2><p class="wc-t">${esc(p.caption || '')}</p>
<div class="wc-a">${ok.includes(p) ? `<form method="post" action="/gonderi/${p.id}/durum">${f}<input type="hidden" name="action" value="onayla"><input type="hidden" name="back" value="${here}"><button class="gold">Onayla</button></form>` : '<p class="muted">Onay yetkilisi bekleniyor.</p>'}${fixForm(ctx, p, here)}</div></div></article>`;
    send(res, 200, layout(ctx, 'Onay', `<div class="page-head"><div><h1>${rows.length ? `${every ? n.all_ : n.mine} gönderi ${ok.length ? 'onayınızı' : 'onay'} bekliyor` : 'Onay bekleyen gönderi yok'}</h1><p>${rows.length ? 'Fotoğrafa dokunun, tamamını okuyun. Onayladığınız gönderi zamanı gelince yayına hazır olur.' : 'Yeni gönderiler onaya geldiğinde burada görünür.'}</p></div>
<div class="row">${m.n && !every ? `<span class="okr">${ring(m.ok / m.n * 100, { size: 60, stroke: 7, text: Math.round(m.ok / m.n * 100) + '%', label: 'Bu ay onaylanan' })}<small>bu ayın gönderisi<br>onaylandı</small></span>` : ''}${ctx.user.role === 'owner' && ctx.lim.clientLinks && !every ? `<a class="btn ghost" href="/markalar/${ctx.brand.id}#onay-baglantisi">Müşteriye bağlantı gönder</a>` : ''}
${ok.length > 1 && ctx.user.role !== 'approver' ? `<form method="post" action="/gonderiler/toplu" data-confirm="${every ? `${new Set(ok.map(p => p.brand_id)).size} markadan ` : ''}${ok.length} gönderinin hepsi onaylansın mı?">${f}<input type="hidden" name="action" value="onayla"><input type="hidden" name="back" value="${here}">${ok.map(p => `<input type="hidden" name="ids" value="${p.id}">`).join('')}<button class="gold">Hepsini onayla</button></form>` : ''}</div></div>
${many ? `<div><nav class="seg" aria-label="Hangi markalar"><a href="/onaylar"${every ? '' : ' class="on" aria-current="page"'}>${esc(ctx.brand.name)} (${n.mine})</a><a href="/onaylar?marka=hepsi"${every ? ' class="on" aria-current="page"' : ''}>Tüm markalar (${n.all_})</a></nav></div>` : ''}
${msg ? `<div class="flash">${esc(msg.slice(0, 600))}</div>` : ''}
${rows.length ? `<div class="wall">${rows.map(card).join('')}</div>` : `<div class="none"><span aria-hidden="true">🎉</span><h2>Hepsi tamam</h2><p>Sırada ne olduğunu takvimden görebilirsiniz.</p><a class="btn gold" href="/takvim">Takvime git</a></div>`}`, '/onaylar'));
  });

  // ---------- Marka duvarı ----------
  route('GET', '/markam', async (ctx, res) => {
    if (!ctx.brand) return redirect(res, '/baslangic');
    const su = await setupFor(ctx.brand.id); const b = su.brand; const c = brandColors(b); const tone = TONE_CARDS[b.tone]; const edit = ctx.user.role !== 'approver';
    const ph = await all(`SELECT id FROM media WHERE brand_id=$1 AND kind='upload' ORDER BY id DESC LIMIT 6`, [b.id]);
    const im = (i, cls = '') => ph[i] ? `<div class="${cls}"><img class="ph" src="/medya/${ph[i].id}" alt="Marka fotoğrafı" loading="lazy"></div>` : '';
    const tx = (cls, st, k, v) => v ? `<div class="tx ${cls}"${st ? ` style="${st}"` : ''}><span>${k}</span><b>${esc(v)}</b></div>` : '';
    const sw = (h, l) => `<div class="tx sw1" style="background:${h};color:${lum(h) > .36 ? '#141A22' : '#fff'}"><span>${l}</span><small>${h}</small></div>`;
    const pil = (b.pillars || []).slice(0, 6).join(', ');
    send(res, 200, layout(ctx, 'Marka', `<div class="page-head"><div><h1>${esc(b.name)}</h1><p>Her gönderi bu duvardaki renklerle, fotoğraflarla ve sesle hazırlanır.</p></div>${edit ? `<a class="btn ghost" href="/markalar/${b.id}">Marka bilgilerini düzenle</a>` : ''}</div>
<div class="mood">${im(0, 'a')}${b.logo_id ? `<div class="lo b"><img src="/medya/${b.logo_id}" alt="${esc(b.name)} logosu"></div>` : ''}${sw(c.primary, 'Ana renk')}${sw(c.accent, 'Vurgu rengi')}${tx('b', 'background:#141A22;color:#fff', 'Sesimiz', tone?.[2] || '')}${im(1)}${im(2)}${tx('b', 'background:#E2BE7A', 'Ne sunuyoruz', b.offer)}${im(3, 'b')}${tx('b', 'background:#fff', 'Kiminle konuşuyoruz', b.audience)}${im(4)}${im(5)}${tx('b', 'background:#EBD9B4', 'Neleri anlatıyoruz', pil)}${sw(c.bg, 'Zemin')}</div>
<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><div><h2>${su.pct === 100 ? 'Markanız hazır' : 'Markanızı tamamlayın'}</h2><p class="muted" style="margin:4px 0 0">${su.ready ? 'Zorunlu adımlar tamam.' : 'Zorunlu adımlar bitince gönderi hazırlığı açılır.'}</p></div>${ring(su.pct, { size: 72, stroke: 8, text: su.pct + '%', label: 'Kurulum' })}</div>
<ul class="todo">${su.steps.map(s => `<li><span class="e" aria-hidden="true">${s.done ? '✅' : s.e}</span><span><b>${esc(s.t)}</b><small>${s.done ? 'Tamam' : s.req ? 'Zorunlu, henüz eksik' : 'İsteğe bağlı'}</small></span>${edit ? `<a class="btn ${s.done ? 'ghost' : 'gold'} sm" href="/marka-kurulum?adim=${s.k}" aria-label="${esc(s.t)}: ${s.done ? 'düzenle' : 'tamamla'}">${s.done ? 'Düzenle' : 'Tamamla'}</a>` : ''}</li>`).join('')}</ul></section>`, '/markam'));
  });

  // ---------- Yandan panel: gönderinin özeti, metni, zamanı ve tek ana düğmesi ----------
  route('GET', '/gonderi/:id/panel', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); const f = csrf(ctx); const back = safeBack(ctx.url.searchParams.get('back'), '/takvim');
    const edit = ctx.user.role !== 'approver' && ctx.lim.usable && !['paylasildi', 'iptal'].includes(p.status);
    const n = ctx.lim.usable || p.status === 'onay' ? nextStep(p, ctx.user.role, ctx.lim) : null; const note = p.status === 'duzeltme' ? (await lastFix([p.id])).get(p.id) : null;
    // Metin panelin içinde yazılır; "Metni yaz" adımında ana düğme Kaydet olur
    const main = !n ? '' : n.action ? `<button class="gold" name="islem" value="${n.action}">${n.label}</button>` : n.label === 'Görsel ekle' ? `<button class="gold" name="islem" value="gorsel">${n.label}</button>` : n.label === 'Paylaş' ? `<a class="btn gold" href="${n.href}" style="flex:1">${n.label}</a>` : '';
    const body = edit
      ? `<form class="stack" method="post" action="/gonderi/${p.id}/hizli">${f}<input type="hidden" name="back" value="${esc(back)}"><label>Metin<textarea name="caption" rows="7" maxlength="63206">${esc(p.caption || '')}</textarea></label><label>Paylaşım zamanı<input type="datetime-local" name="scheduled_at" value="${toLocalInput(p.scheduled_at)}"></label>
<div class="pan-f">${main}<button class="${main ? 'ghost' : 'gold'}" name="islem" value="kaydet">Kaydet</button></div></form>`
      : `<p style="white-space:pre-wrap">${esc(p.caption || 'Metin yok.')}</p>${n?.action ? `<div class="pan-f"><form method="post" action="/gonderi/${p.id}/durum" style="flex:1">${f}<input type="hidden" name="action" value="${n.action}"><input type="hidden" name="back" value="${esc(back)}"><button class="gold" style="width:100%">${n.label}</button></form></div>` : ''}`;
    send(res, 200, `<div class="pan-t">${pic(p, { eager: true })}<button type="button" class="pan-x" data-pan-close aria-label="Kapat">✕</button></div><div class="pan-b"><div><h2 id="pan-h" tabindex="-1">${esc(titleOf(p, 120))}</h2><p class="muted">${stateEmoji(p.status)} ${stateLabel[p.status] || ''} · ${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'}</p></div>${p.status === 'iptal' ? '' : phases(p)}
${note ? `<div class="note">✏️ <strong>${esc(note.author || '')}</strong>: ${esc(note.body)}</div>` : ''}${body}<div class="pan-m">${fixForm(ctx, p, back)}<a class="btn ghost" href="/gonderi/${p.id}">Tüm ayrıntılar</a>${edit ? `<a class="btn ghost" href="/gonderi/${p.id}/gorev" data-panel>📋 Görev ekle</a>` : ''}</div></div>`, 'text/html; charset=utf-8', { 'X-Panel': '1', 'Cache-Control': 'no-store' });
  });
  // Panelden kayıt: yalnız metin ve zaman değişir, istenirse ardından durum ilerler
  route('POST', '/gonderi/:id/hizli', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id); const b = ctx.body;
    if (['paylasildi', 'iptal'].includes(p.status)) throw new HttpError(400, 'Bu gönderi değiştirilemez.');
    const when = b.scheduled_at ? fromLocalInput(b.scheduled_at) : null; if (b.scheduled_at && !when) throw new HttpError(400, 'Paylaşım zamanı geçersiz.');
    const caption = clip(b.caption ?? '', 63206);
    const changed = String(p.caption || '').replace(/\r\n/g, '\n') !== String(caption || '').replace(/\r\n/g, '\n') || toLocalInput(p.scheduled_at) !== toLocalInput(when);
    if (changed) {
      const st = p.status === 'onaylandi' && ctx.lim.approvals ? 'taslak' : p.status; // onaylı gönderi değişirse yeniden onaya düşer
      await q('UPDATE posts SET caption=$1, scheduled_at=$2, status=$3, publish_error=NULL, updated_at=now() WHERE id=$4', [caption, when, st, p.id]);
      if (st !== p.status) await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'durum','Onaylı metin ya da zaman değişti; yeniden onay gerekiyor.')`, [p.id, ctx.user.id, ctx.user.name]);
      await audit(ctx, 'post.update', { id: p.id, quick: true });
    }
    if (b.islem === 'gorsel') return redirect(res, `/gonderi/${p.id}#gorseller`);
    const go = ['onaya', 'onayla'].includes(b.islem) ? b.islem : null; if (go) await setStatus(ctx, await postFor(ctx, p.id), go);
    redirect(res, withDone(safeBack(b.back, '/takvim'), go ? doneCode(go, p) : 'kaydet'));
  });
}
const lum = (h) => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
