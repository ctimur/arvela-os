// Arvela Social — Bugün, takvim, gönderi listesi, gönderi düzenleyici, şablon görsel, paylaşım sayfası.
import { todaySection } from './tasks-view.mjs';
import { route, send, redirect, audit, need, needUsable } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf, opts, badge } from './ui.mjs';
import { esc, nn, int, clip, HttpError, fmtDateTime, fmtTime, toLocalInput, fromLocalInput, dayKey } from './lib.mjs';
import { PLATFORMS, POST_ST, POST_TONE, FORMATS, transition, contentChanged } from './plans.mjs';
export { transition };
import { TEMPLATES, renderSvg } from './templates.mjs';
import { saveImage, mediaDataUri } from './media.mjs';
import { aiPanel, aiReady } from './ai.mjs';
import { canvaPanel } from './connect.mjs';
import { qcLabel, qcTone } from './image-core.mjs';
import { avatar, KIND_NAME } from './channels.mjs';
import { REPEATS, createNextRepeat } from './publisher.mjs';
import { onStatus, onBulkApproval } from './notify.mjs';
import { mediaChanged, byUser } from './approval.mjs';
import { flowNext } from './guide.mjs';
import { bars, emojiFor } from './viz.mjs';
import { othersStrip, LATE } from './pano.mjs';
import { pic, tile, phases, stateLabel, stateEmoji, phaseOf, PHASES, titleOf, nextStep, nextButton, safeBack, withDone, doneCode, greeting } from './galeri.mjs';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const DOW = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export const postFor = async (ctx, id) => { const p = await one('SELECT p.*, b.name brand FROM posts p JOIN brands b ON b.id=p.brand_id WHERE p.id=$1 AND p.workspace_id=$2', [int(id), ctx.ws.id]); if (!p) throw new HttpError(404, 'Gönderi bulunamadı.'); return p; };
const plats = (p) => (p.platforms || []).map(k => `<span class="plat">${esc(PLATFORMS[k]?.name || k)}</span>`).join('');
const thumb = (p) => p.media_ids?.length ? `<img src="/medya/${p.media_ids[0]}?k=1" alt="" style="width:60px;height:60px;object-fit:cover;border-radius:12px" loading="lazy">` : `<span class="idea" aria-hidden="true" style="width:60px;height:60px;border-radius:12px;--e:26px">${emojiFor(p.pillar || p.title, '💡')}</span>`;
const needBrand = (ctx) => { if (!ctx.brand) throw new HttpError(400, 'Önce bir marka oluşturun.'); };
export const monthCount = async (wsId) => (await one(`SELECT count(*)::int n FROM posts WHERE workspace_id=$1 AND created_at >= date_trunc('month', now()) AND status<>'iptal'`, [wsId])).n;

export function register() {
  // ---------- Bugün ----------
  route('GET', '/', async (ctx, res) => {
    if (!ctx.brand) return redirect(res, '/baslangic');
    const b = ctx.brand.id; const f = csrf(ctx); const ap = ctx.user.role === 'approver';
    const REACH = `COALESCE((t.metrics->>'reach')::numeric, (t.metrics->>'views')::numeric, 0)`;
    const [next, waiting, urgent, st, pub, weeks] = await Promise.all([
      all(`SELECT * FROM posts WHERE brand_id=$1 AND status NOT IN ('iptal','paylasildi','fikir') AND scheduled_at > now() ORDER BY scheduled_at LIMIT 5`, [b]),
      all(`SELECT * FROM posts WHERE brand_id=$1 AND status='onay' ORDER BY (cardinality(media_ids)>0) DESC, scheduled_at NULLS LAST LIMIT 3`, [b]),
      all(`SELECT * FROM posts p WHERE brand_id=$1 AND (status='duzeltme' OR (publish_error IS NOT NULL AND status NOT IN ('iptal','paylasildi','fikir')) OR (${LATE})) ORDER BY (publish_error IS NOT NULL) DESC, scheduled_at NULLS LAST LIMIT 12`, [b]),
      all(`SELECT status, count(*)::int n FROM posts WHERE brand_id=$1 AND status<>'iptal' AND (status<>'paylasildi' OR published_at > now() - interval '30 days') GROUP BY status`, [b]),
      one(`SELECT count(*) FILTER (WHERE status='paylasildi' AND published_at >= date_trunc('month', now()))::int pub, count(*) FILTER (WHERE status NOT IN ('iptal','paylasildi','fikir') AND scheduled_at >= now())::int planned FROM posts WHERE brand_id=$1`, [b]),
      all(`SELECT floor(extract(epoch FROM now() - t.published_at) / 604800)::int w, sum(${REACH})::float v FROM post_targets t JOIN posts p ON p.id=t.post_id WHERE p.brand_id=$1 AND t.status='paylasildi' AND t.metrics IS NOT NULL AND t.published_at > now() - interval '56 days' GROUP BY 1`, [b])]);
    const best = await one(`SELECT extract(hour FROM t.published_at AT TIME ZONE 'Europe/Istanbul')::int h, avg(${REACH}) v, count(*)::int n FROM post_targets t JOIN posts p ON p.id=t.post_id WHERE p.brand_id=$1 AND t.status='paylasildi' AND t.metrics IS NOT NULL AND t.published_at > now() - interval '90 days' GROUP BY 1 HAVING count(*) > 1 ORDER BY v DESC LIMIT 1`, [b]);
    const [lost, others] = await Promise.all([ap ? [] : all(`SELECT name, handle FROM accounts WHERE brand_id=$1 AND status='yeniden' ORDER BY id`, [b]), othersStrip(ctx)]);
    const cnt = [0, 0, 0, 0, 0]; for (const r of st) cnt[phaseOf(r.status)] += r.n; const waitN = cnt[2];
    const wk = (i) => Number(weeks.find(x => x.w === i)?.v || 0); const num = (n) => Number(Math.round(n)).toLocaleString('tr-TR'); const diff = wk(1) ? Math.round((wk(0) - wk(1)) / wk(1) * 100) : null;
    const step = ctx.flow && !ap ? flowNext(ctx.flow, { admin: ctx.admin }) : null; const setupFirst = step && ctx.flow.setup && !ctx.flow.setup.ready;
    const showFan = !setupFirst && waitN > 0;
    const ink = showFan ? `<a class="gb g-ink" href="/onaylar"><b class="t">${waitN} gönderi onay bekliyor</b><p>${ap || ctx.user.role === 'owner' ? 'Bakın, onaylayın.' : 'Yetkili kişi onaylayınca yayına hazır olur.'}</p><span class="fan" aria-hidden="true">${waiting.map(p => `<span>${pic(p)}</span>`).join('')}</span></a>`
      : step ? `<div class="gb g-ink"><b class="t">${step.done ? 'Her şey yolunda' : 'Sıradaki adım'} ${step.e}</b><p>${esc(step.text)}</p><a class="btn gold" href="${esc(step.href)}">${esc(step.label)}</a></div>`
      : '<div class="gb g-ink"><b class="t">Onay bekleyen yok 🎉</b><p>Yeni gönderi geldiğinde burada görürsünüz.</p></div>';
    const [hero, ...rest] = ap && waiting.length ? [waiting[0], ...next.filter(p => p.id !== waiting[0].id)] : next; const youN = ap ? waitN : urgent.length; const h = Number(fmtTime(new Date()).slice(0, 2));
    const bits = [youN ? `<b>${youN} gönderi</b> sizi bekliyor` : '', pub.planned ? `<b>${pub.planned} gönderi</b> sırada` : 'takviminiz boş'].filter(Boolean).join(', ');
    const late = (p) => p.status !== 'duzeltme'; const pal = ['#EBD9B4', '#E2BE7A', '#CFA35A', '#8F6A2A', '#141A22']; const to = ['/studyo', '/studyo', '/onaylar', '/takvim', '/analitik'];
    send(res, 200, layout(ctx, 'Bugün', `<div class="page-head"><div><h1>${greeting(h)} ${esc(ctx.user.name.split(' ')[0])} 👋</h1><p>${esc(ctx.brand.name)}: ${bits}.</p></div>${showFan && step && !step.done && !/durum=onay|onaylar/.test(step.href) ? `<a class="nb" href="${esc(step.href)}" title="${esc(step.text)}"><span aria-hidden="true">${step.e}</span><span>Sırada: ${esc(step.short || step.text)}</span></a>` : ''}</div>
${lost.length ? `<div class="err row lost"><span><b>${esc(lost.map(a => a.name || a.handle).join(', '))}</b> hesabının bağlantısı koptu. Yeniden bağlanana kadar otomatik paylaşım yapılmaz.</span><a class="btn ghost sm" href="/kanallar">Yeniden bağla</a></div>` : ''}
<div class="bento">${hero ? tile(hero, { cls: 'w2 h2', eager: true }) : `<a class="gb g-gold w2 h2" href="${ap ? '/takvim' : '/studyo'}"><b class="big">Önümüzdeki günler boş</b><p>${ap ? 'Yeni gönderi planlandığında burada görünür.' : 'Bir fikirle başlayın, metni ve görseli birlikte hazırlayalım.'}</p></a>`}
${ink}${weeks.length ? `<a class="gb" href="/analitik"><span>Son 7 günde</span><b class="big">${num(wk(0))}</b><p>kişiye ulaştınız${diff == null ? '' : `<br><span class="pill">${diff >= 0 ? '↑' : '↓'} önceki haftaya göre %${Math.abs(diff)}</span>`}</p></a>` : `<a class="gb" href="/takvim"><span>Bu ay</span><b class="big">${pub.pub}</b><p>gönderi yayınlandı</p></a>`}
${best ? `<a class="gb g-gold" href="/analitik"><span>En iyi saatiniz</span><b class="big">${String(best.h).padStart(2, '0')}.00</b><p>En çok kişiye bu saatte ulaşıyorsunuz.</p></a>` : `<a class="gb g-gold" href="${ap ? '/takvim' : '/studyo'}"><span>Fikir havuzu</span><b class="big">${cnt[0]}</b><p>${cnt[0] ? 'fikir hazırlanmayı bekliyor' : 'Aklınıza geleni yazın, biz hazırlayalım.'}</p></a>`}
${rest.length ? tile(rest[0]) : `<a class="gb" href="${ap ? '/takvim' : '/gonderi/yeni'}"><span>Sırada</span><b class="t">${hero ? 'Bir gönderi daha ekleyin' : 'İlk gönderinizi ekleyin'}</b><p>${ap ? '' : 'Düzenli paylaşım daha çok kişiye ulaşır.'}</p></a>`}</div>
${todaySection(ctx)}${urgent.length && !ap ? `<section class="stack"><h2>Sizi bekleyenler</h2><div class="late">${urgent.map(p => `<div>${pic(p)}<div class="x"><a class="l" href="/gonderi/${p.id}" data-panel><b>${esc(titleOf(p))}</b></a>${p.publish_error ? `<span class="fail">Paylaşılamadı: ${esc(String(p.publish_error).slice(0, 120))}</span>` : late(p) ? `⏰ ${fmtDateTime(p.scheduled_at)} geçti<br>` : '✏️ Düzeltme istendi<br>'}${p.publish_error && p.status === 'onaylandi' && p.publish_mode === 'otomatik' && !lost.length && ctx.lim.usable && new Date(p.scheduled_at) > Date.now() - 3 * 864e5 ? `<form method="post" action="/gonderi/${p.id}/yeniden">${f}<input type="hidden" name="back" value="/"><button class="go">Yeniden dene</button></form>` : late(p) && !ap && (p.status === 'onaylandi' || !ctx.lim.approvals) ? `<a class="go" href="/gonderi/${p.id}/paylas">Şimdi paylaş</a>` : `<a class="go" href="/gonderi/${p.id}" data-panel>${late(p) ? 'Yeni gün seç' : 'Düzelt'}</a>`}</div></div>`).join('')}</div></section>` : ''}${others}
${rest.length > 1 ? `<section class="stack"><h2>Sıradakiler</h2><div class="bento">${rest.slice(1, 5).map(p => tile(p)).join('')}</div></section>` : ''}
<div class="${weeks.length ? 'g2' : 'stack'}"><section class="card stack"><h2>Gönderileriniz nerede?</h2><nav class="flowbar" aria-label="Aşamalar">${PHASES.map(([t, e], i) => `<a href="${ap && to[i] === '/studyo' ? '/gonderiler' : to[i]}" class="${i > 2 ? 'dk' : ''}" style="--c:${pal[i]}"><span aria-hidden="true">${e}</span><b>${cnt[i]}</b>${i === 4 ? 'Yayında' : t}</a>`).join('')}</nav><p class="muted" style="margin:0">Her gönderi bu beş aşamadan geçer. Yayındakiler son 30 günü gösterir.</p></section>
${weeks.length ? `<section class="card stack"><h2>Haftalık erişim</h2>${bars(Array.from({ length: 8 }, (_, i) => ({ label: i === 7 ? 'Şimdi' : `${7 - i} hf`, value: wk(7 - i) })), { h: 170, hi: 7 })}</section>` : ''}</div>`, '/'));
  });

  // ---------- Takvim ----------
  route('GET', '/takvim', async (ctx, res) => {
    if (!ctx.brand) return redirect(res, '/baslangic');
    const sp = ctx.url.searchParams; const now = new Date(Date.now() + 3 * 3600e3); const todayK = now.toISOString().slice(0, 10);
    const week = sp.get('gorunum') === 'hafta'; const prof = sp.get('gorunum') === 'profil'; const canMove = ctx.user.role !== 'approver' && ctx.lim.usable;
    const tagColors = new Map((await all('SELECT name, color FROM tags WHERE workspace_id=$1', [ctx.ws.id])).map(t => [t.name, t.color]));
    const accs = new Map((await all('SELECT * FROM accounts WHERE brand_id=$1', [ctx.brand.id])).map(a => [a.id, a]));
    const chip = (p) => { const tc = (p.tags || []).map(t => tagColors.get(t)).find(Boolean); const av = (p.account_ids || []).map(id => accs.get(id)).filter(Boolean).slice(0, 3);
      return `<a class="chipp ${p.status}"${tc ? ` style="border-left-color:${esc(tc)}"` : ''} href="/gonderi/${p.id}" data-panel${canMove && p.status !== 'paylasildi' ? ` draggable="true" data-post="${p.id}"` : ''}><small>${fmtTime(p.scheduled_at)}${p.publish_mode === 'otomatik' ? ' · ⚡' : ''}${p.repeat_rule ? ' · ↻' : ''}</small><span class="chip-av">${av.map(a => avatar(a, 16)).join('')}</span>${esc((p.title || p.caption || 'Başlıksız').slice(0, 48))}</a>`; };
    let from, to, label, prevQ, nextQ, body;
    if (week) {
      const d0 = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('gun') || '') ? new Date(sp.get('gun') + 'T00:00:00Z') : new Date(todayK + 'T00:00:00Z');
      const mon = new Date(d0.getTime() - ((d0.getUTCDay() + 6) % 7) * 864e5); const days = Array.from({ length: 7 }, (_, i) => new Date(mon.getTime() + i * 864e5));
      from = days[0]; to = new Date(days[6].getTime() + 864e5);
      label = `${days[0].getUTCDate()} ${MONTHS[days[0].getUTCMonth()]} – ${days[6].getUTCDate()} ${MONTHS[days[6].getUTCMonth()]} ${days[6].getUTCFullYear()}`;
      prevQ = `gorunum=hafta&gun=${new Date(mon.getTime() - 7 * 864e5).toISOString().slice(0, 10)}`; nextQ = `gorunum=hafta&gun=${new Date(mon.getTime() + 7 * 864e5).toISOString().slice(0, 10)}`;
      body = async (byKey) => { const hours = Array.from({ length: 18 }, (_, i) => i + 6);
        return `<div class="wk"><div class="wk-h"></div>${days.map((d, i) => `<div class="wk-h${d.toISOString().slice(0, 10) === todayK ? ' today' : ''}">${DOW[i]} ${d.getUTCDate()}</div>`).join('')}
${hours.map(h => `<div class="wk-t">${String(h).padStart(2, '0')}:00</div>${days.map(d => { const k = d.toISOString().slice(0, 10); const hh = String(h).padStart(2, '0'); const list = (byKey.get(k) || []).filter(p => fmtTime(p.scheduled_at).slice(0, 2) === hh || (h === 6 && fmtTime(p.scheduled_at) < '06') || (h === 23 && fmtTime(p.scheduled_at) > '23'));
  return `<div class="wk-c" data-day="${k}" data-time="${hh}:00">${list.map(chip).join('')}${canMove && !list.length ? `<a class="add" href="/gonderi/yeni?gun=${k}">+</a>` : ''}</div>`; }).join('')}`).join('')}</div>`; };
    } else {
      const ay = /^\d{4}-\d{2}$/.test(sp.get('ay') || '') ? sp.get('ay') : now.toISOString().slice(0, 7);
      const [y, m] = ay.split('-').map(Number); const first = new Date(Date.UTC(y, m - 1, 1)); const startDow = (first.getUTCDay() + 6) % 7;
      const gridStart = new Date(first.getTime() - startDow * 864e5); const days = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getTime() + i * 864e5));
      from = days[0]; to = new Date(days[41].getTime() + 864e5); label = `${MONTHS[m - 1]} ${y}`;
      prevQ = `ay=${new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7)}`; nextQ = `ay=${new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)}`;
      const drag = (p) => canMove && p.status !== 'paylasildi' ? ` draggable="true" data-post="${p.id}"` : '';
      body = async (byKey) => `<div class="gc">${DOW.map(d => `<div class="dn">${d}</div>`).join('')}${days.map((d, di) => { const k = d.toISOString().slice(0, 10); const list = byKey.get(k) || []; const [p, ...more] = list;
        return `<div class="dy${d.getUTCMonth() !== m - 1 ? ' out' : ''}${k === todayK ? ' today' : ''}${k < todayK ? ' past' : ''}${p ? ' has' : ''}${more.length ? ' multi' : ''}" data-day="${k}"><span class="n">${d.getUTCDate()}<span> ${MONTHS[d.getUTCMonth()]}, ${DOW[di % 7]}</span></span>${p ? `<a class="dp ${p.status}" href="/gonderi/${p.id}" data-panel${drag(p)}>${pic(p)}<span class="em" title="${stateLabel[p.status]}">${stateEmoji(p.status)}</span><span class="gt-o">${fmtTime(p.scheduled_at)}${p.publish_mode === 'otomatik' ? ' ⚡' : ''}${p.repeat_rule ? ' ↻' : ''}<span>${esc(titleOf(p, 48))}</span></span></a>` : ''}
${more.length ? `<div class="dm">${more.slice(0, 3).map(x => `<a href="/gonderi/${x.id}" data-panel title="${fmtTime(x.scheduled_at)} ${esc(titleOf(x))}" aria-label="${fmtTime(x.scheduled_at)} ${esc(titleOf(x))}"${drag(x)}>${pic(x)}</a>`).join('')}${more.length > 3 ? `<a class="mo" href="/takvim?gorunum=hafta&gun=${k}">+${more.length - 3}</a>` : ''}</div>` : ''}${canMove ? `<a class="add" href="/gonderi/yeni?gun=${k}" aria-label="${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}: gönderi ekle">+</a>` : ''}</div>`; }).join('')}</div>`;
    }
    const tagF = sp.get('etiket') || ''; const accF = int(sp.get('kanal'));
    const posts = (await all(`SELECT * FROM posts WHERE brand_id=$1 AND status<>'iptal' AND scheduled_at >= $2::timestamptz - interval '3 hours' AND scheduled_at < $3::timestamptz - interval '3 hours' ORDER BY scheduled_at`,
      [ctx.brand.id, from.toISOString(), to.toISOString()])).filter(p => (!tagF || (p.tags || []).includes(tagF)) && (!accF || (p.account_ids || []).includes(accF)));
    const byKey = new Map(); for (const p of posts) { const k = dayKey(p.scheduled_at); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(p); }
    const unscheduled = await all(`SELECT * FROM posts WHERE brand_id=$1 AND status NOT IN ('iptal','paylasildi') AND scheduled_at IS NULL ORDER BY id DESC LIMIT 20`, [ctx.brand.id]);
    const keep = (q2) => `/takvim?${q2}${tagF ? '&etiket=' + encodeURIComponent(tagF) : ''}${accF ? '&kanal=' + accF : ''}`;
    const seg = `<div class="seg"><a class="${week || prof ? '' : 'on'}" href="/takvim">Ay</a><a class="${week ? 'on' : ''}" href="/takvim?gorunum=hafta">Hafta</a><a class="${prof ? 'on' : ''}" href="/takvim?gorunum=profil">Profil</a></div>`;
    if (prof) { // Instagram profilinde nasıl duracak: yayındakiler ve sıradakiler, en yeni üstte
      const g = await all(`SELECT * FROM posts WHERE brand_id=$1 AND status NOT IN ('iptal','fikir') AND format<>'hikaye' AND 'instagram' = ANY(platforms) AND (scheduled_at IS NOT NULL OR published_at IS NOT NULL) ORDER BY COALESCE(published_at, scheduled_at) DESC LIMIT 18`, [ctx.brand.id]);
      const ig = [...accs.values()].find(a => a.platform === 'instagram'); const w = g.filter(p => p.status !== 'paylasildi').length;
      return send(res, 200, layout(ctx, 'Profil görünümü', `<div class="page-head"><div><h1>Profiliniz böyle görünecek</h1><p>${g.length ? `Üstteki ${w} gönderi sırada, diğerleri yayında. Renkler ve kareler yan yana uyumlu mu, buradan bakın.` : 'Instagram için planlanan gönderiler burada yan yana görünür.'}</p></div>${seg}</div>
${g.length ? `<section class="prof"><div class="prof-h">${ctx.brand.logo_id ? `<img src="/medya/${ctx.brand.logo_id}" alt="">` : ''}<div><h2>${esc(ig?.handle || ctx.brand.name)}</h2><p class="muted" style="margin:0">${esc(ctx.brand.sector || '')}</p></div></div><div class="ig">${g.map(p => `<a href="/gonderi/${p.id}" data-panel aria-label="${esc(titleOf(p))}, ${stateLabel[p.status]}">${pic(p)}${p.status !== 'paylasildi' ? `<span class="sn">${stateEmoji(p.status)} ${fmtDateTime(p.scheduled_at).replace(/ \d\d:\d\d$/, '')}</span>` : ''}</a>`).join('')}</div></section>` : `<div class="none"><span aria-hidden="true">📸</span><h2>Henüz Instagram gönderisi yok</h2><a class="btn gold" href="/studyo">Gönderi hazırla</a></div>`}`, '/takvim')); }
    send(res, 200, layout(ctx, 'Takvim', `<div class="page-head"><div><h1>${esc(label)}</h1><p>${posts.length} gönderi${canMove ? '<span class="dnd-hint">. Başka güne taşımak için gönderiyi sürükleyin.</span>' : ''}</p></div>
<div class="row">${seg}<a class="btn ghost" href="${keep(prevQ)}" aria-label="Önceki">←</a><a class="btn ghost" href="${keep(week ? 'gorunum=hafta' : '')}">Bugün</a><a class="btn ghost" href="${keep(nextQ)}" aria-label="Sonraki">→</a></div></div>
${accs.size > 1 || tagColors.size ? `<div class="cal-filter"><a class="${accF ? '' : 'on'}" href="/takvim${week ? '?gorunum=hafta' : ''}">Tüm kanallar</a>${[...accs.values()].map(a => `<a class="${accF === a.id ? 'on' : ''}" href="/takvim?${week ? 'gorunum=hafta&' : ''}kanal=${a.id}" title="${esc(a.name || a.handle)}">${avatar(a, 26)}</a>`).join('')}${tagColors.size ? `<span class="sep"></span>${[...tagColors.entries()].map(([t, c]) => `<a class="tagp${tagF === t ? ' on' : ''}" style="border-color:${esc(c)}" href="/takvim?${week ? 'gorunum=hafta&' : ''}etiket=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}` : ''}</div>` : ''}
<div data-dnd="${canMove ? 1 : 0}">${canMove ? csrf(ctx) : ''}${posts.length || week ? '' : `<div class="none only-m"><span aria-hidden="true">🗓️</span><h2>Bu ay boş</h2>${canMove ? '<a class="btn gold" href="/gonderi/yeni">Gönderi ekle</a>' : ''}</div>`}${await body(byKey)}</div>
<p class="muted" style="margin:0">💡 fikir · ✍️ hazırlanıyor · 👀 onay bekliyor · 🚀 zamanı bekliyor · 📈 yayında · ⚡ otomatik paylaşılır</p>
${unscheduled.length ? `<section class="stack"><h2>Günü belli olmayanlar</h2><div class="loose">${unscheduled.map(p => `<a class="gt" href="/gonderi/${p.id}" data-panel${canMove ? ` draggable="true" data-post="${p.id}"` : ''}>${pic(p)}<span class="gt-o"><b>${esc(titleOf(p))}</b></span></a>`).join('')}</div></section>` : ''}`, '/takvim'));
  });

  // ---------- Liste ----------
  route('GET', '/gonderiler', async (ctx, res) => {
    if (!ctx.brand) return redirect(res, '/baslangic');
    const LIST_ST = { hazirlik: 'Taslak + düzeltme istenen', ...POST_ST }; const st = LIST_ST[ctx.url.searchParams.get('durum')] ? ctx.url.searchParams.get('durum') : '';
    const bulkOk = ctx.user.role !== 'approver' && ctx.lim.usable;
    const rows = await all(`SELECT * FROM posts WHERE brand_id=$1 ${st === 'hazirlik' ? "AND status IN ('taslak','duzeltme')" : st ? 'AND status=$2' : "AND status<>'iptal'"} ORDER BY scheduled_at DESC NULLS FIRST, id DESC LIMIT 300`, st && st !== 'hazirlik' ? [ctx.brand.id, st] : [ctx.brand.id]);
    send(res, 200, layout(ctx, 'Gönderiler', `<div class="page-head"><div><h1>Tüm gönderiler</h1><p>${rows.length} gönderi</p></div>
<form class="row" method="get" action="/gonderiler"><label>Durum<select name="durum" data-autosubmit><option value="">Tümü (iptal hariç)</option>${opts(LIST_ST, st)}</select></label></form></div>
${ctx.url.searchParams.get('sonuc') ? `<div class="flash">${esc(ctx.url.searchParams.get('sonuc'))}</div>` : ''}
<form method="post" action="/gonderiler/toplu" class="stack" id="bulk">${csrf(ctx)}<input type="hidden" name="durum" value="${esc(st)}">${bulkOk && rows.length ? `<div class="bulk"><strong>Seçilenleri:</strong><select name="action" aria-label="Toplu işlem">${opts(BULK, st === 'onay' || !ctx.lim.approvals ? 'onayla' : 'onaya')}</select><button class="gold sm">Uygula</button><span class="muted" style="font-size:12.5px">Kutuları işaretleyin; uygun olmayanlar atlanır.</span></div>` : ''}
<div class="tbl plist"><table><tr><th>${bulkOk && rows.length ? '<input type="checkbox" data-check-all="#bulk input[name=ids]" aria-label="Tümünü seç">' : ''}</th><th></th><th>Gönderi</th><th>Zaman</th><th>Platform</th><th>Durum</th></tr>${rows.map(p => `<tr><td style="width:28px">${bulkOk && !['paylasildi', 'iptal'].includes(p.status) ? `<input type="checkbox" name="ids" value="${p.id}" aria-label="Seç">` : ''}</td><td style="width:72px">${thumb(p)}</td><td><a href="/gonderi/${p.id}">${esc(p.title || (p.caption || 'Başlıksız').slice(0, 70))}</a>${p.pillar ? `<br><span class="muted">${esc(p.pillar)}</span>` : ''}</td>
<td>${p.scheduled_at ? fmtDateTime(p.scheduled_at) : '<span class="muted">Tarihsiz</span>'}</td><td>${plats(p)}</td><td>${badge(POST_ST[p.status], POST_TONE[p.status])}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Gönderi yok.</td></tr>'}</table></div></form>`, '/gonderiler'));
  });

  // ---------- Yeni / düzenle ----------
  route('GET', '/gonderi/yeni', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); needBrand(ctx);
    const gun = /^\d{4}-\d{2}-\d{2}$/.test(ctx.url.searchParams.get('gun') || '') ? ctx.url.searchParams.get('gun') : '';
    send(res, 200, layout(ctx, 'Yeni gönderi', `<div class="page-head"><div><h1>Yeni gönderi</h1><p>${esc(ctx.brand.name)}</p></div></div>
<form class="card stack" method="post" action="/gonderi/yeni" style="max-width:560px">${csrf(ctx)}<label>Ne anlatalım? (başlık paylaşılmaz)<input name="title" maxlength="120" placeholder="Örn. Ay sonu kampanya duyurusu" autofocus></label>
<label>Hangi gün? (boş bırakabilirsiniz)<input type="date" name="gun" value="${gun}"></label><div><button class="gold">Oluştur ve düzenle</button></div></form>`, '/takvim'));
  });
  route('POST', '/gonderi/yeni', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); needBrand(ctx);
    const n = await monthCount(ctx.ws.id); if (n >= ctx.lim.postsPerMonth) throw new HttpError(402, `Bu ayki gönderi sınırına ulaştınız (${ctx.lim.postsPerMonth}).`);
    const gun = /^\d{4}-\d{2}-\d{2}$/.test(ctx.body.gun || '') ? ctx.body.gun : null;
    const acc = await all('SELECT DISTINCT platform FROM accounts WHERE brand_id=$1', [ctx.brand.id]);
    const best = await one(`SELECT best_times FROM accounts WHERE brand_id=$1 AND best_times IS NOT NULL LIMIT 1`, [ctx.brand.id]);
    const time = (/(\d{2}):(\d{2})/.exec(best?.best_times || '') || [null, '19', '00']).slice(1).join(':');
    const when = gun ? fromLocalInput(`${gun}T${time}`) : null;
    const all_ = await all('SELECT id, platform, kind, status FROM accounts WHERE brand_id=$1', [ctx.brand.id]);
    const live = all_.filter(x => x.kind && x.status === 'bagli'); const pick = live.length ? live : all_; // bağlı kanallar varsayılan seçili
    const sig = await one('SELECT body FROM signatures WHERE brand_id=$1 AND is_default LIMIT 1', [ctx.brand.id]);
    const p = await one(`INSERT INTO posts (workspace_id, brand_id, platforms, account_ids, publish_mode, scheduled_at, status, created_by, title, caption) VALUES ($1,$2,$3,$4,$5,$6,'taslak',$7,$8,$9) RETURNING id`,
      [ctx.ws.id, ctx.brand.id, [...new Set(pick.map(a => a.platform))].slice(0, 7), pick.map(a => a.id), live.length ? 'otomatik' : 'elle', when, ctx.user.id, clip(nn(ctx.body.title), 120), sig ? '\n\n' + sig.body : null]);
    await audit(ctx, 'post.create', { id: p.id }); redirect(res, `/gonderi/${p.id}`);
  });
  route('GET', '/gonderi/:id', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); const f = csrf(ctx); const edit = ctx.user.role !== 'approver' && !['paylasildi'].includes(p.status) && ctx.lim.usable;
    const brand = await one('SELECT pillars FROM brands WHERE id=$1', [p.brand_id]); const notes = await all('SELECT * FROM post_notes WHERE post_id=$1 ORDER BY id DESC LIMIT 30', [p.id]);
    const max = Math.min(...(p.platforms?.length ? p.platforms : ['instagram']).map(k => PLATFORMS[k]?.max || 2200));
    const n = ctx.lim.usable || p.status === 'onay' ? nextStep(p, ctx.user.role, ctx.lim) : null; // tek ana düğme; kalan işlemler "Diğer işlemler" altında
    const acts = [['onaya', 'Onaya gönder', ''], ['onayla', 'Onayla', ''], ['taslak', 'Taslağa al', ''], ['iptal', 'İptal et', 'danger']]
      .filter(([a]) => a !== n?.action && !transition(a, p, ctx.user.role, ctx.lim).error);
    const canRevise = !transition('duzeltme', p, ctx.user.role, ctx.lim).error;
    const lastRev = p.status === 'duzeltme' ? await one(`SELECT author, body, created_at FROM post_notes WHERE post_id=$1 AND kind IN ('duzeltme','musteri') ORDER BY id DESC LIMIT 1`, [p.id]) : null;
    const panel = await aiPanel(ctx, p, ctx.url.searchParams.get('yz')) + await canvaPanel(ctx, p);
    const accs = await all('SELECT * FROM accounts WHERE brand_id=$1 ORDER BY (kind IS NULL), platform, id', [p.brand_id]);
    const sigs = await all('SELECT id, name, body, is_default FROM signatures WHERE brand_id=$1 ORDER BY is_default DESC, name', [p.brand_id]);
    const wsTags = await all('SELECT name, color FROM tags WHERE workspace_id=$1 ORDER BY name', [ctx.ws.id]);
    const targets = await all('SELECT t.*, a.name, a.platform FROM post_targets t JOIN accounts a ON a.id=t.account_id WHERE t.post_id=$1 ORDER BY t.id', [p.id]);
    const qcs = new Map((p.media_ids?.length ? await all(`SELECT id, qc FROM media WHERE id = ANY($1::int[]) AND workspace_id=$2 AND kind='ai'`, [p.media_ids, ctx.ws.id]) : []).map(m => [m.id, m.qc])); // yapay zekâ görselinin kalite kontrolü
    const firstImg = p.media_ids?.[0]; const selected = new Set(p.account_ids || []);
    const prevPlats = [...new Set(accs.filter(a => selected.has(a.id)).map(a => a.platform))].filter(k => ['instagram', 'facebook', 'linkedin'].includes(k));
    const anyAuto = accs.some(a => a.kind && a.status === 'bagli');
    const dis = edit ? '' : ' disabled';
    const more = [p.first_comment, p.visual_brief, p.repeat_rule, p.tags?.length].some(Boolean);
    const duzelt = ctx.url.searchParams.get('duzelt') === '1'; // e-postadaki "Düzeltme iste"
    const others = `${ctx.ws.editor_service && edit && p.caption && p.editor_status !== 'bekliyor' ? `<form method="post" action="/gonderi/${p.id}/editore">${f}<button>Editör kontrolüne gönder</button></form>` : ''}${ctx.user.role !== 'approver' && ctx.lim.usable ? `<form method="post" action="/gonderi/${p.id}/cogalt">${f}<button>Çoğalt</button></form>` : ''}${p.status !== 'iptal' && p.publish_mode !== 'otomatik' && n?.label !== 'Paylaş' ? `<a class="btn" href="/gonderi/${p.id}/paylas">Paylaşım sayfası</a>` : ''}${acts.map(([a, l, t]) => `<form method="post" action="/gonderi/${p.id}/durum">${f}<input type="hidden" name="action" value="${a}"><button class="${t}"${t ? ' data-confirm="Gönderi iptal edilsin mi? Daha sonra yeniden taslağa alabilirsiniz."' : ''}>${l}</button></form>`).join('')}`;
    const main = !n ? '' : n.action ? `<button class="gold" name="islem" value="${n.action}">${n.label}</button>` : n.label === 'Görsel ekle' ? `<button class="gold" name="islem" value="gorsel">${n.label}</button>` : n.label === 'Paylaş' ? `<a class="btn gold" href="${n.href}">${n.label}</a>` : '';
    send(res, 200, layout(ctx, p.title || 'Gönderi', `<div class="page-head"><div><p style="margin:0"><a href="/takvim">Takvim</a></p><h1>${esc(p.title || 'Yeni gönderi')}</h1>
<p>${stateEmoji(p.status)} ${stateLabel[p.status]} · ${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'} ${p.publish_mode === 'otomatik' ? badge('Otomatik paylaşım', 'gold') : ''} ${p.repeat_rule ? badge(REPEATS[p.repeat_rule] || 'Tekrar', 'muted') : ''} ${(p.tags || []).map(t => `<span class="tagp">${esc(t)}</span>`).join(' ')} ${p.ai ? badge('Yapay zekâ taslağı', 'gold') : ''} ${p.editor_status === 'bekliyor' ? badge('Editör kontrolünde', 'warn') : p.editor_status === 'kontrol_edildi' ? badge('Editör kontrol etti', 'ok') : ''}</p></div>
<div class="row">${others ? `<details class="acts more"><summary>Diğer işlemler</summary><div>${others}</div></details>` : ''}${edit ? '' : nextButton(p, ctx, f, `/gonderi/${p.id}`)}</div></div>
${p.status === 'iptal' ? '' : phases(p)}
${lastRev ? `<div class="err"><strong>Düzeltme istendi</strong> · ${esc(lastRev.author || '')} · ${fmtDateTime(lastRev.created_at)}<br><span style="white-space:pre-wrap">${esc(lastRev.body)}</span></div>` : ''}
${canRevise ? `<details class="card more" id="duzelt"${(p.status === 'onay' && ctx.user.role === 'approver') || duzelt ? ' open' : ''}><summary>Düzeltme iste</summary><form class="stack" method="post" action="/gonderi/${p.id}/durum">${f}<input type="hidden" name="action" value="duzeltme"><label>Neyin değişmesini istiyorsunuz?<textarea name="comment" rows="2" maxlength="1000" required${duzelt ? ' autofocus' : ''} placeholder="Metin biraz uzun, fiyatı çıkaralım; görselde logo daha görünür olsun."></textarea></label><div><button class="ghost">Düzeltme iste</button></div></form></details>` : ''}
<div class="ed"><div class="stack"><form class="card stack" data-guard method="post" action="/gonderi/${p.id}">${f}
<label id="metin">Metin <span class="count" id="cap-count"></span><textarea id="caption" name="caption" rows="10" maxlength="63206" data-count="#cap-count" data-max="${max}"${dis}>${esc(p.caption || '')}</textarea></label>
${edit && sigs.length ? `<div class="row" style="align-items:end"><label>İmza<select id="sig-pick">${sigs.map(g => `<option value="${esc(g.body)}">${esc(g.name)}${g.is_default ? ' (varsayılan)' : ''}</option>`).join('')}</select></label><button type="button" class="ghost" data-sig="#sig-pick" data-target="#caption">İmzayı ekle</button></div>` : ''}
<label>Hashtag'ler<input id="hashtags" name="hashtags" maxlength="600" value="${esc(p.hashtags || '')}" placeholder="#marka #kampanya"${dis}></label>
<div class="row"><label>Paylaşım zamanı<input type="datetime-local" name="scheduled_at" value="${toLocalInput(p.scheduled_at)}"${dis}></label><label>Nasıl paylaşılsın?<select name="mode"${dis}><option value="otomatik"${p.publish_mode === 'otomatik' ? ' selected' : ''}${anyAuto ? '' : ' disabled'}>Zamanı gelince kendiliğinden${anyAuto ? '' : ' (bağlı hesap yok)'}</option><option value="elle"${p.publish_mode !== 'otomatik' ? ' selected' : ''}>Hatırlatın, ben paylaşırım</option></select></label></div>
<fieldset class="chan-sel"><legend>Nerede paylaşılsın?</legend>${accs.length ? `<div class="chan-chips">${accs.map(a => `<label class="chan-chip${a.kind ? '' : ' manual'}" title="${esc(a.kind ? KIND_NAME[a.kind] : 'Elle paylaşım')}"><input type="checkbox" name="account_ids" value="${a.id}" data-max="${PLATFORMS[a.platform]?.max || 2200}" data-plat="${esc(a.platform)}"${selected.has(a.id) ? ' checked' : ''}${dis}>${avatar(a, 30)}<span>${esc(a.name || a.handle)}<small>${esc(PLATFORMS[a.platform]?.name || a.platform)}${a.kind ? '' : ' · elle'}${a.kind && a.status !== 'bagli' ? ' · bağlantı koptu' : ''}</small></span></label>`).join('')}</div>` : `<p class="muted" style="margin:0">Bu markada hesap yok. <a href="/kanallar">Hesap bağlayın</a>.</p>`}</fieldset>
<details class="more"${more ? ' open' : ''}><summary>Diğer ayarlar</summary><div class="stack"><label>Başlık (yalnız sizin için)<input name="title" maxlength="120" value="${esc(p.title || '')}"${dis}></label>
<div class="row"><label>Biçim<select name="format"${dis}>${opts(Object.fromEntries(Object.entries(FORMATS).map(([k, v]) => [k, v.name])), p.format)}</select></label><label>Konu<select name="pillar"${dis}><option value="">Seçilmedi</option>${opts(Object.fromEntries([...new Set([...(brand.pillars || []), ...(p.pillar ? [p.pillar] : [])])].map(x => [x, x])), p.pillar)}</select></label></div>
<div class="row"><label>Tekrar<select name="repeat_rule"${dis}><option value="">Tekrar yok</option>${opts(REPEATS, p.repeat_rule)}</select></label><label>Tekrar bitişi<input type="date" name="repeat_until" value="${p.repeat_until ? String(p.repeat_until).slice(0, 10) : ''}"${dis}></label></div>
<label>İlk yorum (isteğe bağlı)<textarea name="first_comment" rows="2" maxlength="2200"${dis}>${esc(p.first_comment || '')}</textarea></label>
<label>Görsel fikri / çekim notu<textarea name="visual_brief" rows="2" maxlength="1000"${dis}>${esc(p.visual_brief || '')}</textarea></label>
<label>Etiketler (iç takip; virgülle)<input name="tags" maxlength="200" list="tag-list" value="${esc((p.tags || []).join(', '))}" placeholder="kampanya, kış"${dis}><datalist id="tag-list">${wsTags.map(t => `<option value="${esc(t.name)}">`).join('')}</datalist></label>
${edit ? `<div><button class="ghost" formaction="/gonderi/${p.id}/kisalt" formnovalidate title="Metindeki bağlantıları tıklama takipli kısa linke çevirir (önce kaydedin)">Bağlantıları kısalt</button></div>` : ''}</div></details>
${edit ? `<div class="ed-f">${main}<button class="${main ? 'ghost' : 'gold'}" name="islem" value="kaydet">Kaydet</button></div>` : ''}</form>
${panel}</div>
<div class="stack"><section class="card stack" id="gorseller"><h2>Görseller</h2>${p.media_ids?.length ? `<div class="thumbs">${p.media_ids.map((id, i) => `<div style="text-align:center"><a href="/medya/${id}" target="_blank"><img src="/medya/${id}" alt="Görsel ${i + 1}"></a>${qcs.has(id) ? `<span class="qc-badge" title="${esc((qcs.get(id)?.sorunlar || []).join(' · '))}">${badge(qcLabel(qcs.get(id)), qcTone(qcs.get(id)))}</span>` : ''}${edit ? `<form method="post" action="/gonderi/${p.id}/gorsel-cikar">${f}<input type="hidden" name="media_id" value="${id}"><button class="ghost" style="padding:2px 8px;font-size:12px">Çıkar</button></form>` : ''}</div>`).join('')}</div>` : '<p class="muted">Henüz görsel yok. Kendi fotoğrafınızı yükleyin ya da marka şablonuyla hazırlayın.</p>'}
${edit ? `<div class="row"><a class="btn" href="/gonderi/${p.id}/sablon">Şablonla hazırla</a><a class="btn ghost" href="/gonderi/${p.id}/kutuphane">Fotoğraflarımdan seç</a></div>
<form class="row" method="post" action="/medya" enctype="multipart/form-data" data-jpeg>${f}<input type="hidden" name="back" value="/gonderi/${p.id}"><label>Fotoğraf yükle<input type="file" name="files" accept="image/*" multiple required></label><button class="ghost">Yükle</button></form>` : ''}</section>
${targets.length || p.publish_error ? `<section class="card"><h2>Paylaşım durumu</h2>${p.publish_error ? `<div class="err">${esc(p.publish_error)}</div>` : ''}${targets.map(t => `<div class="row" style="justify-content:space-between;border-top:1px solid #ECE6DA;padding-top:8px"><span><strong>${esc(t.name)}</strong> <span class="muted">${esc(PLATFORMS[t.platform]?.name || t.platform)}</span>${t.error && t.status !== 'paylasildi' ? `<br><span class="muted">${esc(t.error)}</span>` : ''}</span>
<span>${t.status === 'paylasildi' ? `${badge('Paylaşıldı', 'ok')}${t.url ? ` <a href="${esc(t.url)}" target="_blank" rel="noopener">Gönderiyi aç</a>` : ''}` : t.status === 'hata' ? badge(t.attempts >= 3 ? 'Başarısız' : `Yeniden denenecek (${t.attempts}/3)`, t.attempts >= 3 ? 'bad' : 'warn') : badge('Bekliyor', 'muted')}</span></div>`).join('')}
${edit && (p.publish_error || targets.some(t => t.status === 'hata')) ? `<form method="post" action="/gonderi/${p.id}/yeniden" style="margin-top:10px">${f}<button class="gold">Yeniden dene</button></form>` : ''}</section>` : ''}
${prevPlats.length ? `<section class="card"><h2>Önizleme</h2><div class="pv-tabs">${prevPlats.map((k, i) => `<button type="button" class="pv-tab${i ? '' : ' on'}" data-pv-tab="${k}">${esc(PLATFORMS[k].name)}</button>`).join('')}</div>
${prevPlats.map((k, i) => { const a = accs.find(x => selected.has(x.id) && x.platform === k); return `<div class="pv pv-${k}" data-pv="${k}"${i ? ' hidden' : ''}><div class="pv-h">${avatar(a, 32)}<div><strong>${esc(a.name || a.handle)}</strong><small>${k === 'linkedin' ? 'Şimdi · 🌐' : k === 'facebook' ? 'Şimdi · Herkese açık' : esc(a.handle || '')}</small></div></div>
${k === 'instagram' ? `${firstImg ? `<img class="pv-img" src="/medya/${firstImg}" alt="">` : '<div class="pv-img pv-empty">Instagram gönderisi için görsel gerekli</div>'}<p class="pv-t"><strong>${esc((a.handle || a.name || '').replace(/^@/, ''))}</strong> <span data-pv-text></span></p>`
  : `<p class="pv-t" data-pv-text></p>${firstImg ? `<img class="pv-img" src="/medya/${firstImg}" alt="">` : ''}`}</div>`; }).join('')}<p class="muted" style="margin:8px 0 0;font-size:12px">Yaklaşık görünüm; platform metni kısaltabilir.</p></section>` : ''}
<section class="card"><h2>Notlar</h2><form class="stack" method="post" action="/gonderi/${p.id}/not">${f}<textarea name="body" rows="2" maxlength="2000" required placeholder="Ekibe not ya da düzeltme isteği"></textarea><div><button class="ghost">Not ekle</button></div></form>
${notes.map(n => `<div style="border-top:1px solid #ECE6DA;padding-top:8px"><strong>${esc(n.author || '')}</strong> <span class="muted">${fmtDateTime(n.created_at)}${n.kind !== 'not' ? ' · ' + esc({ durum: 'durum', duzeltme: 'düzeltme isteği', musteri: 'müşteri', editor: 'Arvela editör' }[n.kind] || n.kind) : ''}</span><p style="margin:4px 0;white-space:pre-wrap">${esc(n.body)}</p></div>`).join('')}</section></div></div>`, '/takvim'));
  });
  route('POST', '/gonderi/:id', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id); const b = ctx.body;
    if (p.status === 'paylasildi') throw new HttpError(400, 'Paylaşılmış gönderi değiştirilemez.');
    const accs = await all('SELECT id, platform, kind, status FROM accounts WHERE brand_id=$1', [p.brand_id]);
    const ids = [...new Set([].concat(b.account_ids || []).map(Number))].filter(id => accs.some(a => a.id === id));
    const platforms = [...new Set(ids.map(id => accs.find(a => a.id === id).platform))].filter(k => PLATFORMS[k]);
    const mode = b.mode === 'otomatik' && ids.some(id => accs.find(a => a.id === id).kind) ? 'otomatik' : 'elle';
    const tags = [...new Set(String(b.tags || '').split(',').map(t => t.trim().slice(0, 30)).filter(Boolean))].slice(0, 8);
    for (const t of tags) await q('INSERT INTO tags (workspace_id, name) VALUES ($1,$2) ON CONFLICT DO NOTHING', [ctx.ws.id, t]);
    const repeat = REPEATS[b.repeat_rule] ? b.repeat_rule : null; const until = repeat && /^\d{4}-\d{2}-\d{2}$/.test(b.repeat_until || '') ? b.repeat_until : null;
    const when = b.scheduled_at ? fromLocalInput(b.scheduled_at) : null; if (b.scheduled_at && !when) throw new HttpError(400, 'Paylaşım zamanı geçersiz.');
    // onaylanmış gönderi değişirse yeniden onaya düşer
    const known = (p.account_ids || []).filter(id => accs.some(a => a.id === id)); const changed = contentChanged({ ...p, account_ids: known }, { caption: b.caption, scheduled_at: when, hashtags: nn(b.hashtags), first_comment: nn(b.first_comment), account_ids: ids });
    const st = p.status === 'onaylandi' && changed && ctx.lim.approvals ? 'taslak' : p.status;
    await q(`UPDATE posts SET title=$1, platforms=$2, scheduled_at=$3, format=$4, pillar=$5, caption=$6, hashtags=$7, first_comment=$8, visual_brief=$9, status=$10, account_ids=$11, publish_mode=$12, tags=$13, repeat_rule=$14, repeat_until=$15, publish_error=NULL, updated_at=now() WHERE id=$16`,
      [clip(nn(b.title), 120), platforms, when, FORMATS[b.format] ? b.format : 'kare', clip(nn(b.pillar), 60), clip(b.caption ?? '', 63206), clip(nn(b.hashtags), 600), clip(nn(b.first_comment), 2200), clip(nn(b.visual_brief), 1000), st, ids, mode, tags, repeat, until, p.id]);
    await q(`DELETE FROM post_targets WHERE post_id=$1 AND status<>'paylasildi' AND NOT (account_id = ANY($2::int[]))`, [p.id, ids]);
    if (st !== p.status) await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'durum','Onaylı içerik (metin, etiket, ilk yorum, hesap ya da zaman) değişti; yeniden onay gerekiyor.')`, [p.id, ctx.user.id, ctx.user.name]);
    await audit(ctx, 'post.update', { id: p.id });
    if (b.islem === 'gorsel') return redirect(res, `/gonderi/${p.id}#gorseller`);
    const go = ['onaya', 'onayla'].includes(b.islem) ? b.islem : null; if (go) await setStatus(ctx, await postFor(ctx, p.id), go); // önce kaydedilir, yazılan metin kaybolmaz
    redirect(res, `/gonderi/${p.id}?tamam=${go ? doneCode(go, { publish_mode: mode }) : 'kaydet'}`);
  });
  route('POST', '/gonderi/:id/durum', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); await setStatus(ctx, p, ctx.body.action, ctx.body.comment);
    redirect(res, withDone(ctx.body.back === 'paylas' ? `/gonderi/${p.id}/paylas` : safeBack(ctx.body.back, `/gonderi/${p.id}`), doneCode(ctx.body.action, p)));
  });
  // Toplu durum değişikliği (Gönderiler listesi): her gönderi tek tek aynı kurallardan geçer
  route('POST', '/gonderiler/toplu', async (ctx, res) => {
    const ids = [].concat(ctx.body.ids || []).map(int).filter(Boolean).slice(0, 100); const action = String(ctx.body.action || '');
    if (!ids.length) throw new HttpError(400, 'En az bir gönderi seçin.'); if (!BULK[action]) throw new HttpError(400, 'Geçersiz işlem.');
    let ok = 0; const errs = [], onaya = [];
    for (const id of ids) { const p = await one('SELECT p.*, b.name brand FROM posts p JOIN brands b ON b.id=p.brand_id WHERE p.id=$1 AND p.workspace_id=$2', [id, ctx.ws.id]); if (!p) continue;
      try { if (await setStatus(ctx, p, action, '', false) === 'onay') onaya.push(p); ok++; } catch (e) { errs.push(`${p.title || 'Gönderi ' + p.id}: ${e.message}`); } }
    await onBulkApproval({ ...ctx.ws, lim: ctx.lim }, onaya, { actorId: ctx.user.id, actorName: ctx.user.name });
    const msg = `${ok} gönderi "${BULK[action]}" yapıldı.${errs.length ? ` ${errs.length} gönderi atlandı: ${errs.slice(0, 3).join(' · ')}${errs.length > 3 ? ' …' : ''}` : ''}`;
    if (['/onaylar', '/onaylar?marka=hepsi'].includes(ctx.body.back)) return redirect(res, `/onaylar?${new URLSearchParams({ ...(ctx.body.back === '/onaylar' ? {} : { marka: 'hepsi' }), sonuc: msg })}`);
    redirect(res, `/gonderiler?${new URLSearchParams({ ...(ctx.body.durum ? { durum: ctx.body.durum } : {}), sonuc: msg })}`);
  });
  registerRest();
}
const BULK = { onaya: 'Onaya gönder', onayla: 'Onayla', taslak: 'Taslağa al', iptal: 'İptal et' };
// onayBildir=false: onay e-postasını çağıran toplu gönderir
export async function setStatus(ctx, p, action, rawComment, onayBildir = true) {
  {
    if (!['duzeltme', 'onayla'].includes(action)) needUsable(ctx);
    const t = transition(action, p, ctx.user.role, ctx.lim); if (t.error) throw new HttpError(400, t.error);
    if (t.to === 'onay' && !p.caption) throw new HttpError(400, 'Onaya göndermeden önce metni yazın.');
    const comment = clip(nn(rawComment), 1000); if (t.to === 'duzeltme' && !comment) throw new HttpError(400, 'Neyin düzeltilmesini istediğinizi yazın.');
    await q(`UPDATE posts SET status=$1, updated_at=now()${t.to === 'paylasildi' ? ', published_at=now(), published_by=$3' : ''} WHERE id=$2`, t.to === 'paylasildi' ? [t.to, p.id, ctx.user.id] : [t.to, p.id]);
    await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,$4,$5)`, [p.id, ctx.user.id, ctx.user.name, t.to === 'duzeltme' ? 'duzeltme' : 'durum', t.to === 'duzeltme' ? comment : `${POST_ST[p.status]} → ${POST_ST[t.to]}${comment ? ': ' + comment : ''}`]);
    if (t.to === 'paylasildi') await createNextRepeat(p);
    if (t.to === 'onay' && ctx.ws.editor_service) await q(`UPDATE posts SET editor_status='bekliyor' WHERE id=$1 AND editor_status IS DISTINCT FROM 'bekliyor'`, [p.id]);
    if (onayBildir || t.to !== 'onay') await onStatus({ ...ctx.ws, lim: ctx.lim }, p, t.to, { actorId: ctx.user.id, actorName: ctx.user.name, comment });
    await audit(ctx, 'post.status', { id: p.id, from: p.status, to: t.to }); return t.to;
  }
}
function registerRest() {
  route('POST', '/gonderi/:id/editore', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id);
    if (!ctx.ws.editor_service) throw new HttpError(402, 'İnsan editör kontrolü bir eklentidir; Paket sayfasından isteyebilirsiniz.');
    if (!p.caption) throw new HttpError(400, 'Önce metni yazın.'); if (p.status === 'paylasildi') throw new HttpError(400, 'Paylaşılmış gönderi.');
    await q(`UPDATE posts SET editor_status='bekliyor' WHERE id=$1`, [p.id]);
    await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'durum','Editör kontrolüne gönderildi.')`, [p.id, ctx.user.id, ctx.user.name]);
    await audit(ctx, 'post.editor', { id: p.id }); redirect(res, `/gonderi/${p.id}`);
  });
  route('POST', '/gonderi/:id/yeniden', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id);
    if (p.status === 'paylasildi') throw new HttpError(400, 'Gönderi zaten paylaşıldı.');
    await q(`UPDATE post_targets SET attempts=0, next_try=NULL, error=NULL, status='bekliyor' WHERE post_id=$1 AND status='hata'`, [p.id]);
    await q('UPDATE posts SET publish_error=NULL WHERE id=$1', [p.id]); await audit(ctx, 'post.retry', { id: p.id }); redirect(res, ctx.body.back === '/' ? withDone('/', 'yeniden') : `/gonderi/${p.id}`);
  });
  route('POST', '/gonderi/:id/cogalt', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id);
    if (await monthCount(ctx.ws.id) >= ctx.lim.postsPerMonth) throw new HttpError(402, `Bu ayki gönderi sınırına ulaştınız (${ctx.lim.postsPerMonth}).`);
    const c = await one(`INSERT INTO posts (workspace_id, brand_id, platforms, account_ids, publish_mode, status, title, caption, hashtags, first_comment, visual_brief, pillar, format, template, template_data, media_ids, tags, created_by)
      SELECT workspace_id, brand_id, platforms, account_ids, publish_mode, 'taslak', COALESCE(title, '') || ' (kopya)', caption, hashtags, first_comment, visual_brief, pillar, format, template, template_data, media_ids, tags, $2 FROM posts WHERE id=$1 RETURNING id`, [p.id, ctx.user.id]);
    await audit(ctx, 'post.duplicate', { from: p.id, id: c.id }); redirect(res, `/gonderi/${c.id}`);
  });
  route('POST', '/gonderi/:id/zaman', async (ctx, res, pr) => { // takvimde sürükle-bırak
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id);
    if (p.status === 'paylasildi') throw new HttpError(400, 'Paylaşılmış gönderi taşınamaz.');
    const day = /^\d{4}-\d{2}-\d{2}$/.test(ctx.body.gun || '') ? ctx.body.gun : null; if (!day) throw new HttpError(400, 'Gün geçersiz.');
    const hm = /^([01]\d|2[0-3]):[0-5]\d$/.test(ctx.body.saat || '') ? ctx.body.saat : (p.scheduled_at ? toLocalInput(p.scheduled_at).slice(11, 16) : '19:00');
    const when = fromLocalInput(`${day}T${hm}`); const st = p.status === 'onaylandi' && ctx.lim.approvals ? 'taslak' : p.status;
    await q('UPDATE posts SET scheduled_at=$1, status=$2, updated_at=now() WHERE id=$3', [when, st, p.id]);
    if (st !== p.status) await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'durum','Zaman değişti; yeniden onay gerekiyor.')`, [p.id, ctx.user.id, ctx.user.name]);
    await audit(ctx, 'post.move', { id: p.id }); send(res, 200, JSON.stringify({ ok: true, reapprove: st !== p.status }), 'application/json; charset=utf-8');
  });
  route('POST', '/gonderi/:id/not', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); if (!nn(ctx.body.body)) throw new HttpError(400, 'Not boş olamaz.');
    await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'not',$4)`, [p.id, ctx.user.id, ctx.user.name, clip(ctx.body.body, 2000)]); redirect(res, `/gonderi/${p.id}`);
  });
  route('POST', '/gonderi/:id/gorsel-cikar', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); const p = await postFor(ctx, pr.id);
    await q('UPDATE posts SET media_ids = array_remove(media_ids, $1::int), updated_at=now() WHERE id=$2', [int(ctx.body.media_id), p.id]); if (p.media_ids?.includes(int(ctx.body.media_id))) await mediaChanged(p.id, byUser(ctx)); redirect(res, `/gonderi/${p.id}`);
  });
  route('GET', '/gonderi/:id/kutuphane', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); const p = await postFor(ctx, pr.id);
    const rows = await all(`SELECT id FROM media WHERE workspace_id=$1 AND brand_id=$2 AND kind<>'logo' ORDER BY id DESC LIMIT 120`, [ctx.ws.id, p.brand_id]);
    send(res, 200, layout(ctx, 'Görsel seç', `<div class="page-head"><div><p class="muted" style="margin:0"><a href="/gonderi/${p.id}">Gönderiye dön</a></p><h1>Kütüphaneden görsel seç</h1></div></div>
<form class="stack" method="post" action="/gonderi/${p.id}/kutuphane">${csrf(ctx)}<div class="media-grid">${rows.map(m => `<figure><label style="display:block;cursor:pointer"><img src="/medya/${m.id}?k=1" alt="" loading="lazy"><figcaption><span><input type="checkbox" name="media" value="${m.id}"${p.media_ids?.includes(m.id) ? ' checked disabled' : ''}> Seç</span></figcaption></label></figure>`).join('') || '<p class="muted">Kütüphane boş.</p>'}</div>
<div><button class="gold">Seçilenleri ekle</button></div></form>`, '/takvim'));
  });
  route('POST', '/gonderi/:id/kutuphane', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); const p = await postFor(ctx, pr.id);
    const ids = [].concat(ctx.body.media || []).map(int).filter(Boolean);
    const ok = ids.length ? (await all('SELECT id FROM media WHERE id = ANY($1::int[]) AND workspace_id=$2', [ids, ctx.ws.id])).map(r => r.id) : [];
    const merged = [...new Set([...(p.media_ids || []), ...ok])].slice(0, 10);
    await q('UPDATE posts SET media_ids=$1, updated_at=now() WHERE id=$2', [merged, p.id]); if (merged.length !== (p.media_ids || []).length) await mediaChanged(p.id, byUser(ctx)); redirect(res, `/gonderi/${p.id}`);
  });

  // ---------- Şablon görsel ----------
  const tplData = (sp) => ({ baslik: clip(sp.get('baslik'), 200) || '', alt: clip(sp.get('alt'), 200) || '', cta: clip(sp.get('cta'), 32) || '', maddeler: clip(sp.get('maddeler'), 600) || '', ust: clip(sp.get('ust'), 40) || '' });
  route('GET', '/gonderi/:id/sablon', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); const p = await postFor(ctx, pr.id); const d = p.template_data || {};
    const photos = await all(`SELECT id FROM media WHERE workspace_id=$1 AND brand_id=$2 AND kind='upload' ORDER BY id DESC LIMIT 40`, [ctx.ws.id, p.brand_id]);
    const tpl = p.template || 'kapak'; const photo = d.photo || p.media_ids?.[0] || photos[0]?.id || '';
    send(res, 200, layout(ctx, 'Şablon görsel', `<div class="page-head"><div><p class="muted" style="margin:0"><a href="/gonderi/${p.id}">Gönderiye dön</a></p><h1>Şablondan görsel</h1><p>Markanızın renkleri, yazı stili ve logosuyla. Renkleri Markalar sayfasından değiştirebilirsiniz.</p></div></div>
<div class="grid2" style="align-items:start"><form id="tpl-form" class="card stack">${csrf(ctx)}
<fieldset style="border:0;padding:0;margin:0"><legend class="muted" style="font-size:13px;font-weight:600;margin-bottom:6px">Şablon</legend><div class="tpl-grid">${Object.entries(TEMPLATES).map(([k, v]) => `<label><input type="radio" name="sablon" value="${k}"${k === tpl ? ' checked' : ''}> ${esc(v.name)}</label>`).join('')}</div></fieldset>
<label>Biçim<select name="bicim">${opts(Object.fromEntries(Object.entries(FORMATS).map(([k, v]) => [k, v.name])), p.format)}</select></label>
<label>Üst etiket (duyuru)<input name="ust" maxlength="40" value="${esc(d.ust || '')}" placeholder="YENİ"></label>
<label>Başlık<textarea name="baslik" rows="2" maxlength="200">${esc(d.baslik || p.title || '')}</textarea></label>
<label>Alt metin<input name="alt" maxlength="200" value="${esc(d.alt || '')}"></label>
<label>Düğme metni (kampanya)<input name="cta" maxlength="32" value="${esc(d.cta || '')}" placeholder="Hemen dene"></label>
<label>Maddeler (liste; her satıra bir, en çok 5)<textarea name="maddeler" rows="4" maxlength="600">${esc(d.maddeler || '')}</textarea></label>
<label>Fotoğraf<select name="foto"><option value="">Fotoğrafsız</option>${photos.map((m, i) => `<option value="${m.id}"${String(m.id) === String(photo) ? ' selected' : ''}>Fotoğraf ${photos.length - i} (#${m.id})</option>`).join('')}</select></label>
${photos.length ? '' : '<p class="muted">Fotoğraflı şablonlar için önce <a href="/medya">Medya</a> sayfasından fotoğraf yükleyin.</p>'}</form>
<div class="stack"><div class="preview" data-render="/gonderi/${p.id}/sablon.svg"></div><div class="row"><button class="gold" data-save-png="/gonderi/${p.id}/sablon">Görseli kaydet ve gönderiye ekle</button></div></div></div>`, '/takvim'));
  });
  route('GET', '/gonderi/:id/sablon.svg', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); const sp = ctx.url.searchParams; const brand = await one('SELECT * FROM brands WHERE id=$1', [p.brand_id]);
    const photo = sp.get('foto') ? await mediaDataUri(ctx.ws.id, sp.get('foto')) : null; const logo = brand.logo_id ? await mediaDataUri(ctx.ws.id, brand.logo_id) : null;
    const tpl = TEMPLATES[sp.get('sablon')] ? sp.get('sablon') : 'kapak'; const format = FORMATS[sp.get('bicim')] ? sp.get('bicim') : p.format;
    const data = tplData(sp);
    if (ctx.user.role !== 'approver') await q('UPDATE posts SET template=$1, template_data=$2, format=$3 WHERE id=$4', [tpl, JSON.stringify({ ...data, photo: int(sp.get('foto')) }), format, p.id]);
    send(res, 200, renderSvg({ template: tpl, format, data, brand, photo, logo }), 'image/svg+xml', { 'Cache-Control': 'no-store' });
  });
  route('POST', '/gonderi/:id/sablon', async (ctx, res, pr) => {
    need(ctx, 'owner', 'editor'); needUsable(ctx); const p = await postFor(ctx, pr.id);
    const f = ctx.files.find(x => x.field === 'file'); if (!f) throw new HttpError(400, 'Görsel gelmedi.');
    const m = await saveImage(ctx, f.data, `sablon-${p.id}.png`, 'render', p.brand_id);
    await q('UPDATE posts SET media_ids = array_prepend($1::int, media_ids), updated_at=now() WHERE id=$2', [m.id, p.id]); await mediaChanged(p.id, byUser(ctx));
    await audit(ctx, 'post.render', { id: p.id, media: m.id }); send(res, 200, JSON.stringify({ redirect: `/gonderi/${p.id}` }), 'application/json');
  });

  // ---------- Paylaşım sayfası (telefon için) ----------
  route('GET', '/gonderi/:id/paylas', async (ctx, res, pr) => {
    const p = await postFor(ctx, pr.id); const f = csrf(ctx);
    const acc = await all('SELECT platform, handle FROM accounts WHERE brand_id=$1 AND platform = ANY($2::text[])', [p.brand_id, p.platforms || []]);
    const text = [p.caption, p.hashtags].filter(Boolean).join('\n\n');
    const canPub = !transition('paylasildi', p, ctx.user.role, ctx.lim).error;
    send(res, 200, layout(ctx, 'Paylaş', `<div class="page-head"><div><p class="muted" style="margin:0"><a href="/gonderi/${p.id}">Gönderiye dön</a></p><h1>Paylaşım</h1><p>${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'} · ${plats(p)} ${badge(POST_ST[p.status], POST_TONE[p.status])}</p></div></div>
${p.status !== 'onaylandi' && ctx.lim.approvals && p.status !== 'paylasildi' ? '<div class="note">Bu gönderi henüz onaylanmadı.</div>' : ''}
<div class="grid2" style="align-items:start"><section class="card"><h2>1. Görselleri indirin</h2>${p.media_ids?.length ? `<div class="thumbs">${p.media_ids.map((id, i) => `<a href="/medya/${id}?indir=1"><img src="/medya/${id}" alt="Görsel ${i + 1}"></a>`).join('')}</div><p class="muted">Görsele dokunun; telefonunuza kaydedilir.</p>` : '<p class="muted">Görsel yok.</p>'}</section>
<section class="card"><h2>2. Metni kopyalayın</h2><textarea id="share-text" rows="8" readonly>${esc(text)}</textarea><div><button class="gold" data-copy="#share-text">Metni kopyala</button></div>
${p.first_comment ? `<label>İlk yorum<textarea id="share-comment" rows="2" readonly>${esc(p.first_comment)}</textarea></label><div><button class="ghost" data-copy="#share-comment">Yorumu kopyala</button></div>` : ''}</section>
<section class="card"><h2>3. Paylaşın</h2><p class="muted">Uygulamayı açın, görseli seçin ve metni yapıştırın.</p>${acc.map(a => `<p><strong>${esc(PLATFORMS[a.platform]?.name || a.platform)}</strong> · ${esc(a.handle)}</p>`).join('') || '<p class="muted">Bu platformlar için hesap eklenmemiş.</p>'}
${canPub ? `<form method="post" action="/gonderi/${p.id}/durum">${f}<input type="hidden" name="action" value="paylasildi"><input type="hidden" name="back" value="paylas"><button class="gold">Paylaştım, işaretle</button></form>` : p.status === 'paylasildi' ? `<div class="flash">Paylaşıldı: ${fmtDateTime(p.published_at)}</div>` : ''}</section></div>`, '/takvim'));
  });
}
