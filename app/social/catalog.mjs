// Arvela Social — Ürün kataloğu: markanın sitesini tarar, ürünleri ve gerçek ürün fotoğraflarını saklar; ajanlar plan,
// moodboard ve istemlerde bu katalogu kullanır. Tarama arka planda koşar; site adresi olan markalar haftada bir kendiliğinden taranır.
import { lookup } from 'node:dns/promises';
import { route, send, redirect, audit } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf } from './ui.mjs';
import { esc, int, clip, HttpError, imageType, fmtDateTime } from './lib.mjs';
import { saveImage } from './media.mjs';
import { needAgency } from './agency.mjs';
import { UA, LIMITS, siteOrigin, privateIp, scanSite } from './scrape.mjs';

const THUMB_MAX = 600 * 1024; const IMAGE_MAX = 8 * 1024 * 1024;

// Güvenli sunucu tarafı istek: yalnız herkese açık adresler, yönlendirmeler tek tek denetlenir, boyut ve süre sınırlı
export async function safeGet(url, { max = LIMITS.bytes, timeoutMs = LIMITS.timeoutMs, accept = '*/*' } = {}) {
  let cur = url;
  for (let hop = 0; hop < 4; hop++) {
    const u = new URL(cur); if (!/^https?:$/.test(u.protocol) || u.username || (u.port && !['80', '443'].includes(u.port))) throw new Error('İzin verilmeyen adres.');
    const addrs = await lookup(u.hostname, { all: true }); if (!addrs.length || addrs.some(a => privateIp(a.address))) throw new Error('Özel ağ adresine istek yapılmaz.');
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(cur, { redirect: 'manual', signal: ctl.signal, headers: { 'user-agent': UA, accept } });
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { cur = new URL(r.headers.get('location'), cur).href; continue; }
      const len = Number(r.headers.get('content-length') || 0); if (len > max) { ctl.abort(); return { status: 413, body: Buffer.alloc(0), type: r.headers.get('content-type') || '', url: cur, headers: {} }; }
      const chunks = []; let size = 0;
      for await (const c of r.body || []) { size += c.length; if (size > max) { ctl.abort(); return { status: 413, body: Buffer.alloc(0), type: '', url: cur, headers: {} }; } chunks.push(c); }
      return { status: r.status, body: Buffer.concat(chunks), type: r.headers.get('content-type') || '', url: cur, headers: Object.fromEntries(r.headers) };
    } finally { clearTimeout(t); }
  }
  throw new Error('Çok fazla yönlendirme.');
}
const http = { text: async (url) => { const r = await safeGet(url); return { ...r, body: r.body.toString('utf8') }; } };

// Ürün görselini indirir (yalnız gerçek görsel; boyut sınırlı)
async function fetchImage(url, max) {
  try { const r = await safeGet(url, { max, accept: 'image/*' }); const mime = r.status === 200 ? imageType(r.body) : null; return mime ? { buf: r.body, mime } : null; } catch { return null; }
}

const running = new Set();
export async function startScan({ brand, userId = null, trigger = 'elle' }) {
  const origin = siteOrigin(brand.website); if (!origin) throw new HttpError(400, 'Markanın web sitesi adresi geçerli değil. Marka kartından düzeltin.');
  const busy = await one(`SELECT id FROM product_scans WHERE brand_id=$1 AND status='calisiyor' AND started_at > now() - interval '2 hours'`, [brand.id]);
  if (busy || running.has(brand.id)) return busy?.id || null;
  const s = await one(`INSERT INTO product_scans (workspace_id, brand_id, site, trigger, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id`, [brand.workspace_id, brand.id, origin, trigger, userId]);
  running.add(brand.id);
  setImmediate(() => runScan(s.id, brand, origin).catch(e => console.error('ürün taraması', s.id, e.message)).finally(() => running.delete(brand.id)));
  return s.id;
}

async function runScan(id, brand, origin) {
  const progress = (t) => q('UPDATE product_scans SET progress=$1 WHERE id=$2', [clip(t, 200), id]).catch(() => {});
  try {
    const res = await scanSite(origin, http, { log: progress });
    let added = 0;
    const web = (u) => /^https?:\/\//i.test(String(u || '')) ? u : null; // yalnız http(s) bağlantılar saklanır
    for (const p of res.products) {
      const r = await one(`INSERT INTO products (workspace_id, brand_id, ext_key, name, url, category, categories, price, summary, sku, images, source, active, seen_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true,now())
        ON CONFLICT (brand_id, ext_key) DO UPDATE SET name=EXCLUDED.name, url=EXCLUDED.url, category=EXCLUDED.category, categories=EXCLUDED.categories, price=EXCLUDED.price,
          summary=EXCLUDED.summary, sku=EXCLUDED.sku, images=EXCLUDED.images, source=EXCLUDED.source, active=true, seen_at=now() RETURNING (xmax = 0) AS fresh`,
        [brand.workspace_id, brand.id, clip(p.key || p.url, 300), clip(p.name, 200), clip(web(p.url), 600), clip(p.category, 120), JSON.stringify((p.categories || []).slice(0, 10)), clip(p.price, 60), clip(p.summary, 600), clip(p.sku, 80),
          JSON.stringify((p.images || []).filter(web).slice(0, 8)), p.source]);
      if (r.fresh) added++;
    }
    // Bu taramada görülmeyen ürünler pasife (silinmez). Yalnız eksiksiz mağaza taramasında: yarım kalan sayfa ya da site haritası seçkisi eski ürünleri gizlemez
    if (res.products.length && res.complete) await q(`UPDATE products SET active=false WHERE brand_id=$1 AND seen_at < now() - interval '1 hour'`, [brand.id]);
    // Küçük görseller: önce mağazanın hazır küçük boyutu, yoksa ilk ürün fotoğrafı
    const need = await all(`SELECT id, images FROM products WHERE brand_id=$1 AND active AND thumb IS NULL ORDER BY id LIMIT 2000`, [brand.id]);
    const thumbOf = new Map(res.products.map(p => [p.images?.[0], web(p.thumb)]));
    let images = 0;
    for (let i = 0; i < need.length; i += 6) {
      await Promise.all(need.slice(i, i + 6).map(async (p) => {
        const first = p.images?.[0]; if (!first) return;
        const img = (thumbOf.get(first) && await fetchImage(thumbOf.get(first), THUMB_MAX)) || await fetchImage(first, THUMB_MAX);
        if (img) { images++; await q('UPDATE products SET thumb=$1, thumb_mime=$2 WHERE id=$3', [img.buf, img.mime, p.id]); }
      }));
      if (i % 60 === 0) await progress(`Ürün görselleri: ${Math.min(i + 6, need.length)}/${need.length}`);
    }
    await q(`UPDATE product_scans SET status='bitti', source=$1, found=$2, added=$3, images=$4, categories=$5, notes=$6, progress=NULL, done_at=now() WHERE id=$7`,
      [res.source, res.products.length, added, images, JSON.stringify(res.categories.slice(0, 200)), JSON.stringify(res.notes), id]);
  } catch (e) { await q(`UPDATE product_scans SET status='hata', error=$1, done_at=now() WHERE id=$2`, [clip(String(e.message || e), 300), id]); }
}

// Haftalık kendiliğinden tarama: sitesi olan ve 7 gündür taranmamış ajans markaları
export async function catalogTick() {
  // yalnız ajansın yönettiği markalar (DNA'sı ya da hazır kılavuzu olan)
  const due = await all(`SELECT b.* FROM brands b WHERE b.website IS NOT NULL AND b.website <> '' AND (b.guide IS NOT NULL OR EXISTS (SELECT 1 FROM brand_dna d WHERE d.brand_id=b.id))
    AND NOT EXISTS (SELECT 1 FROM product_scans s WHERE s.brand_id=b.id AND (s.status='calisiyor' OR s.status='bitti' AND s.started_at > now() - interval '7 days' OR s.status='hata' AND s.started_at > now() - interval '12 hours')) ORDER BY b.id LIMIT 3`);
  for (const b of due) if (siteOrigin(b.website)) await startScan({ brand: b, trigger: 'otomatik' }).catch(e => console.error('katalog', b.id, e.message));
}
export function startCatalog() {
  setTimeout(() => catalogTick().catch(e => console.error('katalog', e.message)), 120_000).unref?.();
  setInterval(() => catalogTick().catch(e => console.error('katalog', e.message)), 3 * 3600_000).unref?.();
}

const HELP = `<details class="card help-card"><summary><b>🧭 Ürün görselleri nereden alınır?</b> <span class="muted">Ajanların izlediği sıra</span></summary>
<ol class="help-steps">
<li><b>Mağaza verisi (en güvenilir).</b> WooCommerce sitelerde herkese açık <code>/wp-json/wc/store/v1/products</code>, Shopify'da <code>/products.json</code> okunur: ürün adı, kategori, fiyat, bağlantı ve ürünün <b>tüm orijinal fotoğrafları</b> buradan gelir.</li>
<li><b>Site haritası.</b> Mağaza verisi yoksa <code>robots.txt</code> → <code>sitemap.xml</code> → ürün sayfaları gezilir; her sayfadaki <code>JSON-LD Product</code> görselleri, yoksa <code>og:image</code> alınır.</li>
<li><b>Ana sayfa bağlantıları.</b> Site haritası da yoksa ana sayfadaki ürün bağlantıları izlenir.</li>
<li><b>Elle ekleme.</b> Sitede bulunmayan ürünler için fotoğrafları Medya'dan ya da Görsel stüdyosundaki zip yüklemesiyle ekleyin.</li>
</ol>
<p class="muted">Kurallar: yalnız herkese açık sayfalar okunur, <code>robots.txt</code> yasakları uygulanır, istek sayısı ve boyutu sınırlıdır. Ürün fotoğrafı değiştirilmez, yeniden çizilmez; görsellerde gerçek ürün kullanılır. Logo yapay zekâ ile üretilmez. Katalog haftada bir kendiliğinden yenilenir.</p>
<p class="muted">Plan yazan ajan ürünleri <code>[U12]</code> gibi etiketlerle anar; Görsel stüdyosu bu etiketli gönderilerde ürünün gerçek fotoğrafını referans alır ve ürünün değişmediğini kontrol eder.</p></details>`;

const fullBrand = (ctx) => ctx.brand ? one('SELECT * FROM brands WHERE id=$1 AND workspace_id=$2', [ctx.brand.id, ctx.ws.id]) : null;
export function register() {
  route('GET', '/urunler', async (ctx, res) => {
    needAgency(ctx); const b = await fullBrand(ctx); if (!b) return redirect(res, '/markalar'); const f = csrf(ctx);
    const sp = ctx.url.searchParams; const cat = clip(sp.get('k'), 120); const qq = clip(sp.get('q'), 80); const page = Math.max(1, int(sp.get('s')) || 1); const per = 60;
    const scan = await one('SELECT * FROM product_scans WHERE brand_id=$1 ORDER BY id DESC LIMIT 1', [b.id]);
    const cats = await all(`SELECT COALESCE(category,'Diğer') c, count(*)::int n FROM products WHERE brand_id=$1 AND active GROUP BY 1 ORDER BY n DESC, 1`, [b.id]);
    const where = `brand_id=$1 AND active${cat ? ' AND COALESCE(category,\'Diğer\')=$2' : ''}${qq ? ` AND (name ILIKE $${cat ? 3 : 2} OR sku ILIKE $${cat ? 3 : 2})` : ''}`;
    const args = [b.id, ...(cat ? [cat] : []), ...(qq ? [`%${qq.replace(/[%_\\]/g, '\\$&')}%`] : [])];
    const total = (await one(`SELECT count(*)::int n FROM products WHERE ${where}`, args)).n;
    const rows = await all(`SELECT id, name, url, category, price, sku, images, thumb IS NOT NULL has_thumb FROM products WHERE ${where} ORDER BY (thumb IS NULL), category NULLS LAST, name LIMIT ${per} OFFSET ${(page - 1) * per}`, args);
    const all_n = cats.reduce((s, c) => s + c.n, 0); const withImg = (await one('SELECT count(*)::int n FROM products WHERE brand_id=$1 AND active AND thumb IS NOT NULL', [b.id])).n;
    const live = scan?.status === 'calisiyor';
    const link = (o) => { const u = new URLSearchParams(); const v = { k: cat, q: qq, ...o }; for (const [k, x] of Object.entries(v)) if (x) u.set(k, x); return '/urunler' + (u.size ? '?' + u : ''); };
    const hero = `<section class="hero"><div class="hero-top"><div><p class="eyebrow">🛍️ Ürün kataloğu</p><h1>${esc(b.name)}</h1><p class="sub">${b.website ? `Kaynak: ${esc(siteOrigin(b.website) || b.website)}` : 'Aşağıya markanın web sitesini yazıp taramayı başlatın.'}${scan?.done_at ? ` · son tarama ${fmtDateTime(scan.done_at)}` : ''}</p></div></div>
<div class="hero-kpi"><div><i aria-hidden="true">📦</i><b>${all_n}</b><span>ürün</span></div><div><i aria-hidden="true">🗂️</i><b>${cats.length}</b><span>kategori</span></div><div><i aria-hidden="true">🖼️</i><b>${withImg}</b><span>fotoğraflı</span></div></div></section>`;
    const status = live ? `<div class="flash" data-reload="5">⏳ Site taranıyor… ${esc(scan.progress || 'başlıyor')}</div>`
      : scan?.status === 'hata' ? `<div class="err">Son tarama başarısız: ${esc(scan.error || '')}</div>`
      : scan ? `<p class="muted" style="margin:0">${esc((scan.notes || []).join(' '))} ${scan.added ? `${scan.added} yeni ürün eklendi.` : ''}</p>` : '<p class="muted" style="margin:0">Henüz taranmadı.</p>';
    const grid = rows.length ? `<div class="prod-grid">${rows.map(p => `<article class="prod">
<div class="prod-img">${p.has_thumb ? `<img src="/urun-gorsel/${p.id}" alt="${esc(p.name)}" loading="lazy">` : '<span aria-hidden="true">📦</span>'}</div>
<div class="prod-b"><b title="${esc(p.name)}">${esc(p.name)}</b><small class="muted">[U${p.id}] · ${esc(p.category || 'Diğer')}${p.price ? ' · ' + esc(p.price) : ''}</small>
<div class="row prod-act">${p.url ? `<a class="ghost btn sm" href="${esc(p.url)}" target="_blank" rel="noopener">Sitede aç</a>` : ''}${(p.images || []).length ? `<form method="post" action="/urunler/${p.id}/medya">${f}<button class="sm">Medyaya ekle</button></form>` : ''}</div></div></article>`).join('')}</div>`
      : `<div class="empty"><p>${all_n ? 'Bu filtrede ürün yok.' : 'Katalog boş. "Siteyi tara" ile başlatın.'}</p></div>`;
    const pages = Math.ceil(total / per);
    send(res, 200, layout(ctx, 'Ürün kataloğu', `${hero}
<section class="card">${status}
<form method="post" action="/urunler/tara" class="scan-form" data-busy="Tarama başlatılıyor…">${f}<label>Marka web sitesi<input name="website" type="text" inputmode="url" autocomplete="url" maxlength="200" required value="${esc(b.website || '')}" placeholder="ornek.com.tr"></label>
<button class="gold" ${live ? 'disabled' : ''}>🔎 Siteyi tara</button></form>
<p class="muted" style="font-size:12px;margin:6px 0 0">Adresi yazın ya da düzeltin (https:// gerekmez); kaydedilip tarama başlar. Ürünler, kategoriler ve orijinal ürün fotoğrafları bu siteden alınır; ajanlar plan ve görsel istemlerinde yalnız bu ürünleri kullanır.</p></section>
${HELP}
<section class="card"><form method="get" action="/urunler" class="cat-form"><input name="q" value="${esc(qq || '')}" placeholder="Ürün adı ya da stok kodu ara">
<select name="k" aria-label="Kategori"><option value="">Tüm kategoriler · ${all_n}</option>${cats.map(c => `<option value="${esc(c.c)}"${cat === c.c ? ' selected' : ''}>${esc(c.c)} · ${c.n}</option>`).join('')}</select><button class="ghost">Filtrele</button></form>
<div class="chips cat-chips"><a class="tagp${cat ? '' : ' on'}" href="${link({ k: '', s: '' })}">Tümü</a>${cats.slice(0, 10).map(c => `<a class="tagp${cat === c.c ? ' on' : ''}" href="${link({ k: c.c, s: '' })}">${esc(c.c)} · ${c.n}</a>`).join('')}</div>
${cat || qq ? `<p class="muted" style="font-size:12px;margin:8px 0 0">${total} ürün gösteriliyor${cat ? ` · ${esc(cat)}` : ''}${qq ? ` · "${esc(qq)}"` : ''} · <a href="/urunler">temizle</a></p>` : ''}
${grid}
${pages > 1 ? `<div class="row" style="justify-content:center;gap:8px;margin-top:12px">${page > 1 ? `<a class="ghost btn sm" href="${link({ s: page - 1 })}">← Önceki</a>` : ''}<span class="muted">${page} / ${pages}</span>${page < pages ? `<a class="ghost btn sm" href="${link({ s: page + 1 })}">Sonraki →</a>` : ''}</div>` : ''}</section>`, '/urunler'));
  });

  route('POST', '/urunler/tara', async (ctx, res) => {
    needAgency(ctx); const b = await fullBrand(ctx); if (!b) return redirect(res, '/markalar');
    const raw = String(ctx.body.website ?? b.website ?? '').trim(); const origin = siteOrigin(raw);
    if (!origin) throw new HttpError(400, 'Web sitesi adresi geçersiz. Örnek: bluestore.cb.com.tr');
    if (raw !== b.website) { await q('UPDATE brands SET website=$1 WHERE id=$2 AND workspace_id=$3', [clip(raw, 200), b.id, ctx.ws.id]); b.website = raw; }
    await startScan({ brand: b, userId: ctx.user.id }); await audit(ctx, 'urun.tara', { brand: b.id });
    redirect(res, '/urunler');
  });

  route('GET', '/urun-gorsel/:id', async (ctx, res, p) => {
    needAgency(ctx);
    const r = await one('SELECT thumb, thumb_mime FROM products WHERE id=$1 AND workspace_id=$2 AND thumb IS NOT NULL', [int(p.id), ctx.ws.id]); if (!r) throw new HttpError(404, 'Görsel bulunamadı.');
    res.writeHead(200, { 'content-type': r.thumb_mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' }); res.end(r.thumb);
  });

  // Ürünün orijinal fotoğrafını (ilk görsel) markanın medyasına ekler
  route('POST', '/urunler/:id/medya', async (ctx, res, p) => {
    needAgency(ctx);
    const pr = await one('SELECT id, brand_id, name, images FROM products WHERE id=$1 AND workspace_id=$2', [int(p.id), ctx.ws.id]); if (!pr) throw new HttpError(404, 'Ürün bulunamadı.');
    const img = (pr.images || [])[0] && await fetchImage(pr.images[0], IMAGE_MAX); if (!img) throw new HttpError(502, 'Ürün fotoğrafı indirilemedi; sitede açıp elle yükleyin.');
    const m = await saveImage(ctx, img.buf, `U${pr.id} ${pr.name}`, 'upload', pr.brand_id); await audit(ctx, 'urun.medya', { product: pr.id, media: m.id });
    redirect(res, '/medya');
  });
}
