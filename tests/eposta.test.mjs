// E-posta şablonları (0.52): kaçış, n8n'in 20.000 karakter sınırı, yedek görünüm, bağlantıların karar yazmaması.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../app/eposta.js';
import { secimOku, decisionForm } from '../app/ext-decisions.js';

const uzun = (n) => 'İşletmenizin "yeni" <b>ana sayfası</b> & kampanya metni ğüşıöç '.repeat(20).slice(0, n);
const url = 'https://os.arveladigital.com/karar/' + 'a'.repeat(43), gun = 14, kisi = uzun(80), im = (i) => `https://social.arveladigital.com/m/${i}/1800000000/${'x'.repeat(32)}`;
const ap = (kind, options = null, id = 12) => ({ id, kind, title: uzun(200), body: uzun(1200), options });
const post = (i) => ({ yazi: uzun(900), zaman: '31 Ara 20:00', gun: '31 Ara', url: `https://social.arveladigital.com/gonderi/${i}`, resim: im(i) });
const uzunlar = {
  ufuk: E.ufuk({ baslik: uzun(80), metin: [uzun(900), uzun(900)], dugme: [uzun(20), url], ekler: [['a', url]], liste: Array.from({ length: 12 }, () => ({ ad: uzun(200), alt: uzun(200), url })) }),
  kod: E.kod('123456', 10),
  galeri: E.galeri({ baslik: uzun(80), metin: [uzun(400), uzun(1000)], dugme: ['Aç', url], ek: ['Düzeltme iste', url], yazi: uzun(2200), marka: uzun(80), resimler: [1, 2, 3, 4, 5, 6, 7].map(im) }),
  gorevler: E.galeri({ baslik: 'x', metin: Array.from({ length: 30 }, () => uzun(200)), dugme: ['Aç', url] }),
  galeriCoklu: E.galeriCoklu({ baslik: 'x', metin: [uzun(100)], liste: Array.from({ length: 40 }, (_, i) => post(i)), hepsi: url }),
  onay: E.karar({ kisi, url, gun, liste: [ap('onay')] }), secim2: E.karar({ kisi, url, gun, liste: [ap('secim', [uzun(200), uzun(200)])] }), secim8: E.karar({ kisi, url, gun, liste: [ap('secim', Array.from({ length: 8 }, () => uzun(200)))] }),
  butce: E.karar({ kisi, url, gun, liste: [ap('butce', { amount: 98765, scope: 'gizli kapsam' })] }), bilgi: E.karar({ kisi, url, gun, liste: [ap('bilgi')] }), cokKarar: E.karar({ kisi, url, gun, liste: Array.from({ length: 30 }, (_, i) => ap('onay', null, i + 1)) }),
  ozet: E.ozet({ kisi, url, gun, ay: 'Aralık 2026', firma: uzun(80), metin: { ozet: uzun(1500), yapilan: Array(12).fill(uzun(300)), sonuc: Array(12).fill(uzun(300)), sirada: Array(12).fill(uzun(300)) }, rakam: { biten: 128, isler: Array.from({ length: 20 }, () => ({ ad: uzun(200), total: 9, done: 4 })) } }),
  yelken: E.yelken({ kisi, proje: uzun(200), url, gun }),
};
for (const [ad, h] of Object.entries(uzunlar)) {
  if (process.env.BOY) console.log(ad, h.length); assert.ok(h.length < 20_000, `${ad}: ${h.length} karakter; n8n 20.000'de keser`);
  assert.ok(!h.includes('<b>ana'), `${ad}: kullanıcı metni kaçışlı`); assert.ok(!/undefined|NaN|\[object/.test(h), ad); assert.ok(h.endsWith('</html>'));
  if (h.includes('id="k"')) assert.ok(h.includes('class="yed"') && h.includes('class="kin" style="display:none"'), `${ad}: etkileşim desteklenmezse yedek görünür`);
  for (const [, g] of h.matchAll(/os\.arveladigital\.com\/eposta\/([\w.-]+)/g)) assert.ok(fs.existsSync(`app/eposta-gorsel/${g}`) || fs.existsSync(`app/web/assets/${g}`), `${ad}: ${g} yok`);
}
for (const t of ['"&', '"Yeni" & "özel" & "fırsat" ', 'a']) { // Kaçışla uzayan metinler de sınırda kalır
  const y = t.repeat(1000), l = (n) => Array(n).fill(y), boy = {
    galeriCoklu: E.galeriCoklu({ baslik: 'x', metin: [], liste: Array.from({ length: 5 }, (_, i) => ({ ...post(i), yazi: y })), hepsi: url }), galeri: E.galeri({ baslik: 'x', metin: l(40), dugme: ['Aç', url], yazi: y, resimler: [1, 2, 3, 4, 5].map(im) }),
    ufuk: E.ufuk({ baslik: 'x', metin: ['x'], dugme: ['Aç', url], liste: l(12).map((ad) => ({ ad, alt: y, url })) }), gorevler: E.galeri({ baslik: 'x', metin: l(60).map((x) => x.slice(0, 200)), dugme: ['Aç', url] }), karar: E.karar({ kisi, url, gun, liste: [{ ...ap('secim', l(8)), title: y, body: y }] }),
    ozet: E.ozet({ kisi, url, gun, ay: 'Aralık 2026', firma: 'K', metin: { ozet: y, yapilan: l(9), sirada: l(9) }, rakam: { biten: 9, isler: l(9).map((ad) => ({ ad, total: 9, done: 4 })) } }) };
  for (const [ad, h] of Object.entries(boy)) assert.ok(h.length < 20_000, `${ad} (${t}): ${h.length} karakter`);
  assert.ok(boy.gorevler.includes('satır daha') && boy.gorevler.includes(url));
}
{ const o = ['A', 'B'].map((x) => `"Yeni" & "özel" & "fırsat" ${x}`), et = E.karar({ kisi, url, gun, liste: [ap('secim', o)] }).split('class="yed"')[0]; // kısalan seçenek adı etkileşimli görünümde de tam yazar
  for (const x of o) assert.ok(et.includes(`${E.e(x)}</div>`), x); }
assert.ok(!/98765|98\.765|gizli kapsam/.test(uzunlar.butce), 'bütçe tutarı ve kapsamı e-postaya yazılmaz');
assert.ok(uzunlar.secim2.includes('?s=12-0') && uzunlar.secim2.includes('?s=12-1') && uzunlar.onay.includes('?s=12-duzelt'));
assert.ok(uzunlar.cokKarar.includes('24 karar daha var')); for (const n of [1, 2, 3, 4, 5]) assert.ok(uzunlar.yelken.includes(`?s=p${n}"`));
assert.ok(!E.ozet({ kisi: 'A', url, gun, ay: 'Aralık 2026', firma: 'K', metin: { ozet: 'x' }, rakam: { biten: 0, isler: [] } }).includes('id="k"'), 'boş özet sekmesiz');

// Bağlantıdaki seçim: yalnız bilinen biçimler; sayfayı hazırlar, karar yazmaz.
for (const v of ['12', '12-0', '12-onay', '12-duzelt', 'p5']) assert.equal(secimOku(v), v);
for (const v of ['', null, 'p6', 'p0', '12-', '12-x', '"><script>', '12-onay&m=tamam', '1234567890']) assert.equal(secimOku(v), '');
const h = (s) => String(s ?? '').replace(/</g, '&lt;'); const f = (s, id = 12) => decisionForm({ ...ap('secim', ['A', 'B'], id), title: 't' }, '/x', '', h, s);
assert.ok(/value="1" checked/.test(f('12-1')) && !/checked/.test(f('12-1', 13)) && !/checked/.test(f('12-7')) && !/checked/.test(f('')));
assert.ok(/name="comment"[^>]*autofocus/.test(decisionForm({ id: 12, kind: 'onay', title: 't' }, '/x', '', h, '12-duzelt')));

// Görseller herkese açık ve yalnız bilinen adlarla sunulur.
const R = {}; E.registerEposta({ route: (m, p, fn) => { R[p] = fn; } }); let bas; await R['/eposta/ufuk-kisa.jpg']({}, { writeHead: (st, b) => { bas = [st, b]; }, end: (g) => assert.ok(g.length > 1000) });
assert.equal(bas[0], 200); assert.equal(bas[1]['Access-Control-Allow-Origin'], '*'); assert.ok(R['/eposta/inter-400.woff'] && !R['/eposta/og.png'] && !R['/eposta/FONTS.txt']);
console.log('eposta: ok');
