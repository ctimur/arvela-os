import assert from 'node:assert';
import fs from 'node:fs';
import { THEMES, themeCss, DEFAULT_THEME } from '../app/themes.js';
import { navGroups } from '../app/ext-look.js';
import { ufukNav, fotoSec, DURAK, durakNo, egri, alanGrafik, ufukBand, registerUfuk } from '../app/ext-ufuk.js';
import { basliktanSonra } from '../app/ext-guide.js';

// tema kaydı: koyu, varsayılan değil, CSS dengeli, animasyon azaltılabilir
assert.ok(THEMES.ufuk && THEMES.ufuk.dark === 'hep', 'Ufuk kayıtlı, hep koyu'); assert.equal(DEFAULT_THEME, 'atlas', 'Atlas varsayılan kalır');
{ const c = themeCss('ufuk', {}), az = themeCss('ufuk', { hareket: 'azalt' });
  for (const x of [c, az]) { assert.equal((x.match(/\{/g) || []).length, (x.match(/\}/g) || []).length, 'parantez dengesi'); assert.ok(!x.includes('<'), 'etiket yok'); }
  assert.ok(c.includes('prefers-reduced-motion:reduce') && az.length > c.length, 'hareket azaltma');
  assert.ok(c.includes(':focus-visible{outline:3px solid #E2BE7A'), 'odak görünür'); }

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
  assert.ok(yol.length === 19 && yol.every(p => /^\/ufuk\/[a-z-]+\.(webp|svg)$/.test(p)));
  for (const role of ['client', 'freelancer']) assert.equal(await ufukBand({ user: { role, agency_id: 1 }, url: { pathname: '/faturalar' } }), '');
  assert.equal(await ufukBand({ user: { role: 'staff', agency_id: 1 }, url: { pathname: '/faturalar' } }), '', 'çalışana para bandı yok'); assert.equal(sorgu, 0); }
console.log('ufuk: tamam');
