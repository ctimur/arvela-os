// Arvela Social — site tarama (saf; fetch enjekte edilir): markanın sitesinden ürünleri, kategorileri ve GERÇEK ürün fotoğraflarını çıkarır.
// Kaynak sırası (ilk sonuç veren kazanır, sonuçlar birleşir):
//  1) WooCommerce Store API  /wp-json/wc/store/v1/products  → ad, bağlantı, kategori, fiyat, tüm ürün görselleri (en güvenilir)
//  2) Shopify               /products.json                 → ad, tür, görseller, fiyat
//  3) Site haritası + sayfa verisi: robots.txt → sitemap(ler) → ürün sayfaları → JSON-LD "Product" (image, offers) ya da og:image
// Kurallar: yalnız herkese açık sayfalar, robots.txt'deki Disallow'a uyulur, istek sayısı ve boyutu sınırlı, kibar hız.
import { clip } from './lib.mjs';

export const UA = 'ArvelaSocialBot/1.0 (+https://social.arveladigital.com; urun-katalogu)';
export const LIMITS = { products: 1500, pages: 250, sitemaps: 30, bytes: 4 * 1024 * 1024, timeoutMs: 20_000 };

const PRIVATE = /^(localhost|.*\.local|.*\.internal|.*\.lan|metadata\.google\.internal)$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
// Kullanıcının girdiği siteyi kökene çevirir; IP, yerel ad ve http dışı adresleri reddeder (SSRF)
export function siteOrigin(input) {
  let s = String(input || '').trim(); if (!s) return null; if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port && !['80', '443'].includes(u.port)) return null;
  const h = u.hostname.toLowerCase(); if (!h.includes('.') || PRIVATE.test(h) || IPV4.test(h) || h.includes(':') || h.startsWith('[')) return null;
  return `${u.protocol}//${h}`;
}
// Özel/yerel IP mi (DNS çözümlemesinden sonra; SSRF koruması)
export function privateIp(ip) {
  const s = String(ip || '').toLowerCase();
  if (s.includes(':')) return s === '::1' || s === '::' || /^f[cd]/.test(s) || /^fe[89ab]/.test(s) || s.startsWith('::ffff:') && privateIp(s.slice(7));
  const o = s.split('.').map(Number); if (o.length !== 4 || o.some(n => !(n >= 0 && n <= 255))) return true;
  const [a, b] = o; return a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 100 && b >= 64 && b <= 127 || a === 198 && (b === 18 || b === 19);
}
// Aynı site mi (alt alan adları dahil; ör. cdn.site.com görselleri)
export function sameSite(url, origin) {
  try { const h = new URL(url).hostname.toLowerCase(), o = new URL(origin).hostname.toLowerCase().replace(/^www\./, ''); return h === o || h.endsWith('.' + o) || h === 'www.' + o; } catch { return false; }
}

const decode = (s) => String(s || '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&(amp|quot|apos|#039|lt|gt|nbsp);/g, (m, k) => ({ amp: '&', quot: '"', apos: "'", '#039': "'", lt: '<', gt: '>', nbsp: ' ' })[k]);
export const plain = (html, n = 400) => clip(decode(String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|li|h\d)>/gi, '. ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/(\.\s*){2,}/g, '. ').trim(), n);
const absUrl = (u, base) => { try { return new URL(decode(u), base).href; } catch { return null; } };
const uniq = (a) => [...new Set(a.filter(Boolean))];

// robots.txt: User-agent: * bloğundaki Disallow kuralları ve sitemap adresleri
export function parseRobots(txt) {
  const dis = [], maps = []; let on = false;
  for (const raw of String(txt || '').split(/\r?\n/)) {
    const l = raw.replace(/#.*/, '').trim(); const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(l); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') on = v === '*' || /arvela/i.test(v); else if (k === 'disallow' && on && v) dis.push(v); else if (k === 'sitemap' && v) maps.push(v);
  }
  return { disallow: dis, sitemaps: maps };
}
export function allowed(url, disallow = []) {
  let p; try { const u = new URL(url); p = u.pathname + u.search; } catch { return false; }
  return !disallow.some(r => { const re = new RegExp('^' + r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')); return re.test(p); });
}
export function parseSitemap(xml) {
  const locs = [...String(xml || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => decode(m[1]));
  return { index: /<sitemapindex/i.test(xml), locs };
}
const PRODUCT_PATH = /\/(product|products|urun|urunler|p|shop|magaza|item)\/[^/?#]+/i;
export const looksProduct = (u) => PRODUCT_PATH.test(new URL(u).pathname);

// Sayfa içi ürün verisi: JSON-LD Product (iç içe @graph dahil) ya da og: etiketleri
export function parseProductPage(html, url) {
  const out = []; const blocks = [...String(html || '').matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const walk = (n) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk);
    const t = [].concat(n['@type'] || []).map(String); if (t.includes('Product')) out.push(n); if (n['@graph']) walk(n['@graph']); };
  for (const b of blocks) { try { walk(JSON.parse(b.trim())); } catch { /* bozuk JSON-LD atlanır */ } }
  const meta = (p) => { const m = new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${p}["']`, 'i').exec(html); return m ? decode(m[1] ?? m[2]) : null; };
  if (out.length) return out.map(p => {
    const imgs = [].concat(p.image || []).map(i => typeof i === 'string' ? i : i?.url || i?.contentUrl).map(i => absUrl(i, url));
    const offer = [].concat(p.offers || [])[0] || {};
    return { key: String(p.sku || p.productID || p['@id'] || url), name: decode(p.name), url: absUrl(p.url || url, url) || url, category: decode([].concat(p.category || [])[0] || '') || null,
      price: offer.price ? `${offer.price}${offer.priceCurrency ? ' ' + offer.priceCurrency : ''}` : null, summary: plain(p.description, 400), images: uniq(imgs).slice(0, 8), source: 'sayfa' };
  }).filter(p => p.name);
  const type = meta('og:type'); const img = meta('og:image');
  if (img && (/product/i.test(type || '') || looksProduct(url))) return [{ key: url, name: meta('og:title') || decode((/<title>([^<]*)/i.exec(html) || [])[1] || ''), url, category: null,
    price: meta('product:price:amount') ? `${meta('product:price:amount')} ${meta('product:price:currency') || ''}`.trim() : null, summary: plain(meta('og:description') || meta('description'), 400), images: [absUrl(img, url)].filter(Boolean), source: 'sayfa' }];
  return [];
}

// WooCommerce Store API ürünü → ortak biçim
export function fromWoo(p) {
  const minor = Number(p.prices?.currency_minor_unit ?? 2); const pr = p.prices?.price;
  const price = pr ? `${(Number(pr) / 10 ** minor).toLocaleString('tr-TR', { maximumFractionDigits: minor })} ${p.prices.currency_code || ''}`.trim() : null;
  const cats = (p.categories || []).map(c => decode(c.name));
  return { key: 'woo:' + p.id, name: decode(p.name), url: p.permalink, category: cats[0] || null, categories: cats, price, summary: plain(p.short_description || p.description, 400),
    images: uniq((p.images || []).map(i => i.src)).slice(0, 8), thumb: p.images?.[0]?.thumbnail || null, sku: p.sku || null, source: 'woocommerce' };
}
export function fromShopify(p, origin) {
  return { key: 'shopify:' + p.id, name: decode(p.title), url: `${origin}/products/${p.handle}`, category: p.product_type || null, categories: [p.product_type].filter(Boolean),
    price: p.variants?.[0]?.price ? `${p.variants[0].price}` : null, summary: plain(p.body_html, 400), images: uniq((p.images || []).map(i => i.src)).slice(0, 8), source: 'shopify' };
}

// Ana tarama. http: { text(url) → {status, body, type, url} }  (sunucu tarafı güvenli istemci; testte sahte)
export async function scanSite(origin, http, { log = () => {}, limits = LIMITS } = {}) {
  const products = new Map(); const categories = new Map(); const notes = []; let requests = 0, reached = 0, lastErr = '';
  const get = async (url) => { requests++; try { const r = await http.text(url); reached++; return r; } catch (e) { lastErr = e.message; return { status: 0, body: '', error: e.message }; } };
  const json = async (url) => { const r = await get(url); if (r.status !== 200) return { r, j: null }; try { return { r, j: JSON.parse(r.body) }; } catch { return { r, j: null }; } };
  const add = (p) => { if (!p?.name || !p.url || products.size >= limits.products) return; const k = p.key || p.url; const cur = products.get(k);
    products.set(k, cur ? { ...cur, images: uniq([...cur.images, ...p.images]).slice(0, 8) } : p); for (const c of p.categories || [p.category]) if (c) categories.set(c, (categories.get(c) || 0) + 1); };

  const robots = parseRobots((await get(`${origin}/robots.txt`)).body); const ok = (u) => allowed(u, robots.disallow);
  if (!reached) { await get(origin + '/'); if (!reached) throw new Error(`Siteye ulaşılamadı (${lastErr || 'bağlantı hatası'}). Adresi kontrol edip tekrar deneyin.`); }
  let complete = true; // tüm sayfalar okundu mu (eksiksiz değilse eski ürünler pasife alınmaz)
  // 1) WooCommerce
  for (const base of ['/wp-json/wc/store/v1/products', '/wp-json/wc/store/products']) {
    if (!ok(`${origin}${base}`)) { notes.push('robots.txt mağaza API\'sine izin vermiyor.'); break; }
    const first = await json(`${origin}${base}?per_page=100&page=1`); if (!Array.isArray(first.j)) continue;
    const totalPages = Number(first.r.headers?.['x-wp-totalpages']) || 50; const pages = Math.min(totalPages, Math.ceil(limits.products / 100)); if (pages < totalPages) complete = false;
    first.j.forEach(p => add(fromWoo(p))); log(`WooCommerce: sayfa 1/${pages}`);
    for (let n = 2; n <= pages; n++) { if (products.size >= limits.products) { complete = false; break; }
      const { j } = await json(`${origin}${base}?per_page=100&page=${n}`); if (!Array.isArray(j)) { complete = false; notes.push(`Sayfa ${n} okunamadı; eksik tarama.`); break; } if (!j.length) break; j.forEach(p => add(fromWoo(p))); log(`WooCommerce: sayfa ${n}/${pages}`); }
    const cats = await json(`${origin}${base}/categories?per_page=100`);
    const tree = Array.isArray(cats.j) ? cats.j.map(c => ({ id: c.id, name: decode(c.name), parent: c.parent, count: c.count, url: c.permalink || c.link || null, image: c.image?.src || null })) : [];
    notes.push(`WooCommerce mağaza verisi okundu (${products.size} ürün).`);
    return { source: 'woocommerce', complete, products: [...products.values()], categories: tree.length ? tree : [...categories].map(([name, count]) => ({ name, count })), notes, requests };
  }
  // 2) Shopify
  if (ok(`${origin}/products.json`)) { const { j } = await json(`${origin}/products.json?limit=250&page=1`);
    if (Array.isArray(j?.products)) { j.products.forEach(p => add(fromShopify(p, origin)));
      for (let n = 2; ; n++) { if (n > 8 || products.size >= limits.products) { complete = false; break; }
        const { j: k } = await json(`${origin}/products.json?limit=250&page=${n}`); if (!Array.isArray(k?.products)) { complete = false; break; } if (!k.products.length) break; k.products.forEach(p => add(fromShopify(p, origin))); }
      notes.push(`Shopify ürün verisi okundu (${products.size} ürün).`);
      return { source: 'shopify', complete, products: [...products.values()], categories: [...categories].map(([name, count]) => ({ name, count })), notes, requests }; } }
  // 3) Site haritası + sayfa verisi
  const queue = uniq([...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/wp-sitemap.xml`, `${origin}/product-sitemap.xml`]).filter(u => sameSite(u, origin));
  const seen = new Set(); const pagesToRead = []; let maps = 0;
  while (queue.length && maps < limits.sitemaps) { const sm = queue.shift(); if (seen.has(sm)) continue; seen.add(sm); maps++;
    const r = await get(sm); if (r.status !== 200 || !/<(urlset|sitemapindex)/i.test(r.body)) continue; const { index, locs } = parseSitemap(r.body);
    for (const l of locs) if (sameSite(l, origin)) (index || /\.xml(\.gz)?$/i.test(l) ? (/product|urun/i.test(l) ? queue.unshift(l) : queue.push(l)) : pagesToRead.push(l)); }
  const cand = uniq(pagesToRead).filter(ok); const prio = [...cand.filter(looksProduct), ...cand.filter(u => !looksProduct(u))].slice(0, limits.pages);
  if (!cand.length) { const r = await get(origin + '/'); const links = [...String(r.body).matchAll(/href=["']([^"'#]+)["']/gi)].map(m => absUrl(m[1], origin)).filter(u => u && sameSite(u, origin) && ok(u)); prio.push(...uniq(links).filter(looksProduct).slice(0, limits.pages)); }
  log(`Site haritası: ${cand.length} sayfa bulundu, ${prio.length} sayfa okunacak`);
  for (let i = 0; i < prio.length && products.size < limits.products; i += 4) {
    const batch = await Promise.all(prio.slice(i, i + 4).map(async (u) => { const r = await get(u); return r.status === 200 && /html/i.test(r.type || 'text/html') ? parseProductPage(r.body, r.url || u) : []; }));
    batch.flat().forEach(add); if (i % 40 === 0) log(`Sayfalar: ${Math.min(i + 4, prio.length)}/${prio.length} · ${products.size} ürün`);
  }
  notes.push(products.size ? `Site haritası ve sayfa verisinden ${products.size} ürün çıkarıldı.` : 'Sitede okunabilir ürün verisi bulunamadı; ürün fotoğraflarını Medya sayfasından yükleyin ya da zip ile ekleyin.');
  return { source: products.size ? 'sayfa' : 'yok', complete: false, products: [...products.values()], categories: [...categories].map(([name, count]) => ({ name, count })), notes, requests };
}

// Plan ve istemler için katalog özeti: kategorilere dengeli dağıtılmış en çok n ürün
export function catalogBrief(products = [], n = 40) {
  if (!products.length) return '';
  const by = new Map(); for (const p of products) { const k = p.category || 'Diğer'; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  const pick = []; const lists = [...by.values()]; for (let i = 0; pick.length < n && lists.some(l => l[i]); i++) for (const l of lists) if (l[i] && pick.length < n) pick.push(l[i]);
  return `Gerçek ürün kataloğu (${products.length} ürün, ${by.size} kategori; görsellerde YALNIZ bunları kullan, ürün uydurma). Bir gönderide ürün kullanırsan görsel fikrinde [U<id>] etiketiyle belirt:\n`
    + pick.map(p => `- [U${p.id}] ${clip(p.name, 80)} · ${clip(p.category || 'Diğer', 40)}${p.price ? ' · ' + p.price : ''}`).join('\n')
    + `\nKategoriler: ${[...by].map(([k, l]) => `${k} (${l.length})`).slice(0, 30).join(', ')}`;
}
export const productTags = (text) => uniq([...String(text || '').matchAll(/\[U(\d+)\]/g)].map(m => Number(m[1])));
