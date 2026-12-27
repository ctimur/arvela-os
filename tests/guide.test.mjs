import { applyGuide, findPage, sectionKey, PAGES, SECTIONS } from '../app/ext-guide.js';
import { YAP, yapilacaklar, neyAnahtar, neyKapali } from '../app/ext-rehber.js';
import { BOYUT_CSS, boyutOf } from '../app/boyut.js';
import fs from 'node:fs';
import assert from 'node:assert';

const ORNEK = ['/takvim', '/ozetler', '/ozetler/3', '/portal/ozet/3', '/toplanti', '/toplanti/3', '/panel', '/portal/faturalar', '/portal/teklifler', '/hizmet/1/kitap', '/projeler/1/kitap', '/gorevler/tekrar', '/gorevler/sablonlar'], MUAF = [];

// her sayfa rehberi iki dilde, "ne işe yarar" ve "sonra ne olur" ile
for (const g of PAGES) { for (const k of ['ne', 'sonra']) { assert.equal(g[k].length, 2); assert.ok(g[k][0].length > 10 && g[k][1].length > 10, String(g.m)); } }
for (const [k, v] of Object.entries(SECTIONS)) assert.ok(v.length === 2 && v[0] && v[1], k);
// ana sayfalar kapsanıyor
for (const p of ['/panel', '/satis', '/satis/3', '/musteriler', '/musteriler/2', '/projeler', '/projeler/5', '/gorev/9', '/gorevler', '/gorevler/tekrar', '/gorevler/tekrar/3', '/gorevler/sablonlar', '/gorevler/sablonlar/2', '/onaylar', '/onaylar/4', '/siteler', '/paketler', '/paketler/1', '/odemeler', '/katalog', '/katalog/7', '/teklifler', '/teklifler/2', '/faturalar', '/faturalar/2', '/otomasyonlar', '/ekip', '/kayitlar', '/veri-saklama', '/ayarlar', '/ayarlar/tema', '/portal', '/portal/teklifler/3', '/portal/faturalar'])
  assert.ok(findPage(p), 'rehber yok: ' + p);
assert.equal(findPage('/healthz'), null);

assert.equal(sectionKey('Onayınızı bekleyenler (2'), 'Onayınızı bekleyenler');
assert.equal(sectionKey('Hizmet kitabı · \u0001WEB 04\u0002'), 'Hizmet kitabı');

const body = '<nav class="crumb">x</nav><div class="page-head"><div><h1>P</h1><div class="chips">c</div></div><a>+</a></div><section class="card"><h2>Yeni görev</h2></section><details><summary>Müşteriye onaya gönder</summary></details><h2>Bilinmeyen</h2>';
const out = applyGuide(body, { path: '/projeler/5' });
// bölüm başlığın hemen altında, sayfa içeriğinden önce; kendi alt öğeleri dengeli
const box = out.indexOf('<details class="ney"');
assert.ok(out.indexOf('<div class="page-head">') < box && box < out.indexOf('<section class="card">'));
assert.ok(out.includes('Bu sayfada ne yapabilirsin?') && out.includes('Sonra ne olur?') && /data-ney="projeler-n" open/.test(out));
assert.ok(!/<details class="ney"[^>]* open/.test(applyGuide(body, { path: '/projeler/5', kapali: true })), 'kapalı tercih sunucuda uygulanır');
assert.equal((out.match(/class="g-hint"/g) || []).length, 2, 'bilinen iki bölüm açıklandı');
const en = applyGuide(body, { path: '/projeler/5', lang: 'en' });
assert.ok(en.includes('What happens next') && en.includes('What can you do on this page?') && !en.includes('Sonra ne olur') && !en.includes('Sıradaki'));
// Ufuk ana ekranında bölüm görselin altına, ızgaranın üstüne girer
{ const x = applyGuide('<div class="u-hero"><h1>x</h1></div><ol></ol><div class="u-grid">y</div>', { path: '/panel' }); assert.ok(x.indexOf('</ol>') < x.indexOf('class="ney"') && x.indexOf('class="ney"') < x.indexOf('u-grid')); }
// her rehber sayfasında yapılacaklar var; her satır iki dilde ve emojili
for (const [re, l] of YAP) { assert.ok(l.length, String(re)); for (const x of l) assert.ok(x.e && x.b.length === 2 && x.a.length === 2 && x.b.every(Boolean) && x.a.every(Boolean), String(re)); }
for (const g of PAGES) assert.ok(YAP.some(([re]) => String(re) === String(g.m)) || YAP.some(([re]) => ORNEK.some(p => g.m.test(p) && re.test(p))), 'yapılacak yok: ' + g.m);
// sunucudaki her sayfa rotasının bölümü var (dosya, indirme ve giriş uçları hariç)
{ const src = fs.readdirSync(new URL('../app', import.meta.url)).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(new URL('../app/' + f, import.meta.url), 'utf8')).join('\n');
  const eksik = [...src.matchAll(/route\('GET', '([^']+)'[^\n]*(?:\n(?!\s*route\()[^\n]*){0,60}?layout\(/g)].map(m => m[1].replace(/:\w+/g, '1')).filter(p => !findPage(p));
  assert.deepEqual([...new Set(eksik)].filter(p => !MUAF.includes(p)), [], 'rehberi olmayan sayfa'); }
// rol süzgeci
assert.ok(yapilacaklar('/gorevler', 'freelancer').length < yapilacaklar('/gorevler', 'staff').length); assert.ok(yapilacaklar('/paketler', 'freelancer').some(x => x.b[0].startsWith('Size gelen')) && !yapilacaklar('/paketler', 'admin').some(x => x.b[0].startsWith('Size gelen')));
// kapalı tutma çerezi
assert.equal(neyAnahtar('/musteriler/12/siteler'), 'musteriler-n-siteler'); assert.ok(neyKapali('*', '/panel') && neyKapali('panel.gorevler', '/gorevler') && !neyKapali('panel', '/gorevler') && !neyKapali(undefined, '/panel'));
// boyut: seçim yoksa Ufuk kompakt, diğer temalar normal; geçersiz değer yok sayılır
assert.equal(boyutOf({}, 'ufuk'), 'kompakt'); assert.equal(boyutOf({}, 'atlas'), 'normal'); assert.equal(boyutOf({ boyut: 'genis' }, 'ufuk'), 'genis'); assert.equal(boyutOf({ boyut: 'x' }, 'atlas'), 'normal');
assert.equal((BOYUT_CSS.match(/\{/g) || []).length, (BOYUT_CSS.match(/\}/g) || []).length);
assert.equal(applyGuide(body, { path: '/yok' }), body);
assert.ok(!applyGuide('<h1>x</h1>', { path: '/rehber"><script>' }).includes('<script>'));
console.log('guide: ok');
