// Arvela e-postaları (0.52): beş tasarım. Ufuk (genel), Galeri (Arvela Social), İki Yaka (karar), Seyir (aylık özet), Yelken (puan).
// Etkileşim CSS ile (:checked) çalışır: Apple Mail, Samsung ve Yahoo gösterir; Gmail ve Outlook aynı seçenekleri bağlantı olarak görür (.yed).
// Bağlantılar karar YAZMAZ, seçimi yapılmış sayfayı açar (posta güvenlik taramaları bağlantıları kendiliğinden açar).
// n8n "E-posta gönderici" gövdeyi 20.000 karakterde keser: uzun metin ve listeler burada kısaltılır (tests/eposta.test.mjs).
import fs from 'node:fs';

const KOK = String(process.env.EPOSTA_KOK || 'https://os.arveladigital.com/eposta').replace(/\/$/, '');
const NIGHT = '#0B0D12', CHAMP = '#E2BE7A', INK = '#141A22', PAPER = '#F7F4EE', DENIZ = '#17394A';
const GRI = '#565D68', ACIK = '#C9CED8', GOLD = '#7A5A1E', DACIK = '#C4D3D8', CIZGI = '#E3DDD1';
const P = "Poppins,'Segoe UI',Arial,sans-serif", I = "Inter,'Segoe UI',Arial,sans-serif";

export const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Uzunluk kaçışlı hâliyle ölçülür: & ve tırnak HTML'de 5-6 karakter tutar, n8n 20.000'de keser.
const kisa = (s, n) => { const v = String(s ?? '').replace(/\s+/g, ' ').trim(); if (e(v).length <= n) return v; let k = 0, son = ''; for (const c of v) { if ((k += e(c).length) > n - 1) break; son += c; } return son.trimEnd() + '…'; };

// ---------- parçalar ----------
const img = (src, w, alt, st = '') => `<img src="${e(/^https?:/.test(src) ? src : `${KOK}/${src}`)}" width="${w}" alt="${e(alt)}" style="display:block;width:100%;max-width:${w}px;height:auto;border:0;${st}">`;
const T = (inner, st = '', at = '') => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ${at} style="${st}">${inner}</table>`;
const btn = (t, u, bg, fg) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="b"><tr><td bgcolor="${bg}" align="center" style="border-radius:12px;mso-padding-alt:15px 26px"><a href="${e(u)}" style="display:block;padding:15px 26px;font:600 16px/20px ${I};color:${fg};text-decoration:none">${e(t)}</a></td></tr></table>`;
const bag = (t, u, c) => `<a href="${e(u)}" style="color:${c};font:600 15px/1.5 ${I};text-decoration:underline;white-space:nowrap">${e(t)}</a>`;
const h1 = (t, c, s = 34) => `<h1 class="h" style="margin:0;font:700 ${s}px/1.15 ${P};color:${c};overflow-wrap:break-word">${e(t)}</h1>`;
const p = (t, c, st = '') => t ? `<p style="margin:14px 0 0;font:400 16px/1.55 ${I};color:${c};overflow-wrap:break-word;${st}">${e(t).replace(/\n/g, '<br>')}</p>` : '';
const logo = (zemin) => img(`logo-${zemin}.png`, 110, 'Arvela');
const satir = (ic, pad, at = '') => `<tr><td class="p" ${at} style="padding:${pad}">${ic}</td></tr>`;
const dip = (t, c) => satir(`${e(t)}<br>Arvela Digital &amp; AI · <a href="https://arveladigital.com" style="color:${c}">arveladigital.com</a>`, `24px 40px 40px;font:400 13px/1.6 ${I};color:${c}`);
const kin = (h) => `<!--[if !mso]><!--><div class="kin" style="display:none">${h}</div><!--<![endif]-->`;
const yed = (h) => `<div class="yed">${h}</div>`;
const radio = (ad, ids, sec) => ids.map((i) => `<input type="radio" name="${ad}" id="${i}"${i === sec ? ' checked' : ''} style="display:none">`).join('');
const FONT = [['Poppins', 700], ['Inter', 400], ['Inter', 600]].map(([n, g]) => `@font-face{font-family:${n};font-weight:${g};src:url(${KOK}/${n.toLowerCase()}-${g}.woff)}`).join('');

// girdi: gizli seçim kutuları, css: seçime göre açılan paneller. Yalnız etkileşimli e-postalarda verilir.
function belge({ baslik, on, bg, koyu, govde, girdi = '', css = '', dil = 'tr' }) {
  const m = koyu ? 'dark' : 'light';
  return `<!DOCTYPE html><html lang="${e(dil)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="${m}"><meta name="supported-color-schemes" content="${m}"><title>${e(kisa(baslik, 160))}</title>
<style>body{margin:0;padding:0}@media(max-width:480px){.p{padding-left:24px!important;padding-right:24px!important}.h{font-size:28px!important}.b{width:100%!important}.kol{display:block!important;width:auto!important;padding-right:0!important}.sv{font-size:104px!important}.ks{font-size:36px!important}}</style>
<style>${FONT}</style>${girdi ? `
<style>#k:checked~.z .kin{display:block!important}#k:checked~.z .yed{display:none!important}label{cursor:pointer}@keyframes gel{from{opacity:0}}@media(prefers-reduced-motion:no-preference){.pn{animation:gel .35s}}.pn{display:none}${css}</style>` : ''}</head>
<body style="margin:0;background:${bg}" bgcolor="${bg}"><div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${e(kisa(on, 140))}</div>
${girdi ? `<!--[if !mso]><!--><input type="checkbox" id="k" checked style="display:none">${girdi}<!--<![endif]-->` : ''}
<div class="z" style="background:${bg}"><!--[if mso]><table width="600" align="center" cellpadding="0" cellspacing="0"><tr><td><![endif]-->${T(govde, `max-width:600px;margin:0 auto;background:${bg}`, `align="center" bgcolor="${bg}"`)}<!--[if mso]></td></tr></table><![endif]--></div></body></html>`;
}

// ---------- 1. Ufuk: genel Arvela e-postası ----------
// metin: düz paragraflar · dugme: [yazı, adres] · ekler: [[yazı, adres]] · liste: [{ ad, alt, url }]
export function ufuk({ baslik, metin = [], dugme, ekler = [], liste = [], not, dil }) {
  const m = metin.filter(Boolean);
  return belge({ dil, baslik, on: m[0] || baslik, bg: NIGHT, koyu: true, govde: `<tr><td>${img('ufuk-kisa.jpg', 600, 'Arvela')}</td></tr>
${satir(`${h1(baslik, '#FFFFFF')}${m.map((x) => p(x, ACIK)).join('')}
${liste.length ? T(liste.map((x) => `<tr><td style="padding:15px 0;border-bottom:1px solid #2A313D"><a href="${e(x.url)}" style="font:600 16px/1.4 ${I};color:#FFFFFF;text-decoration:none">${e(kisa(x.ad, 120))}</a>${x.alt ? `<br><span style="font:400 14px/1.5 ${I};color:${ACIK}">${e(kisa(x.alt, 120))}</span>` : ''}</td></tr>`).join(''), 'margin-top:14px') : ''}
${dugme ? `<div style="height:24px"></div>${btn(dugme[0], dugme[1], CHAMP, NIGHT)}` : ''}${ekler.map((x) => `<div style="padding-top:14px">${bag(x[0], x[1], CHAMP)}</div>`).join('')}`, '4px 40px 0')}
${dip(not || 'Bu e-posta, Arvela ile yürüttüğünüz iş hakkında gönderildi.', '#97A0AE')}` });
}

export function kod(k, dk) {
  const not = `Kod ${dk} dakika geçerlidir. Bu isteği siz yapmadıysanız e-postayı yok sayabilirsiniz.`;
  return belge({ baslik: 'Doğrulama kodunuz', on: not, bg: NIGHT, koyu: true, govde: `<tr><td>${img('ufuk-kisa.jpg', 600, 'Arvela')}</td></tr>
${satir(`${p('Doğrulama kodunuz', ACIK, 'margin:0 0 8px')}<div style="font:700 50px/1.1 ${P};letter-spacing:.06em;color:${CHAMP};white-space:nowrap">${e(k)}</div>${p(not, ACIK)}`, '4px 40px 0')}
${dip('Bu kod, Arvela’daki sayfanızı açmak için istendi.', '#97A0AE')}` });
}

// ---------- 2. Galeri: Arvela Social ----------
const medya = (r, t) => img(r, 600, kisa(t, 80) || 'Gönderi görseli');
// Tek konu: baslik + satırlar; resimler birden çoksa küçük resimlerle gezilir. dugme/ek: [yazı, adres]
export function galeri({ baslik, metin = [], dugme, ek, resimler = [], yazi, marka, not }) {
  const hep = metin.filter(Boolean).map((x) => kisa(x, 2500)); let yer = 7000; // satırlara ayrılan HTML karakteri
  const m = hep.filter((x) => (yer -= e(x).length + 130) > 0); if (hep.length > m.length) m.push(`ve ${hep.length - m.length} satır daha`);
  const r = resimler.slice(0, 5), cok = r.length > 1, ids = r.map((_, i) => 'g' + i);
  const kucuk = (st) => (u, i) => st(img(u, 104, `${i + 1}. görsel`, 'border-radius:12px'), i);
  const foto = !r.length ? '' : !cok ? `<tr><td>${medya(r[0], yazi)}</td></tr>` : `<tr><td>${kin(`${r.map((u, i) => `<div class="pn g${i}">${medya(u, yazi)}</div>`).join('')}<div class="p" style="padding:14px 36px 0;font-size:0">${r.map(kucuk((x, i) => `<label for="g${i}" class="f f${i}">${x}</label>`)).join('')}</div>`)}
${yed(`${medya(r[0], yazi)}<div class="p" style="padding:14px 36px 0">${T(`<tr>${r.slice(1).map(kucuk((x) => `<td width="25%" style="padding:0 4px">${x}</td>`)).join('')}${'<td width="25%"></td>'.repeat(5 - r.length)}</tr>`)}</div>`)}</td></tr>`;
  return belge({ baslik, on: m[0] || baslik, bg: '#FFFFFF', girdi: cok ? radio('g', ids, 'g0') : '', css: cok ? FILM + ids.map((_, i) => film(i)).join('') : '',
    govde: `${ust(marka)}${satir(`${h1(baslik, INK, 32)}${m.map((x) => p(x, GRI)).join('')}`, '28px 40px 24px')}${foto}
${satir(`${yazi ? `<p style="margin:${r.length ? 20 : 0}px 0 20px;font:400 18px/1.5 ${I};color:${INK};overflow-wrap:break-word">${e(kisa(yazi, 320))}</p>` : r.length ? '<div style="height:20px"></div>' : ''}${dugme ? btn(dugme[0], dugme[1], INK, '#FFFFFF') : ''}${ek ? `<div style="padding-top:14px">${bag(ek[0], ek[1], GOLD)}</div>` : ''}`, '0 40px')}
${dip(not || SOCIAL_NOT, GRI)}` });
}
export const SOCIAL_NOT = 'Bu e-postaları almak istemiyorsanız Arvela Social’da Hesabım sayfasından kapatabilirsiniz.';
const ust = (sag) => satir(T(`<tr><td>${logo('beyaz')}</td><td align="right" style="font:400 14px/20px ${I};color:${GRI}">${e(kisa(sag || 'Arvela Social', 40))}</td></tr>`), '32px 40px 0');
const FILM = `.f{display:inline-block;width:20%;vertical-align:top;box-sizing:border-box;padding:0 4px;text-align:center;color:${GRI};font:400 13px/18px ${I}}.f img{opacity:.55;border:3px solid #fff!important;box-sizing:border-box}`;
const film = (i) => `#g${i}:checked~.z .g${i}{display:block}#g${i}:checked~.z .f${i}{color:${INK};font-weight:600}#g${i}:checked~.z .f${i} img{opacity:1;border-color:#B08433!important}`;

// Birden çok gönderi aynı anda onaya geldi. liste: [{ yazi, zaman, gun, resim, url }]; en çok 4'ü gösterilir (n8n sınırı).
export const COKLU = 4;
export function galeriCoklu({ baslik, metin = [], liste, hepsi, marka }) {
  const l = liste.slice(0, COKLU), ids = l.map((_, i) => 'g' + i);
  const kutu = (x, w) => x.resim ? img(x.resim, w, kisa(x.yazi, 60), 'border-radius:12px') : `<div style="background:#F1ECE1;border-radius:12px;padding:14px 8px;font:600 13px/18px ${I};color:${INK};text-align:center">Görselsiz</div>`;
  const dugmeler = (x) => T(`<tr><td class="kol" width="50%" style="padding:0 10px 10px 0">${btn('Aç ve onayla', x.url, INK, '#FFFFFF')}</td><td class="kol" width="50%" style="padding:0 0 10px">${btn('Düzeltme iste', x.url + '?duzelt=1', '#F1ECE1', INK)}</td></tr>`);
  return belge({ baslik, on: metin[0] || baslik, bg: '#FFFFFF', girdi: radio('g', ids, 'g0'), css: FILM + ids.map((_, i) => film(i)).join(''), govde: `${ust(marka)}${satir(`${h1(baslik, INK, 32)}${metin.map((x) => p(x, GRI)).join('')}`, '28px 40px 24px')}
<tr><td>${kin(`${l.map((x, i) => `<div class="pn g${i}">${x.resim ? medya(x.resim, x.yazi) : ''}<div class="p" style="padding:20px 40px 0"><p style="margin:0;font:400 18px/1.45 ${I};color:${INK}">${e(kisa(x.yazi, 170))}</p>${p(x.zaman, GRI, 'margin:6px 0 18px')}${dugmeler(x)}</div></div>`).join('')}<div class="p" style="padding:18px 36px 0;font-size:0">${l.map((x, i) => `<label for="g${i}" class="f f${i}">${kutu(x, 104)}<span style="display:block;padding-top:6px">${e(x.gun)}</span></label>`).join('')}</div>`)}
${yed(T(l.map((x) => `<tr><td class="p" style="padding:0 40px 26px">${T(`<tr><td width="130" valign="top" style="padding-right:18px">${kutu(x, 130)}</td><td valign="top"><p style="margin:0;font:600 16px/1.45 ${I};color:${INK}">${e(kisa(x.yazi, 110))}</p>${p(x.zaman, GRI, 'margin:4px 0 10px;font-size:15px')}${bag('Aç ve onayla', x.url, GOLD)} &nbsp;&nbsp; ${bag('Düzeltme iste', x.url + '?duzelt=1', INK)}</td></tr>`)}</td></tr>`).join('')))}</td></tr>
${satir(bag(liste.length > l.length ? `Bekleyen ${liste.length} gönderinin hepsini aç` : 'Hepsini aynı sayfada aç', hepsi, GOLD), '22px 40px 0')}${dip(SOCIAL_NOT, GRI)}` });
}

// ---------- 3. İki Yaka: müşteri kararı ----------
const YAKA = [[NIGHT, '#FFFFFF', ACIK, CHAMP, NIGHT], [CHAMP, INK, '#3A2E14', NIGHT, '#FFFFFF']]; // zemin, başlık, metin, düğme, düğme yazısı
// Bir kararın e-postadaki seçenekleri: { ad, metin, dugme, s } (s: sayfada hazır gelecek seçim)
export function kararSecenek(ap) {
  const o = Array.isArray(ap.options) ? ap.options : [];
  if (ap.kind === 'secim' && o.length) return o.map((x, i) => ({ ad: x, metin: '', dugme: 'Bunu seç', s: `${ap.id}-${i}` }));
  if (ap.kind === 'secim') return [{ ad: 'Tercihinizi yazın', metin: '', dugme: 'Tercihimi yaz', s: `${ap.id}` }];
  if (ap.kind === 'bilgi') return [{ ad: 'Sizden bilgi bekliyoruz', metin: 'Yanıtınızı yazabilir, dosya ekleyebilirsiniz.', dugme: 'Yanıtla', s: `${ap.id}-duzelt` }];
  const b = ap.kind === 'butce';
  return [{ ad: 'Onaylıyorum', metin: 'Ekip bir sonraki aşamaya geçer.', dugme: b ? 'Bütçeyi aç ve onayla' : 'Aç ve onayla', s: `${ap.id}-onay` },
    { ad: b ? 'Değişiklik istiyorum' : 'Düzeltme istiyorum', metin: 'Neyin değişeceğini yazarsınız. Düzeltince yeniden onayınıza gelir.', dugme: 'Notumu yaz', s: `${ap.id}-duzelt` }];
}
export function karar({ kisi, url, gun, liste }) {
  const tek = liste.length === 1 ? liste[0] : null, link = (s) => `${url}?s=${s}`;
  const sec = tek ? kararSecenek(tek) : liste.slice(0, 6).map((a) => ({ ad: a.title, metin: '', dugme: 'Kararı aç', s: `${a.id}` }));
  const iki = !!tek && sec.length === 2, artan = tek ? 0 : liste.length - sec.length;
  const panel = (x, i, tam) => { const [bg, f1, f2, bb, bf] = YAKA[i % 2]; return T(`<tr><td bgcolor="${bg}" class="p" style="padding:30px 40px 34px;background:${bg}">${tam ? `<div style="font:700 ${iki ? 26 : 22}px/1.3 ${P};color:${f1};overflow-wrap:break-word">${e(kisa(x.ad, 160))}</div>` : ''}${p(x.metin, f2, tam ? '' : 'margin:0')}<div style="height:20px"></div>${btn(x.dugme, link(x.s), bb, bf)}</td></tr>`); };
  const baslik = tek ? tek.title : `${liste.length} karar sizi bekliyor`;
  return belge({ baslik, on: tek ? 'Kararınızı bekliyoruz. Bir dokunuşla seçebilirsiniz.' : liste.map((a) => a.title).join(', '), bg: PAPER, girdi: iki ? radio('y', ['y0', 'y1'], 'y0') : '',
    css: iki ? `.t{display:inline-block;width:50%;box-sizing:border-box;padding:22px 24px;vertical-align:bottom;font:700 20px/1.25 ${P}}.t0{background:${NIGHT};color:#A9B0BC}.t1{background:${CHAMP};color:#5B4517}${[0, 1].map((i) => `#y${i}:checked~.z .q${i}{display:block}#y${i}:checked~.z .t${i}{padding-top:44px;color:${YAKA[i][1]}}`).join('')}` : '',
    govde: `${satir(logo('kagit'), '32px 40px 0')}${satir(`${p(`Merhaba ${kisi},`, GRI, 'margin:0 0 10px')}${h1(kisa(baslik, 160), INK, 38)}${tek?.kind !== 'butce' ? p(kisa(tek?.body, 400), GRI) : ''}`, '28px 40px 30px')}
<tr><td>${iki ? kin(`<div style="font-size:0">${sec.map((x, i) => `<label for="y${i}" class="t t${i}">${e(kisa(x.ad, 60))}</label>`).join('')}</div>${sec.map((x, i) => `<div class="pn q${i}">${panel(x, i, tek.kind === 'secim' && kisa(x.ad, 60) !== x.ad)}</div>`).join('')}`) + yed(sec.map((x, i) => panel(x, i, true)).join('')) : sec.map((x, i) => panel(x, i, true)).join('')}</td></tr>
${satir(`${artan > 0 ? p(`${artan} karar daha var; hepsi aynı sayfada.`, INK, 'margin:0 0 12px') : ''}${bag('Bütün kararlarımı gör', url, GOLD)}${p(`Sayfa açılınca e-posta adresinizi bir kodla doğrularız; giriş yapmanız gerekmez. Bağlantı ${gun} gün geçerlidir ve yalnız size özeldir, lütfen başkasıyla paylaşmayın.`, GRI)}`, '28px 40px 0')}
${dip('Bu e-posta, Arvela ile yürüttüğünüz iş hakkında gönderildi.', GRI)}` });
}

// ---------- 4. Seyir: aylık özet ve rapor ----------
export const cubuk = (ad, sag, y) => { const w = Math.max(3, Math.min(100, Math.round(y) || 0)); return `<tr><td style="padding:14px 0 6px;font:600 16px/20px ${I};color:${INK}">${e(kisa(ad, 60))}</td><td align="right" style="padding:14px 0 6px;font:400 15px/20px ${I};color:${GRI}">${e(sag)}</td></tr><tr><td colspan="2">${T(`<tr><td width="${w}%" height="12" bgcolor="#B08433" style="border-radius:6px;font-size:0;line-height:12px">&nbsp;</td>${w < 100 ? '<td style="font-size:0">&nbsp;</td>' : ''}</tr>`, 'background:#F1ECE1;border-radius:6px', 'bgcolor="#F1ECE1"')}</td></tr>`; };
export const madde = (l) => l.map((x) => `<tr><td colspan="2" style="padding:14px 0;border-bottom:1px solid ${CIZGI};font:400 16px/1.45 ${I};color:${INK}">${e(kisa(x, 110))}</td></tr>`).join('');
// bolum: [{ n, birim, ad, satirlar }]; satirlar cubuk/madde çıktısıdır. Tek bölümde sekme çizilmez.
export function seyir({ baslik, giris, sag, bolum, dugme, not, altNot }) {
  const b = bolum.slice(0, 3), cok = b.length > 1, w = (100 / b.length).toFixed(2);
  const buyuk = (x) => `<div class="p" style="padding:32px 40px 26px;color:${INK}"><div class="sv" style="font:700 140px/.95 ${P};letter-spacing:-.04em">${e(x.n)}</div><div style="font:600 24px/1.3 ${I};padding-top:10px">${e(x.birim)}</div></div>`;
  const kucuk = `<tr>${b.map((x) => `<td width="${w}%" align="center" style="padding:30px 6px;color:${INK}"><div class="ks" style="font:700 50px/1 ${P}">${e(x.n)}</div><div style="font:600 15px/20px ${I};padding-top:6px">${e(x.birim)}</div></td>`).join('')}</tr>`;
  return belge({ baslik, on: giris || baslik, bg: '#FFFFFF', girdi: cok ? radio('s', b.map((_, i) => 's' + i), 's0') : '',
    css: cok ? `.w{display:inline-block;width:${w}%;box-sizing:border-box;text-align:center;padding:15px 4px;font:600 15px/20px ${I};color:#4A3A18;border-bottom:4px solid #CDA65C}${b.map((_, i) => `#s${i}:checked~.z .r${i}{display:block}#s${i}:checked~.z .w${i}{border-color:${INK};color:${INK}}`).join('')}` : '',
    govde: `${satir(T(`<tr><td>${logo('beyaz')}</td><td align="right" style="font:400 14px/20px ${I};color:${GRI}">${e(kisa(sag, 40))}</td></tr>`), '28px 40px 0')}${satir(`${h1(baslik, INK, 30)}${p(kisa(giris, 600), GRI)}`, '24px 40px 26px')}
${b.length ? `<tr><td bgcolor="${CHAMP}" style="background:${CHAMP}">${cok ? kin(`${b.map((x, i) => `<div class="pn r${i}">${buyuk(x)}</div>`).join('')}<div style="font-size:0">${b.map((x, i) => `<label for="s${i}" class="w w${i}">${e(x.ad)}</label>`).join('')}</div>`) + yed(T(kucuk)) : buyuk(b[0])}</td></tr>` : ''}
${satir(`${cok ? kin(b.map((x, i) => `<div class="pn r${i}">${T(x.satirlar)}</div>`).join('')) + yed(b.map((x) => `<h2 style="margin:20px 0 0;font:700 20px/1.3 ${P};color:${INK}">${e(x.ad)}</h2>${T(x.satirlar)}`).join('')) : b[0] ? T(b[0].satirlar) : ''}<div style="height:28px"></div>${btn(dugme[0], dugme[1], INK, '#FFFFFF')}${p(altNot, GRI)}`, '12px 40px 0')}
${dip(not, GRI)}` });
}
// Arvela OS aylık müşteri özeti (client_reports kaydından)
export function ozet({ kisi, ay, url, gun, firma, metin: s, rakam: r }) {
  const ad = (x) => x.startsWith(firma + ' · ') ? x.slice(firma.length + 3) : x;
  const bolum = [r.biten && { n: r.biten, birim: 'iş bitti', ad: 'Yaptıklarımız', satirlar: madde([...(s.yapilan || []), ...(s.sonuc || [])].slice(0, 4)) },
    r.isler?.length && { n: r.isler.length, birim: 'proje sürüyor', ad: 'Projeler', satirlar: r.isler.slice(0, 4).map((x) => cubuk(ad(x.ad), `${x.total} adımın ${x.done} tanesi bitti`, 100 * x.done / x.total)).join('') },
    s.sirada?.length && { n: s.sirada.length, birim: 'iş sırada', ad: 'Sırada', satirlar: madde(s.sirada.slice(0, 4)) }].filter(Boolean);
  return seyir({ baslik: `${ay} özetiniz hazır`, giris: s.ozet || `Merhaba ${kisi}, bu ay neler yaptığımızı ve sırada ne olduğunu kısaca yazdık.`, sag: firma, bolum, dugme: ['Özetin tamamını aç', url],
    altNot: `Sayfa açılınca e-posta adresinizi bir kodla doğrularız; giriş yapmanız gerekmez. Bağlantı ${gun} gün geçerlidir ve yalnız size özeldir.`, not: 'Bu e-posta, Arvela ile yürüttüğünüz iş hakkında gönderildi.' });
}

// ---------- 5. Yelken: memnuniyet puanı ----------
const PUAN = [[1, 'Kötü', 'Neyin ters gittiğini tek cümleyle yazın, düzeltmeye oradan başlayalım.'], [2, 'Zayıf', 'Beklediğinizle aldığınız arasındaki farkı yazın.'], [3, 'İyi', 'Daha iyi olabilecek tek şeyi yazın.'], [4, 'Çok iyi', 'Beşe ne eksik kaldı?'], [5, 'Harika', 'Teşekkür ederiz. En çok işinize yarayan neydi?']];
export function yelken({ kisi, proje, url, gun }) {
  const link = (n) => `${url}?s=p${n}`, alt = 'Boğaz’da bir yelkenli';
  return belge({ baslik: 'İşiniz nasıldı?', on: `${proje} teslim edildi. Bir puan verin, yelken açılsın.`, bg: DENIZ, koyu: true, girdi: radio('q', PUAN.map(([n]) => 'q' + n)),
    css: `.n{display:inline-block;width:18%;margin:0 1%;box-sizing:border-box;padding:14px 0;text-align:center;border:2px solid #4C6B79;border-radius:14px;color:#fff;font:700 24px/28px ${P}}.v0{display:block}${PUAN.map(([n]) => `#q${n}:checked~.z .v0{display:none}#q${n}:checked~.z .v${n}{display:block}#q${n}:checked~.z .n${n}{background:${CHAMP};border-color:${CHAMP};color:${INK}}`).join('')}`,
    govde: `<tr><td>${kin([0, 1, 2, 3, 4, 5].map((n) => `<div class="pn v${n}">${img(`yelken-${n}.jpg`, 600, alt)}</div>`).join(''))}${yed(img('yelken-3.jpg', 600, alt))}</td></tr>
${satir(`${h1('İşiniz nasıldı?', '#FFFFFF', 38)}${p(`Merhaba ${kisi}, ${kisa(proje, 120)} teslim edildi. 1 kötü, 5 harika.`, DACIK)}`, '18px 40px 0')}
${satir(`${kin(`<div style="font-size:0;margin:0 -1%">${PUAN.map(([n, t]) => `<label for="q${n}" class="n n${n}" title="${t}">${n}</label>`).join('')}</div>${PUAN.map(([n, t, x]) => `<div class="pn v${n}"><p style="margin:22px 0 0;font:700 20px/1.35 ${P};color:#fff">${t}</p>${p(x, DACIK, 'margin:4px 0 20px')}${btn(`${n} puan ver`, link(n), CHAMP, INK)}</div>`).join('')}`)}
${yed(T(`<tr>${PUAN.map(([n, t]) => `<td width="20%" align="center" style="padding:0 3px">${T(`<tr><td bgcolor="${CHAMP}" align="center" style="border-radius:12px;mso-padding-alt:13px 0"><a href="${e(link(n))}" style="display:block;padding:13px 0;font:700 24px/28px ${P};color:${INK};text-decoration:none">${n}</a></td></tr>`)}<div style="font:400 13px/18px ${I};color:${DACIK};padding-top:6px">${t}</div></td>`).join('')}</tr>`))}
${p(`Sayfa açılınca e-posta adresinizi bir kodla doğrularız; giriş yapmanız gerekmez. Bağlantı ${gun} gün geçerlidir ve yalnız size özeldir.`, DACIK, 'margin:26px 0 0;font-size:14px')}`, '24px 40px 0')}
${satir(logo('deniz'), '30px 40px 0')}${dip('Bu soruyu yalnız iş tesliminde soruyoruz.', DACIK)}` });
}

// ---------- görseller ve yazı tipleri: herkese açık, yalnız bu adlar ----------
export function registerEposta({ route }) {
  const TUR = { jpg: 'image/jpeg', png: 'image/png', woff: 'font/woff' };
  for (const d of ['./eposta-gorsel/', './web/assets/']) for (const f of fs.readdirSync(new URL(d, import.meta.url))) {
    const tur = TUR[f.split('.').pop()]; if (!tur || f === 'og.png') continue;
    const g = fs.readFileSync(new URL(d + f, import.meta.url));
    route('GET', `/eposta/${f}`, async (ctx, res) => { res.writeHead(200, { 'Content-Type': tur, 'Content-Length': g.length, 'Cache-Control': 'public, max-age=2592000', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' }); res.end(g); });
  }
}
