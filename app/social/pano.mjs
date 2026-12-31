// Arvela Social — çoklu marka görünümü (0.18): marka durumu panosu, "diğer markalar" şeridi ve her yerden arama.
import { route, send } from './server.mjs';
import { all } from './db.mjs';
import { layout, csrf } from './ui.mjs';
import { esc, clip, fmtDateTime, dayKey } from './lib.mjs';
import { setupStatus } from './setup-core.mjs';
import { brandColors } from './templates.mjs';
import { pic, stateLabel, stateEmoji, titleOf } from './galeri.mjs';
import { health, byUrgency, findPages, FOLD_SQL, likeOf, pagesFor } from './pano-core.mjs';

// Otomatik paylaşım birkaç dakika sürebilir; 15 dakika dolmadan "gecikti" denmez
export const LATE = `p.status NOT IN ('iptal','paylasildi','fikir') AND p.scheduled_at < now() - CASE WHEN p.status='onaylandi' AND p.publish_mode='otomatik' AND p.publish_error IS NULL THEN interval '15 minutes' ELSE interval '0' END`;
export async function brandBoard(ctx) {
  const rows = await all(`SELECT b.*, a.acc, a.kopuk, m.visuals, s.*
    FROM brands b
    LEFT JOIN LATERAL (SELECT count(*)::int acc, count(*) FILTER (WHERE status='yeniden')::int kopuk FROM accounts WHERE brand_id=b.id) a ON true
    LEFT JOIN LATERAL (SELECT count(*)::int visuals FROM media WHERE brand_id=b.id AND kind='upload') m ON true
    LEFT JOIN LATERAL (SELECT count(*) FILTER (WHERE status='onay')::int onay, count(*) FILTER (WHERE status='duzeltme')::int duzeltme,
      count(*) FILTER (WHERE publish_error IS NOT NULL AND status NOT IN ('iptal','paylasildi','fikir'))::int hata, count(*) FILTER (WHERE publish_error IS NULL AND ${LATE})::int geciken,
      count(*) FILTER (WHERE cardinality(media_ids)=0 AND status NOT IN ('iptal','paylasildi','fikir') AND scheduled_at BETWEEN now() AND now() + interval '7 days')::int gorselsiz,
      min(scheduled_at) FILTER (WHERE status NOT IN ('iptal','paylasildi','fikir') AND scheduled_at > now()) sonraki,
      array_remove(array_agg(DISTINCT CASE WHEN status NOT IN ('iptal','fikir') AND scheduled_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul' AND scheduled_at < (date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') + interval '14 days') AT TIME ZONE 'Europe/Istanbul' THEN to_char(scheduled_at AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD') END), NULL) gunler
      FROM posts p WHERE brand_id=b.id) s ON true
    WHERE b.workspace_id=$1 ORDER BY b.id`, [ctx.ws.id]);
  return rows.map(r => { r.hazir = setupStatus(r, { visuals: r.visuals, accounts: r.acc }).ready; return { r, h: health(r, ctx.user.role) }; }).sort(byUrgency);
}
const go = (ctx, r, to, label, cls) => `<form method="post" action="/marka-sec">${csrf(ctx)}<input type="hidden" name="brand_id" value="${r.id}"><button class="${cls}" name="to" value="${to}" aria-label="${esc(r.name)}: ${esc(label)}">${label}</button></form>`;
const face = (r) => r.logo_id ? `<img class="bf" src="/medya/${r.logo_id}" alt="">` : `<span class="bf" aria-hidden="true" style="background:${brandColors(r).primary}">${esc(String(r.name).trim().slice(0, 1).toLocaleUpperCase('tr-TR'))}</span>`;
const strip = (r) => { const has = new Set(r.gunler || []); const t0 = Date.now();
  return `<div class="d14" role="img" aria-label="Önümüzdeki 14 günün ${has.size} gününde gönderi var">${Array.from({ length: 14 }, (_, i) => `<i${has.has(dayKey(new Date(t0 + i * 864e5))) ? ' class="on"' : ''}></i>`).join('')}</div>`; };
export const boardCard = (ctx) => ({ r, h }) => `<article class="bc l${h.level}${r.id === ctx.brand?.id ? ' cur' : ''}"><header>${face(r)}<div><h2><a href="/markalar/${r.id}">${esc(r.name)}</a></h2><p class="muted">${esc(r.sector || 'Sektör girilmedi')} · ${r.acc} hesap${r.id === ctx.brand?.id ? ' · şu an açık' : ''}</p></div></header>
<ul>${h.issues.slice(0, 4).map(i => `<li class="l${i.level}">${esc(i.t)}</li>`).join('') || '<li class="ok">Bekleyen iş yok</li>'}</ul>
<div>${strip(r)}<p class="muted">${r.sonraki ? `14 günün ${(r.gunler || []).length} günü dolu. Sıradaki: ${fmtDateTime(r.sonraki)}` : 'Sırada gönderi yok'}</p></div>
${go(ctx, r, h.action.to, h.action.label, h.level < 9 ? 'gold' : 'ghost')}</article>`;
// Bugün sayfasında: seçili marka dışında ilgi bekleyenler. Tek markalı hesapta ve herkes yolundayken görünmez.
export async function othersStrip(ctx) {
  if ((ctx.brands || []).length < 2) return '';
  const rows = (await brandBoard(ctx)).filter(x => x.r.id !== ctx.brand.id && x.h.level < 3); if (!rows.length) return '';
  return `<section class="stack"><div class="row oth-h"><h2>Diğer markalarda bekleyenler</h2><a href="/markalar">Tüm markalar</a></div><div class="oth">${rows.slice(0, 8).map(({ r, h }) => `<form method="post" action="/marka-sec">${csrf(ctx)}<input type="hidden" name="brand_id" value="${r.id}"><button name="to" value="${h.action.to}">${face(r)}<span><b>${esc(r.name)}</b><small class="l${h.level}">${esc(h.issues[0].t)}${h.issues.length > 1 ? ` +${h.issues.length - 1}` : ''}</small></span></button></form>`).join('')}</div></section>`;
}

export function register() {
  route('GET', '/ara', async (ctx, res) => {
    const term = String(clip(ctx.url.searchParams.get('q') || '', 80) || '').trim(); const who = { admin: ctx.admin, role: ctx.user.role }; let body;
    const page = ([h, t, d]) => `<a href="${h}"${h === '/gorev/yeni' ? ' data-panel' : ''}><span class="ar-i" aria-hidden="true">${h.endsWith('/yeni') ? '＋' : '→'}</span><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</span></a>`;
    if (term.length < 2) body = `<h2>Hızlı geçiş</h2>${pagesFor(who).slice(0, 7).map(page).join('')}`;
    else {
      const like = likeOf(term); const pages = findPages(term, who);
      const [brands, posts] = await Promise.all([
        all(`SELECT id, name, sector, colors, logo_id FROM brands WHERE workspace_id=$1 AND ${FOLD_SQL('name')} LIKE $2 ORDER BY name LIMIT 6`, [ctx.ws.id, like]),
        all(`SELECT p.*, b.name brand FROM posts p JOIN brands b ON b.id=p.brand_id WHERE p.workspace_id=$1 AND p.status<>'iptal' AND (${FOLD_SQL('p.title')} LIKE $2 OR ${FOLD_SQL('p.caption')} LIKE $2) ORDER BY (p.brand_id=$3) DESC, (${FOLD_SQL('p.title')} LIKE $2) DESC, p.scheduled_at DESC NULLS LAST LIMIT 12`, [ctx.ws.id, like, ctx.brand?.id || 0])]);
      body = `${pages.length ? `<h2>Sayfalar</h2>${pages.map(page).join('')}` : ''}${brands.length ? `<h2>Markalar</h2>${brands.map(r => `<form method="post" action="/marka-sec">${csrf(ctx)}<input type="hidden" name="brand_id" value="${r.id}"><button name="to" value="/">${face(r)}<span><b>${esc(r.name)}</b><small>Bu markaya geç</small></span></button></form>`).join('')}` : ''}
${posts.length ? `<h2>Gönderiler</h2>${posts.map(p => `<a href="/gonderi/${p.id}">${pic(p, { cls: 'ph bf' })}<span><b>${esc(titleOf(p))}</b><small>${esc(p.brand)} · ${stateEmoji(p.status)} ${stateLabel[p.status]}${p.scheduled_at ? ' · ' + fmtDateTime(p.scheduled_at) : ''}</small></span></a>`).join('')}` : ''}` .trim() || `<p class="ar-n">“${esc(term)}” için sonuç yok. Gönderi başlığından, metninden ya da marka adından bir kelime deneyin.</p>`;
    }
    if (ctx.url.searchParams.get('parca') === '1') return send(res, 200, body, 'text/html; charset=utf-8', { 'X-Panel': '1', 'Cache-Control': 'no-store' });
    send(res, 200, layout(ctx, 'Ara', `<div class="page-head"><div><h1>Ara</h1><p>Gönderi, marka ya da sayfa.</p></div></div><form method="get" action="/ara" class="row"><label>Aranacak kelime<input type="search" name="q" value="${esc(term)}" maxlength="80" autofocus></label><button class="gold">Ara</button></form><div class="card ar-r">${body}</div>`, '/ara'));
  });
}
