// Arvela Social — tanıtım sayfası (giriş yapmamış ziyaretçiye "/" adresinde). Fiyatlar Yönetim'deki ayarlardan.
import { setAnonHome } from './server.mjs';
import { esc } from './lib.mjs';
import { PLANS, EXTRAS, TRIAL_DAYS } from './plans.mjs';
import { priceOf } from './billing.mjs';
import { ASSETS } from './ui.mjs';
import { brandLine } from './brand-mark.mjs';

const FEATURES = [
  ['Aylık plan, tek tıkla', 'Markanızı bir kez anlatın; Claude ayın takvimini, gönderi metinlerini ve etiketleri sizin sesinizle hazırlasın. Hepsi taslak gelir, son söz sizde.'],
  ['Marka şablonlarıyla görsel', 'Renkleriniz, yazı stiliniz ve logonuzla kapak, kampanya, alıntı ve liste görselleri. Kare, dikey ve hikâye boyutlarında.'],
  ['Onay akışı', 'Editör yazar, yönetici onaylar. Düzeltme notları gönderinin üstünde durur; kimse e-posta zincirinde kaybolmaz.'],
  ['Müşteri onay bağlantısı', 'Ajanslar için: müşteriniz hesap açmadan bağlantıdan gönderileri görür, onaylar ya da düzeltme ister.'],
  ['Zamanında paylaşım', 'Bağlı hesaplarda onaylı gönderi zamanı gelince otomatik paylaşılabilir. Diğerlerinde e-posta ile hatırlatırız: görseli indirin, metni kopyalayın, paylaşın.'],
  ['Aylık rapor', 'Planlanan, paylaşılan, zamanında paylaşım oranı, platform ve içerik dağılımı. Her ayın başında e-postanızda.'],
];
const FAQ = [
  ['Gönderileri benim yerime paylaşıyor mu?', 'Hesabınızı bağlar ve gönderide otomatik paylaşımı seçerseniz evet: onayladığınız gönderi zamanı gelince kendiliğinden paylaşılır. İzni platformun kendi sayfasında verirsiniz, şifrenizi bize yazmazsınız; bağlantıyı istediğiniz zaman kaldırabilirsiniz. Bağlamadığınız hesaplarda paylaşım saatinde hatırlatırız, siz telefonunuzdan paylaşırsınız.'],
  ['Deneme için kart gerekiyor mu?', `Hayır. ${TRIAL_DAYS} gün boyunca Business paketinin özelliklerini ücretsiz kullanırsınız; süre bitince paket seçmezseniz hesabınız salt okunur olur, verileriniz silinmez.`],
  ['Ödeme nasıl yapılıyor?', 'Paket seçtiğinizde size fatura ve havale bilgisi gönderiyoruz. Ödeme ulaşınca hesabınız etkinleşir.'],
  ['Hangi yapay zekâyı kullanıyorsunuz?', 'Metinler Anthropic\'in Claude modeliyle yazılır. Yapay zekâ özellikleri ancak hesap sahibinin onayıyla açılır; e-posta ve telefon numaraları gönderilmeden gizlenir.'],
  ['Ajansım için uygun mu?', 'Agency paketinde 5 marka, 10 kullanıcı ve müşteri onay bağlantısı var. Ek marka ve insan editör kontrolü eklenti olarak alınabilir.'],
];

export async function landing() {
  const prices = Object.fromEntries(await Promise.all([...Object.values(PLANS).map(p => p.code), ...Object.values(EXTRAS).map(e => e.code)].map(async c => [c, await priceOf(c)])));
  const feat = (p) => [`${p.brands} marka`, `${p.users} kullanıcı`, `${p.accounts} sosyal hesap`, `Ayda ${p.postsPerMonth} gönderi`, `Ayda ${p.aiPerMonth} yapay zekâ isteği`, p.approvals ? 'Ekip içi onay akışı' : 'Tek kişilik kullanım', p.clientLinks ? 'Müşteri onay bağlantısı' : null, p.aiImages ? `Ayda ${p.aiImagesPerMonth} yapay zekâ görseli` : null].filter(Boolean);
  const day = (n, items) => `<div class="lp-day"><span>${n}</span>${items.map(([c, t]) => `<i class="${c}">${t}</i>`).join('')}</div>`;
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Arvela Social · Yapay zekâ destekli sosyal medya planlama</title><meta name="description" content="Markanızın sesiyle aylık sosyal medya planı, metinler ve şablon görseller. Onay akışı, müşteri onay bağlantısı, paylaşım hatırlatması ve aylık rapor. ${TRIAL_DAYS} gün ücretsiz.">
<meta property="og:title" content="Arvela Social"><meta property="og:description" content="Sosyal medyanız, markanızın sesiyle planlansın."><meta property="og:type" content="website">
<link rel="icon" href="/favicon.svg">${ASSETS}</head><body class="lp">
<header class="lp-nav"><a class="lp-logo" href="/" aria-label="Arvela Social">${brandLine('light', 112)}</a><nav><a href="#nasil">Nasıl çalışır</a><a href="#fiyat">Fiyatlar</a><a href="#sss">Sorular</a><a href="/giris">Giriş</a><a class="btn gold" href="/kayit">Ücretsiz dene</a></nav></header>
<section class="lp-hero"><div><h1>Sosyal medyanız markanızın sesiyle planlansın.</h1>
<p class="lp-lead">Claude ayın takvimini ve metinlerini yazar, marka şablonlarınız görselleri hazırlar. Siz bakar, onaylarsınız.</p>
<div class="row"><a class="btn gold lp-big" href="/kayit">${TRIAL_DAYS} gün ücretsiz dene</a><a class="btn ghost lp-big" href="#nasil">Nasıl çalışır?</a></div><p class="lp-small">Kredi kartı gerekmez.</p></div>
<div class="lp-wall" aria-hidden="true">${[['firin', '🚀', 'Zamanı bekliyor', 'Sabahın ilk ekmeği'], ['corek', '👀', 'Onay bekliyor', ''], ['cay', '📈', 'Yayında', ''], ['cekim', '✍️', 'Hazırlanıyor', 'Çekim günü'], ['davet', '👀', 'Onay bekliyor', '']].map(([im, e, st, t]) => `<div class="gt"><img class="ph" src="/gorsel/${im}.webp" alt=""><span class="gt-s">${e} ${st}</span>${t ? `<span class="gt-o"><b>${t}</b></span>` : ''}</div>`).join('')}</div></section>
<section class="lp-sec" id="nasil"><h2>Üç adımda bir aylık içerik</h2><div class="lp-steps">
<div><b>1</b><h3>Markanızı tanıtın</h3><p>Ne sattığınızı, kime sattığınızı ve nasıl konuştuğunuzu yazın. Logonuzu, renklerinizi ve fotoğraflarınızı yükleyin.</p></div>
<div><b>2</b><h3>Ayı Claude planlasın</h3><p>Ayın öne çıkacak konularını söyleyin; takvim, metinler, etiketler ve şablon görseller dakikalar içinde taslak olarak gelir.</p></div>
<div><b>3</b><h3>Onaylayın, paylaşın</h3><p>Ekibiniz ya da müşteriniz onaylar. Bağlı hesaplarda gönderi zamanı gelince otomatik çıkar; diğerlerinde hatırlatma gelir, siz paylaşırsınız.</p></div></div></section>
<section class="lp-sec lp-alt"><h2>Ajansların ve markaların ihtiyacı olan her şey</h2><div class="lp-feat">${FEATURES.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></section>
<section class="lp-sec" id="fiyat"><h2>Fiyatlar</h2><p class="lp-lead" style="text-align:center;margin:0 auto 24px">Her pakette ${TRIAL_DAYS} gün ücretsiz deneme. Ödeme havale ile, faturalı.</p><div class="lp-price">${Object.entries(PLANS).map(([k, p]) => `<div class="${k === 'business' ? 'pick' : ''}">${k === 'business' ? '<span class="lp-tag">Önerimiz</span>' : ''}<h3>${esc(p.name)}</h3>
<p class="lp-amount">${esc(prices[p.code] || 'Fiyat için yazın')}</p><ul>${feat(p).map(x => `<li>${esc(x)}</li>`).join('')}</ul><a class="btn ${k === 'business' ? 'gold' : 'ghost'}" href="/kayit">Ücretsiz başla</a></div>`).join('')}</div>
<div class="lp-extras"><h3>Eklentiler</h3>${Object.values(EXTRAS).map(e => `<p><strong>${esc(e.name)}</strong> · ${esc(prices[e.code] || '')}</p>`).join('')}</div></section>
<section class="lp-sec lp-alt" id="sss"><h2>Sık sorulanlar</h2><div class="lp-faq">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
<section class="lp-cta"><img src="/gorsel/sabah.webp" alt="" loading="lazy"><h2>İlk ayınızı bugün planlayın.</h2><a class="btn gold lp-big" href="/kayit">${TRIAL_DAYS} gün ücretsiz dene</a></section>
<footer class="lp-foot"><span>Arvela Digital &amp; AI · Ek. Büyüt. Yelken aç.</span><span><a href="/gizlilik">Aydınlatma metni</a> · <a href="mailto:hello@arveladigital.com">hello@arveladigital.com</a></span></footer></body></html>`;
}


export function register() { setAnonHome(landing); }
