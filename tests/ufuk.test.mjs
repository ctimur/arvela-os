import assert from 'node:assert';
import fs from 'node:fs';
import { THEMES, themeCss, resolveTheme, DEFAULT_THEME } from '../app/themes.js';
import { navGroups } from '../app/ext-look.js';
import { ufukNav, fotoSec, DURAK, durakNo, egri, alanGrafik, ufukBand, registerUfuk, gok, ufukGiris, ufukRenk } from '../app/ext-ufuk.js';
import { basliktanSonra } from '../app/ext-guide.js';

// tema kaydı: koyu, varsayılan değil, CSS dengeli, animasyon azaltılabilir
assert.ok(THEMES.ufuk && THEMES.ufuk.dark === true, 'Ufuk kayıtlı, koyu ve açık'); assert.equal(DEFAULT_THEME, 'atlas', 'Atlas varsayılan kalır');
{ const c = themeCss('ufuk', {}), az = themeCss('ufuk', { hareket: 'azalt' });
  for (const x of [c, az]) { assert.equal((x.match(/\{/g) || []).length, (x.match(/\}/g) || []).length, 'parantez dengesi'); assert.ok(!x.includes('<'), 'etiket yok'); }
  assert.ok(c.includes('prefers-reduced-motion:reduce') && az.length > c.length, 'hareket azaltma');
  assert.ok(c.includes(':focus-visible{outline:3px solid var(--vur)'), 'odak görünür');
  // iki mod aynı değişkenleri tanımlar; kurallarda kalan sabit renkler yalnız şampanya zemine aittir
  const degis = (re) => new Set([...c.match(re)[1].matchAll(/(--[a-z0-9-]+):/g)].map(m => m[1])); const ac = degis(/html:root\{([^}]*)\}/), ko = degis(/html\[data-mode=koyu\]:root\{([^}]*)\}/);
  for (const k of ac) if (!['--r-card', '--insp-w'].includes(k)) assert.ok(ko.has(k), 'koyuda eksik: ' + k);
  const govde = c.slice(c.indexOf('@view-transition')); for (const m of govde.matchAll(/var\((--[a-z0-9-]+)/g)) assert.ok(ac.has(m[1]) || ko.has(m[1]) || /^--(s|sm|d|p|c|w|x|y|n|ok-t|bad-t)$/.test(m[1]), 'tanımsız değişken: ' + m[1]);
  assert.ok(!/#0B0D12|rgba\(11,13,18/.test(govde) && c.includes('html[data-mode=sistem]:root'), 'koyu zemin kurala yazılmaz');
  assert.equal(resolveTheme('ufuk', {}).opts.gorunum, 'koyu', 'açılış koyu kalır'); }
// görünüm: kişinin seçimi, yoksa temanın açılışı; fotoğraf ve logo moda göre
{ const a = gok('ufuk', '', '', 'acik'), k = gok('ufuk'), y = gok('galata', '', '', 'sistem');
  assert.ok(a.includes('marti.webp') && a.includes('marti-dik.webp') && !a.includes('/ufuk/ufuk'), 'açıkta gündüz'); assert.ok(k.includes('ufuk.webp') && !k.includes('marti'), 'koyuda gece');
  assert.ok(y.includes('prefers-color-scheme:light') && y.includes('galata-gunduz.webp') && y.includes('src="/ufuk/galata.webp"'), 'sistemde cihaz seçer');
  assert.ok(gok('ufuk', '', '/dosya/1', 'acik').includes('src="/dosya/1"'), 'müşterinin kapağı iki modda da kendisi');
  assert.ok(ufukGiris('', '', 'acik').includes('logo-acik.svg') && ufukGiris('', '').includes('/ufuk/logo.svg'), 'resmî logo zemine göre');
  assert.ok(ufukRenk('acik').includes('#F7F4EE') && ufukRenk('koyu').includes('#0B0D12') && ufukRenk('sistem').includes('media=')); }

// menü: 6 başlık; hiçbir rol navGroups'ta olmayan sayfayı görmez, gördüğü hiçbir ana sayfa kaybolmaz
const yollar = (n) => n.flatMap(b => b.alt.map(([href]) => href));
{ const u = { role: 'admin' }; const n = ufukNav(u); assert.deepEqual(n.map(b => b.ad), ['Bugün', 'Müşteriler', 'Satış', 'İşler', 'Para', 'Atölye']);
  const izin = navGroups(u).flatMap(g => g.items.map(([href]) => href)); assert.deepEqual([...yollar(n)].sort(), [...izin].sort(), 'yönetici menüsünde eksik ya da fazla sayfa yok');
  const s = navGroups({ role: 'staff' }).flatMap(g => g.items.map(([href]) => href)); assert.deepEqual(yollar(ufukNav({ role: 'staff' })).sort(), [...s].sort(), 'çalışan menüsü yetkiyle aynı');
  assert.ok(!yollar(ufukNav({ role: 'staff' })).includes('/faturalar'), 'çalışan faturaları görmez');
  assert.deepEqual(yollar(ufukNav({ role: 'freelancer' })), ['/paketler', '/gorevler']); assert.ok(yollar(ufukNav({ role: 'client' })).every(x => x.startsWith('/portal')), 'müşteri yalnız portalı görür'); assert.deepEqual(ufukNav(null), []); }

// bant başlığın ve açıklamasının arkasına girer; rehber bölümü bandın üstünde kalır
assert.equal(basliktanSonra('<h1>A</h1><p class="muted">b</p><i>c</i>', '#'), '<h1>A</h1><p class="muted">b</p>#<i>c</i>');
assert.equal(basliktanSonra('\n<div class="page-head"><div><h1>A</h1></div></div><i>c</i>', '#'), '\n<div class="page-head"><div><h1>A</h1></div></div>#<i>c</i>');
assert.equal(basliktanSonra('<h1>A</h1><details class="ney"><p>x</p></details><i>c</i>', '#'), '<h1>A</h1><details class="ney"><p>x</p></details>#<i>c</i>');
assert.equal(basliktanSonra('<p>x</p>', '#'), '#<p>x</p>'); assert.equal(basliktanSonra('<p>x</p>', ''), '<p>x</p>');

// iş durağı
assert.equal(DURAK.length, 5);
assert.equal(durakNo({ status: 'planlandi', done: 0, total: 8 }), 0); assert.equal(durakNo({ status: 'surecte', done: 1, total: 8 }), 1); assert.equal(durakNo({ status: 'surecte', done: 4, total: 8 }), 2);
assert.equal(durakNo({ status: 'surecte', done: 4, total: 8, bekleyen: new Date() }), 3, 'bekleyen karar Onay durağıdır'); assert.equal(durakNo({ status: 'surecte', done: 7, total: 8 }), 4); assert.equal(durakNo({ status: 'planlandi', done: 0, total: 0 }), 0);

// fotoğraf: sektör eşleşmesi, büyük İ, dosya var
assert.equal(fotoSec('KAFE'), 'firin'); assert.equal(fotoSec('DİŞ KLİNİĞİ'), 'klinik'); assert.equal(fotoSec('Emlak'), 'villa'); assert.equal(fotoSec(null, 3), fotoSec('', 3));
for (const f of [...Array(5).keys()].map(i => fotoSec('', i)).concat(['firin', 'corek', 'klinik', 'avlu', 'villa', 'fotograf'])) assert.ok(fs.existsSync(new URL(`../app/ufuk/${f}.webp`, import.meta.url)), f + ' var');

// grafik: sıfır ve tek değerde NaN yok
assert.ok(!alanGrafik([{ ay: 'Oca', v: 0 }, { ay: 'Şub', v: 0 }], 'x').includes('NaN')); assert.equal(egri([[0, 0], [10, 10]]), 'M0,0 C5 0 5 10 10 10');

// dosya rotaları yalnız /ufuk altında; bant müşteriye ve freelancer'a sorgu atmaz
{ const yol = []; let sorgu = 0; registerUfuk({ route: (m, p) => yol.push(p), all: async () => { sorgu++; return []; }, h: String, fmtMoney: String });
  assert.ok(yol.length === 27 && yol.every(p => /^\/ufuk\/[a-z-]+\.(webp|svg)$/.test(p)));
  for (const role of ['client', 'freelancer']) assert.equal(await ufukBand({ user: { role, agency_id: 1 }, url: { pathname: '/faturalar' } }), '');
  assert.equal(await ufukBand({ user: { role: 'staff', agency_id: 1 }, url: { pathname: '/faturalar' } }), '', 'çalışana para bandı yok'); assert.equal(sorgu, 0); }
console.log('ufuk: tamam');
