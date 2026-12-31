// Arvela Social — analitik: kanal takipçileri, paylaşılan gönderilerin etkileşimi, kısa link tıklamaları.
import { route, send, redirect } from './server.mjs';
import { all } from './db.mjs';
import { layout } from './ui.mjs';
import { esc, int, fmtDateTime } from './lib.mjs';
import { PLATFORMS } from './plans.mjs';
import { avatar } from './channels.mjs';
import { pic, titleOf } from './galeri.mjs';
import { bars, donut, heat, platColor, platEmo, chartData } from './viz.mjs';

export const METRIC_NAMES = { views: 'Görüntülenme', reach: 'Erişim', likes: 'Beğeni', comments: 'Yorum', shares: 'Paylaşım', saved: 'Kaydetme', clicks: 'Tıklama' };
// Saf hesap (testli): hedef satırlarından toplamlar
export function sumMetrics(rows) {
  const t = {}; for (const r of rows) for (const [k, v] of Object.entries(r.metrics || {})) if (typeof v === 'number') t[k] = (t[k] || 0) + v;
  t.engagement = (t.likes || 0) + (t.comments || 0) + (t.shares || 0) + (t.saved || 0); return t;
}

export function register() {
  route('GET', '/analitik', async (ctx, res) => {
    const b = ctx.brand; if (!b) return redirect(res, '/baslangic');
    const days = [7, 30, 90].includes(int(ctx.url.searchParams.get('gun'))) ? int(ctx.url.searchParams.get('gun')) : 30;
    const accs = await all('SELECT * FROM accounts WHERE brand_id=$1 ORDER BY (kind IS NULL), platform, id', [b.id]);
    const rows = await all(`SELECT t.*, p.title, p.caption, p.pillar, p.media_ids, a.name acc, a.platform FROM post_targets t JOIN posts p ON p.id=t.post_id JOIN accounts a ON a.id=t.account_id
      WHERE p.brand_id=$1 AND t.status='paylasildi' AND t.published_at > now() - ($2 || ' days')::interval ORDER BY t.published_at DESC`, [b.id, String(days)]);
    const links = await all(`SELECT s.code, s.url, s.clicks, p.title FROM shortlinks s LEFT JOIN posts p ON p.id=s.post_id WHERE s.workspace_id=$1 AND (p.brand_id=$2 OR p.id IS NULL) AND s.created_at > now() - ($3 || ' days')::interval ORDER BY s.clicks DESC LIMIT 20`, [ctx.ws.id, b.id, String(days)]);
    const base = new Map((await all(`SELECT DISTINCT ON (l.account_id) l.account_id, l.day, l.followers FROM follower_log l JOIN accounts a ON a.id=l.account_id WHERE a.brand_id=$1 AND l.day >= (now() - ($2 || ' days')::interval)::date ORDER BY l.account_id, l.day`, [b.id, String(days)])).map(r => [r.account_id, r])); // dönemin ilk ölçümü
    const grow = (a) => { const g = base.get(a.id); if (!g || a.followers == null || Date.now() - new Date(g.day) < 2 * 864e5) return ''; const d = a.followers - g.followers; return ` <span class="pill">${d > 0 ? '+' : ''}${fmt(d)} · ${new Date(g.day).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} tarihinden beri</span>`; };
    const tot = sumMetrics(rows); const clicks = links.reduce((s, l) => s + l.clicks, 0);
    const manual = (await all(`SELECT count(*)::int n FROM posts WHERE brand_id=$1 AND status='paylasildi' AND published_at > now() - ($2 || ' days')::interval AND publish_mode<>'otomatik'`, [b.id, String(days)]))[0].n;
    const perAcc = accs.filter(a => a.kind).map(a => { const r = rows.filter(x => x.account_id === a.id); return { a, n: r.length, t: sumMetrics(r) }; });
    const top = [...rows].sort((x, y) => (sumMetrics([y]).engagement + (y.metrics?.views || y.metrics?.reach || 0) / 100) - (sumMetrics([x]).engagement + (x.metrics?.views || x.metrics?.reach || 0) / 100)).slice(0, 10);
    // boyu görüntülenmeyle orantılı fotoğraf sütunları: en çok görülen 8 gönderi (aynı gönderi birden çok hesapta paylaşıldıysa toplanır)
    const see = (r) => r.metrics?.views ?? r.metrics?.reach ?? 0; const seen = rows.reduce((x, r) => x + see(r), 0);
    const byPost = new Map(); for (const r of rows) { const o = byPost.get(r.post_id) || { ...r, v: 0 }; o.v += see(r); byPost.set(r.post_id, o); }
    const cols = [...byPost.values()].filter(x => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 8);
    const fmt = (n) => n == null ? '—' : Number(n).toLocaleString('tr-TR');
    send(res, 200, layout(ctx, 'Sonuçlar', `<div class="page-head"><div><h1>${seen ? `${days} günde ${fmt(seen)} görüntülenme` : 'Sonuçlar'}</h1><p>${esc(b.name)}, son ${days} gün. Sayılar 6 saatte bir yenilenir.</p></div>
<div class="seg">${[7, 30, 90].map(d => `<a class="${d === days ? 'on' : ''}" href="/analitik?gun=${d}">${d} gün</a>`).join('')}</div></div>
${accs.some(a => a.kind) ? '' : '<div class="note">Sonuçları görmek için <a href="/kanallar">bir sosyal hesap bağlayın</a>. Elle paylaşılan gönderilerin sayıları platformdan okunamaz.</div>'}
${cols.length > 1 ? `<section class="stack"><h2>En çok görülenler</h2><div><div class="cols">${cols.map((x, i) => `<a href="/gonderi/${x.post_id}" data-panel style="--p:${Math.max(14, Math.round(x.v / cols[0].v * 100))}%;animation-delay:${i * 50}ms" title="${esc(titleOf(x))}" aria-label="${esc(titleOf(x))}: ${fmt(x.v)} görüntülenme">${pic(x, { eager: true })}<b>${fmt(x.v)}</b></a>`).join('')}</div><div class="cols-l" aria-hidden="true">${cols.map(x => `<span>${new Date(x.published_at).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short' })}</span>`).join('')}</div></div></section>` : ''}
<div class="kpi kpi-emo"><div><i aria-hidden="true">📣</i><b>${rows.length}</b><span>otomatik paylaşım${manual ? ` · ${manual} elle` : ''}</span></div><div><i aria-hidden="true">👀</i><b>${fmt(tot.views ?? tot.reach ?? null)}</b><span>görüntülenme / erişim</span></div><div><i aria-hidden="true">💬</i><b>${fmt(tot.engagement)}</b><span>etkileşim</span></div><div><i aria-hidden="true">🔗</i><b>${fmt(clicks)}</b><span>kısa link tıklaması</span></div></div>
${rows.length ? (() => { const cd = chartData(rows, days); return `<div class="grid2"><section class="card"><h2>Etkileşim nasıl gidiyor?</h2><p class="muted" style="margin:0;font-size:12px">${days > 30 ? 'Haftalık' : 'Günlük'} ağırlıklı etkileşim (yorum ×2, paylaşım ve kaydetme ×3)</p>${bars(cd.series.map((x, i) => ({ ...x, label: cd.series.length > 16 && i % 3 ? '' : x.label })), { h: 150 })}</section>
<section class="card"><h2>Nereden geliyor?</h2>${donut(Object.entries(cd.plat).map(([k, v]) => ({ label: `${platEmo(k)} ${PLATFORMS[k]?.name || k}`, value: v, color: platColor(k) })), { center: fmt(tot.engagement), sub: 'etkileşim' })}</section></div>
<section class="card"><h2>En iyi gün ve saatler</h2><p class="muted" style="margin:0;font-size:12px">Koyu kare = o gün ve saatte paylaşılanlar daha çok etkileşim aldı. Performans Analisti planlamada bunu kullanır.</p>${heat(cd.cells)}</section>`; })()
  : `<section class="card"><div class="empty-v"><span>📊</span><p><strong>Grafikler ilk ölçümle dolacak.</strong></p><p>Bağlı kanallardan otomatik paylaşılan gönderilerin etkileşimi 6 saatte bir okunur; eğilim, platform payı ve en iyi saat haritası burada çizilir.</p></div></section>`}
<div class="chan-grid">${perAcc.map(({ a, n, t }) => `<section class="card chan">${avatar(a, 40)}<div class="chan-b"><strong>${esc(a.name || a.handle)}</strong><span class="muted">${esc(PLATFORMS[a.platform]?.name || a.platform)}</span>
<span>${a.followers != null ? `<strong>${fmt(a.followers)}</strong> takipçi${grow(a)}` : '<span class="muted">Takipçi sayısı okunamıyor</span>'}</span><span class="muted">${n} gönderi · ${fmt(t.engagement)} etkileşim${t.views || t.reach ? ` · ${fmt(t.views || t.reach)} görüntülenme` : ''}</span></div></section>`).join('')}</div>
<section class="card"><h2>Gönderi gönderi</h2><div class="tbl"><table><tr><th>Gönderi</th><th>Kanal</th><th>Paylaşım</th>${['views', 'reach', 'likes', 'comments', 'shares', 'saved'].map(k => `<th>${METRIC_NAMES[k]}</th>`).join('')}</tr>
${top.map(r => `<tr><td><a href="/gonderi/${r.post_id}">${esc(r.title || String(r.caption || 'Başlıksız').slice(0, 50))}</a>${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">aç</a>` : ''}</td><td>${esc(r.acc)}</td><td>${fmtDateTime(r.published_at)}</td>${['views', 'reach', 'likes', 'comments', 'shares', 'saved'].map(k => `<td>${fmt(r.metrics?.[k])}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="9" class="muted">Bu dönemde otomatik paylaşılan gönderi yok.</td></tr>`}</table></div>
<p class="muted" style="font-size:12px">LinkedIn kişisel profil istatistiklerini dış uygulamalarla paylaşmıyor; LinkedIn için yalnız şirket sayfası istatistikleri görünür.</p></section>
${links.length ? `<section class="card"><h2>Kısa linkler</h2><div class="tbl"><table><tr><th>Bağlantı</th><th>Hedef</th><th>Gönderi</th><th>Tıklama</th></tr>${links.map(l => `<tr><td><code>/l/${esc(l.code)}</code></td><td>${esc(l.url.slice(0, 60))}</td><td>${esc(l.title || '')}</td><td><strong>${fmt(l.clicks)}</strong></td></tr>`).join('')}</table></div></section>` : ''}`, '/analitik'));
  });
}
