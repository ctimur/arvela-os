// Arvela Social 0.8 — Ürün kataloğu taraması (saf; sahte HTTP ile) ve hazır marka kılavuzunun istemlere girişi. Ağ ve veritabanı gerektirmez.
import assert from 'node:assert';
import { siteOrigin, sameSite, privateIp, parseRobots, allowed, parseSitemap, parseProductPage, fromWoo, scanSite, catalogBrief, productTags } from '../app/social/scrape.mjs';
import { brandBrief, GUIDE_MAX } from '../app/social/ai-core.mjs';
import { dnaProfilePrompt, promptPackPrompt, normalizeDoc } from '../app/social/agents-core.mjs';

// SSRF koruması: yalnız herkese açık alan adları
assert.equal(siteOrigin('bluestore.cb.com.tr'), 'https://bluestore.cb.com.tr');
assert.equal(siteOrigin('https://Site.com/urunler?x=1'), 'https://site.com');
for (const bad of ['http://127.0.0.1', 'http://localhost:3000', 'ftp://site.com', 'https://user:pw@site.com', 'https://site.com:8080', 'http://[::1]', 'https://db.internal', '']) assert.equal(siteOrigin(bad), null, bad);
for (const ip of ['10.0.0.1', '127.0.0.1', '192.168.1.5', '172.20.0.2', '169.254.169.254', '0.0.0.0', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) assert.ok(privateIp(ip), ip);
for (const ip of ['187.126.20.232', '8.8.8.8', '2606:4700::1111']) assert.ok(!privateIp(ip), ip);
assert.ok(sameSite('https://cdn.site.com/a.jpg', 'https://www.site.com')); assert.ok(!sameSite('https://evil.com/site.com', 'https://site.com'));

// robots.txt ve site haritası
const rb = parseRobots('User-agent: Googlebot\nDisallow: /g\n\nUser-agent: *\nDisallow: /sepet\nDisallow: /*?add-to-cart=\nSitemap: https://site.com/wp-sitemap.xml');
assert.deepEqual(rb.disallow, ['/sepet', '/*?add-to-cart=']); assert.deepEqual(rb.sitemaps, ['https://site.com/wp-sitemap.xml']);
assert.ok(!allowed('https://site.com/sepet/', rb.disallow)); assert.ok(!allowed('https://site.com/x?add-to-cart=5', rb.disallow)); assert.ok(allowed('https://site.com/urun/kalem', rb.disallow));
assert.deepEqual(parseSitemap('<sitemapindex><sitemap><loc>https://site.com/s1.xml</loc></sitemap></sitemapindex>'), { index: true, locs: ['https://site.com/s1.xml'] });

// Sayfa içi JSON-LD ürün verisi (@graph içinde) ve og: yedeği
const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":"Product","name":"Baskılı Kupa &amp; Kalem","sku":"K-1","image":["/img/kupa.jpg",{"url":"https://site.com/img/kupa2.jpg"}],"offers":{"price":"120","priceCurrency":"TRY"},"category":"Promosyon","description":"<p>Seramik kupa</p>"}]}</script></head></html>`;
const pp = parseProductPage(html, 'https://site.com/urun/kupa');
assert.equal(pp.length, 1); assert.equal(pp[0].name, 'Baskılı Kupa & Kalem'); assert.deepEqual(pp[0].images, ['https://site.com/img/kupa.jpg', 'https://site.com/img/kupa2.jpg']); assert.equal(pp[0].price, '120 TRY'); assert.equal(pp[0].summary, 'Seramik kupa.');
const og = parseProductPage('<meta property="og:type" content="product"><meta property="og:title" content="Defter"><meta property="og:image" content="/d.jpg">', 'https://site.com/p/defter');
assert.equal(og[0].name, 'Defter'); assert.equal(og[0].images[0], 'https://site.com/d.jpg');
assert.deepEqual(parseProductPage('<p>bozuk</p><script type="application/ld+json">{bozuk</script>', 'https://site.com/hakkimizda'), []);

// WooCommerce Store API: fiyat kuruş biriminden, tüm görseller, kategori
const woo = (id, cat) => ({ id, name: `Ürün ${id}`, permalink: `https://site.com/urun/${id}`, sku: 'S' + id, short_description: '<p>Kısa</p>', prices: { price: '12990', currency_code: 'TRY', currency_minor_unit: 2 },
  categories: [{ name: cat }], images: [{ src: `https://site.com/u/${id}.jpg`, thumbnail: `https://site.com/u/${id}-300x300.jpg` }, { src: `https://site.com/u/${id}b.jpg` }] });
const w = fromWoo(woo(7, 'Matbaa')); assert.equal(w.key, 'woo:7'); assert.equal(w.price, '129,9 TRY'); assert.equal(w.images.length, 2); assert.equal(w.thumb, 'https://site.com/u/7-300x300.jpg');

// Tam tarama: WooCommerce (2 sayfa) + kategoriler; robots isteği dahil
const calls = [];
const fake = (routes) => ({ text: async (url) => { calls.push(url); const r = routes[url]; return r ? { status: 200, body: typeof r === 'string' ? r : JSON.stringify(r.body ?? r), type: typeof r === 'string' && r.trim().startsWith('<') ? 'text/html' : 'application/json', url, headers: r.headers || {} } : { status: 404, body: '', type: 'text/html', url, headers: {} }; } });
const O = 'https://site.com', API = '/wp-json/wc/store/v1/products';
const scan = await scanSite(O, fake({ [`${O}/robots.txt`]: 'User-agent: *\nDisallow: /sepet', [`${O}${API}?per_page=100&page=1`]: { body: [woo(1, 'Promosyon'), woo(2, 'Matbaa')], headers: { 'x-wp-totalpages': '2' } },
  [`${O}${API}?per_page=100&page=2`]: [woo(3, 'Promosyon')], [`${O}${API}/categories?per_page=100`]: [{ id: 5, name: 'Promosyon', parent: 0, count: 2 }, { id: 6, name: 'Matbaa', parent: 0, count: 1 }] }));
assert.equal(scan.source, 'woocommerce'); assert.equal(scan.products.length, 3); assert.equal(scan.categories.length, 2); assert.equal(scan.requests, 4);
assert.equal(scan.complete, true);
// Yarım kalan sayfa: eksik tarama işaretlenir (eski ürünler pasife alınmaz)
const half = await scanSite(O, fake({ [`${O}${API}?per_page=100&page=1`]: { body: [woo(1, 'Promosyon')], headers: { 'x-wp-totalpages': '3' } } }));
assert.equal(half.complete, false); assert.equal(half.products.length, 1);
// robots.txt her şeyi yasaklıyorsa mağaza API'si de çağrılmaz
calls.length = 0; const blocked = await scanSite(O, fake({ [`${O}/robots.txt`]: 'User-agent: *\nDisallow: /', [`${O}${API}?per_page=100&page=1`]: [woo(1, 'X')] }));
assert.equal(blocked.products.length, 0); assert.ok(!calls.some(u => u.includes('/wp-json/') || u.includes('products.json')), 'yasaklı API çağrılmadı');

// Mağaza verisi yoksa: site haritası → ürün sayfaları (robots yasağı uygulanır)
const sm = await scanSite(O, fake({ [`${O}/robots.txt`]: 'User-agent: *\nDisallow: /urun/gizli\nSitemap: https://site.com/s.xml',
  [`${O}/s.xml`]: '<sitemapindex><sitemap><loc>https://site.com/product-sitemap.xml</loc></sitemap><sitemap><loc>https://evil.com/x.xml</loc></sitemap></sitemapindex>',
  [`${O}/product-sitemap.xml`]: '<urlset><url><loc>https://site.com/urun/kupa</loc></url><url><loc>https://site.com/urun/gizli</loc></url></urlset>',
  [`${O}/urun/kupa`]: html, [`${O}/urun/gizli`]: html }));
assert.equal(sm.source, 'sayfa'); assert.equal(sm.products.length, 1); assert.ok(!calls.includes('https://evil.com/x.xml')); assert.ok(!calls.includes(`${O}/urun/gizli`));
await assert.rejects(scanSite(O, { text: async () => { throw new Error('ENOTFOUND'); } }), /ulaşılamadı \(ENOTFOUND\)/);
const none = await scanSite(O, fake({})); assert.equal(none.source, 'yok'); assert.ok(none.notes[0].includes('Medya'));

// Katalog özeti: kategorilere dengeli, [U<id>] etiketli; etiket ayıklama
const prods = [...Array(30)].map((_, i) => ({ id: i + 1, name: `P${i + 1}`, category: i < 25 ? 'Promosyon' : 'Matbaa', price: null }));
const cb = catalogBrief(prods, 6); assert.ok(cb.includes('[U26]'), 'az ürünlü kategori de seçkide'); assert.equal((cb.match(/\[U\d+\]/g) || []).length, 6);
assert.deepEqual(productTags('Kupa [U12] ve [U7], tekrar [U12]'), [12, 7]);

// Hazır marka kılavuzu: istemlere bağlayıcı kaynak olarak girer, uzunluğu sınırlı, kişisel veri maskelenir
const brand = { name: 'Blue', emoji: true, language: 'tr', pillars: [], guide: 'Renk #012169. İletişim: 0532 111 22 33\n' + 'x'.repeat(GUIDE_MAX + 500) };
const bb = brandBrief(brand); assert.ok(bb.includes('BAĞLAYICI')); assert.ok(bb.includes('#012169')); assert.ok(!bb.includes('0532 111 22 33')); assert.ok(bb.length < GUIDE_MAX + 1500);
const dp = dnaProfilePrompt(brand, []); assert.ok(dp.includes('Görüşme yapılmadı')); assert.ok(dp.includes('hex'));
assert.ok(!brandBrief({ name: 'X', pillars: [] }).includes('KILAVUZ'));
const pk = promptPackPrompt({ brand, posts: [{ id: 3, title: 'Kupa [U12]', visual_brief: '' }], engine: 'chatgpt', products: [{ id: 12, name: 'Kupa', category: 'Promosyon', images: ['https://site.com/u/12.jpg'], url: 'https://site.com/urun/12' }] });
assert.ok(pk.includes('https://site.com/u/12.jpg') && pk.includes('DEĞİŞTİRME'));
const nd = normalizeDoc('istem', { ogeler: [{ post_id: 3, istem: 'a', referans: 'https://site.com/u/12.jpg' }, { post_id: 4, istem: 'b', referans: 'javascript:alert(1)' }] });
assert.equal(nd.ogeler[0].referans, 'https://site.com/u/12.jpg'); assert.equal(nd.ogeler[1].referans, '');
console.log('social_scrape: tüm testler geçti');
