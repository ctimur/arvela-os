// Arvela Social — sayfa rehberi (social 0.9): her sayfada "Bu sayfa nasıl kullanılır" penceresi ve sürekli "Sıradaki adım" yönlendirmesi.
// Saf modül (veritabanısız): sayfa anahtarı, rehber metinleri ve marka durumundan sıradaki adımı hesaplama. Test: tests/social_guide.test.mjs

import { missingText } from './setup-core.mjs';

// Ajans süreci: rehberde "Büyük resim" olarak gösterilir
export const FLOW = [
  ['🧩', 'Marka kurulumu', 'İşletme, müşteriler, logo ve en az 3 marka fotoğrafı (zorunlu)', '/marka-kurulum'],
  ['🧬', 'Marka DNA', 'Müşteriyle dinamik görüşme; ses, kitle, değerler', '/dna'],
  ['📊', 'Rapor', 'SWOT, rakip, KPI ve 90 günlük yol haritası; siz onaylarsınız', '/strateji'],
  ['🎯', 'Strateji', 'Hedef, taktik, içerik karışımı; siz onaylarsınız', '/strateji'],
  ['🎨', 'Tasarım teması', 'Üç tema arasından birini seçersiniz', '/moodboard'],
  ['🗓️', 'İçerik planı', 'Aylık takvim ve metinler taslak olarak gelir', '/ajans'],
  ['🖼️', 'Görsel stüdyosu', 'Gerçekçi AI görseli + otomatik kalite kontrolü; istem + zip ya da Canva', '/istem'],
  ['✅', 'Onay', 'Taslakları onaya gönderin; müşteri bağlantıdan onaylar', '/onaylar'],
  ['📣', 'Yayın ve ölçüm', 'Bağlı kanallarda otomatik paylaşım, etkileşimden içgörü', '/analitik'],
];

// e: emoji, t: başlık, d: sayfa ne işe yarar (maddeler: guide-steps.mjs), tip: ipucu, n: [varsayılan sonraki sayfa, etiket], flow: büyük resmi göster, agency: yalnız yöneticiye anlamlı
export const GUIDES = {
  bugun: { e: '☀️', t: 'Bugün', d: 'Güne buradan başlayın: sıradaki gönderi, sizi bekleyen iş ve gönderilerinizin hangi aşamada olduğu.', flow: true,
    tip: 'Bu bölüm her sayfada yalnız ilk girişte açık gelir; üstteki "?" düğmesi yeniden açar.', n: ['/takvim', 'Takvimi aç'] },
  baslangic: { e: '🗺️', t: 'Yol haritası', d: 'Markanızın sosyal medya yolculuğu baştan sona: hangi aşamadasınız, sırada ne var. Sosyal medya bilgisi gerekmez.', flow: true, n: ['/marka-kurulum', 'Marka kurulumu'] },
  'marka-kurulum': { e: '🧩', t: 'Marka kurulumu', d: 'Markanızı birkaç kısa adımda tanıtırsınız: işletmeniz, müşterileriniz, logonuz, marka fotoğraflarınız, konuşma tarzınız ve hesaplarınız.',
    tip: 'Fotoğraflarınız müşteride mi? Marka DNA sayfasındaki müşteri bağlantısından logo ve fotoğrafları müşteri kendisi yükleyebilir.', n: ['/baslangic', 'Yol haritası'] },
  sozluk: { e: '📖', t: 'Sözlük', d: 'Ekranlarda geçen sosyal medya ve ajans terimlerinin sade açıklamaları.', n: ['/baslangic', 'Yol haritası'] },
  ajans: { e: '🏢', t: 'Ajans merkezi', d: 'Seçili markanın tüm ajans sürecini tek ekranda yönetirsiniz: süreç hattı, sıradaki adım, ajan işleri, otomatik pilot.', flow: true, agency: true,
    tip: 'Birden çok marka varsa en alttaki "Tüm markalar" tablosu her markanın sıradaki işini gösterir.', n: ['/dna', 'Marka DNA'] },
  kurulum: { e: '🛠️', t: 'Kurulum durumu', d: 'Yapay zekâ, görsel üretimi, kanallar ve eklentilerden hangilerinin etkin olduğunu gösterir.', agency: true, n: ['/ajans', 'Ajans merkezine dön'] },
  dna: { e: '🧬', t: 'Marka DNA', d: 'Marka Analisti cevaplara göre derinleşen 8–18 soruluk bir görüşme yapar ve markanın DNA profilini çıkarır. Rapor, strateji ve tüm içerikler bu profile dayanır.', agency: true,
    tip: 'En az 8 cevap önerilir; 3 cevapla da profil çıkarılabilir ama daha yüzeysel olur.', n: ['/strateji', 'Rapor ve strateji'] },
  strateji: { e: '🎯', t: 'Rapor ve strateji', d: 'Strateji Direktörü önce rapor ve yol haritasını, onaylı rapordan da dijital stratejiyi yazar. Etkileşim içgörüsü paylaşım verisinden çıkar.', agency: true,
    tip: '"Ajana not ekle" ile örneğin "reklam bütçesi yok, kış kampanyasını öne çıkar" gibi yönlendirme verebilirsiniz.', n: ['/moodboard', 'Tasarım temaları'] },
  belge: { e: '📄', t: 'Ajan belgesi', d: 'Bir ajanın hazırladığı rapor, strateji, tema, istem paketi ya da içgörü belgesi.', agency: true,
    tip: 'En alttaki yıldızlarla ajanı puanlayın; puanlar haftalık gelişim turunda kullanılır.', n: ['/ajans', 'Ajans merkezi'] },
  is: { e: '⚙️', t: 'Ajan işi', d: 'Bir ajanın yürüttüğü işin durumu. Çalışırken sayfa kendiliğinden yenilenir.', agency: true, n: ['/ajans', 'Ajans merkezi'] },
  moodboard: { e: '🎨', t: 'Görsel tarz (tasarım temaları)', d: 'Sanat Yönetmeni DNA ve stratejiye göre üç görsel çizgi önerir: palet, tipografi, fotoğraf dili ve görsel istemleri.', agency: true, n: ['/ajans', 'Aylık planı hazırlat'] },
  istem: { e: '🪄', t: 'Görsel stüdyosu', d: 'Görselsiz gönderiler için gerçek fotoğraf gibi görseller üretilir. Her görseli yapay zekâ editörü kontrol eder: bozuk el, uydurma yazı ya da değişmiş ürün varsa düzeltip bir kez daha üretir.', agency: true,
    tip: 'Tek bir gönderinin görselini gönderi sayfasındaki "Görsel üret" ya da "Şablondan görsel üret" ile de hazırlayabilirsiniz.', n: ['/studyo', 'Taslakları onaya gönder'] },
  urunler: { e: '🛍️', t: 'Ürün kataloğu', d: 'Markanın web sitesindeki ürünleri (WooCommerce, Shopify ya da site haritası) tarar. Ajanlar gerçek ürünleri ve fotoğraflarını içeriklerde kullanır.', agency: true, n: ['/ajans', 'Ajans merkezi'] },
  ajanlar: { e: '🤖', t: 'Ajanlar', d: 'Yedi yapay zekâ ajanının sağlık puanı, işleri, dersleri ve çalışma notları.', agency: true, n: ['/ajans', 'Ajans merkezi'] },
  gorevler: { e: '📋', t: 'Görevler', d: 'Ekibinizin yapacağı işler: kim, neyi, ne zamana kadar. Müşteriniz ve onaylayıcılar görevleri görmez.', tip: 'Her sayfada Ctrl + G yeni görev açar; görev bulunduğunuz sayfaya bağlanır.', n: ['/takvim', 'Takvime bak'] },
  gorev: { e: '✅', t: 'Görev', d: 'Bir işin durumu, tarihi, adımları ve konuşmaları bu sayfada.', tip: 'Bitirince "Tamamlandı"ya basın; görevi veren kişiye e-posta gider.', n: ['/gorevler', 'Görevlere dön'] },
  takvim: { e: '🗓️', t: 'Takvim', d: 'Ayın gönderileri fotoğraflarıyla. Hangi gün ne çıkacak, bir bakışta görünür.', flow: false,
    tip: 'Telefonda gün değiştirmek için gönderiye dokunup paylaşım zamanını seçin.', n: ['/studyo', 'Stüdyo'] },
  studyo: { e: '🎨', t: 'Stüdyo', d: 'Gönderiler burada hazırlanır: yeni konu yazın, taslakları tamamlayın, onaya gönderin.',
    tip: 'Tek tek uğraşmak istemezseniz ayın planını hazırlatın; taslaklar buraya gelir.', n: ['/onaylar', 'Onay bekleyenler'] },
  onaylar: { e: '✅', t: 'Onay', d: 'Yayına çıkmadan önceki son bakış. Onaylanan gönderi zamanı gelince yayınlanır ya da size hatırlatılır.',
    n: ['/takvim', 'Takvim'] },
  markam: { e: '🏷️', t: 'Marka duvarı', d: 'Markanızın fotoğrafları, renkleri ve sesi tek duvarda. Gönderiler bunlarla hazırlanır.', n: ['/studyo', 'Stüdyo'] },
  gonderiler: { e: '📝', t: 'Tüm gönderiler', d: 'Markanın tüm gönderileri liste halinde. Duruma göre süzülür ve toplu işlem yapılır.',
    tip: 'Onaya gönderilen gönderiler müşteri onay bağlantısında da görünür.', n: ['/takvim', 'Takvim'] },
  'gonderi-yeni': { e: '➕', t: 'Yeni gönderi', d: 'Yeni bir gönderi taslağı açar.', n: ['/takvim', 'Takvim'] },
  gonderi: { e: '✍️', t: 'Gönderi', d: 'Bir gönderinin metni, görseli, zamanı ve onayı burada tamamlanır.',
    tip: 'Tekrar, ilk yorum ve biçim gibi seyrek kullanılanlar "Diğer ayarlar" altındadır.', n: ['/studyo', 'Stüdyo'] },
  paylas: { e: '📲', t: 'Paylaşım sayfası', d: 'Elle paylaşılacak gönderiler için telefona uygun üç adımlı ekran.', n: ['/', 'Bugün'] },
  sablon: { e: '🖌️', t: 'Şablondan görsel', d: 'Marka renkleri, yazı tipi ve logosuyla hazır şablonlardan gönderi görseli üretir.', n: ['/gonderiler', 'Gönderiler'] },
  markalar: { e: '🏷️', t: 'Tüm markalar', d: 'Bütün markalarınızın durumu tek ekranda: paylaşılamayan gönderi, kopan hesap, geciken iş, bekleyen onay ve önümüzdeki 14 gün.', tip: 'En acil marka en başta durur. Düğmeye basınca o markaya geçer ve işin ekranı açılır.', n: ['/onaylar?marka=hepsi', 'Bütün onaylar'] },
  ara: { e: '🔎', t: 'Ara', d: 'Gönderi, marka ve sayfaları tek kutudan bulursunuz.', tip: 'Her sayfada Ctrl + K arama kutusunu açar.', n: ['/', 'Bugün'] },
  marka: { e: '🏷️', t: 'Marka kartı', d: 'Markanın temel bilgileri, ses tonu, görsel kimliği, hesapları, imzaları ve müşteri onay bağlantısı.',
    tip: 'Markayı tamamen silmek için sayfanın en altındaki "Markayı sil" bölümünü kullanın.', n: ['/kanallar', 'Sosyal hesaplar'] },
  kanallar: { e: '🔗', t: 'Sosyal hesaplar', d: 'Instagram, Facebook, LinkedIn, TikTok ve Pinterest hesaplarını bağlayınca onaylı gönderiler zamanı gelince otomatik paylaşılır.',
    tip: 'Kurulum gerektiren platformlar için Ajans merkezi → Kurulum durumu sayfasına bakın.', n: ['/takvim', 'Takvim'] },
  medya: { e: '🖼️', t: 'Logo ve görseller', d: 'Markanın fotoğrafları ve üretilen görselleri. Logo Marka kurulumu sayfasından değişir.', n: ['/gonderiler', 'Gönderiler'] },
  analitik: { e: '📈', t: 'Sonuçlar', d: 'Bağlı hesaplardaki paylaşımların erişim ve etkileşimi; en iyi gün, saat ve gönderiler.', n: ['/rapor', 'Aylık rapor'] },
  rapor: { e: '📑', t: 'Aylık rapor', d: 'Müşteriye sunulacak aylık sosyal medya raporu.', n: ['/analitik', 'Sonuçlar'] },
  'yapay-zeka': { e: '✨', t: 'Yapay zekâ', d: 'Gönderi düzeyindeki yapay zekâ özelliklerinin (metin seçenekleri, aylık plan, görsel) onayı ve kullanımı.', n: ['/planla', 'Aylık plan oluştur'] },
  planla: { e: '🗓️', t: 'Aylık plan', d: 'Yapay zekâ seçilen ay için gönderi takvimi ve metinleri taslak olarak hazırlar.',
    tip: 'Ajans katmanındaki markalarda İçerik Stratejisti planı DNA ve onaylı stratejiye göre yazar; Ajans merkezinden hazırlatmak daha isabetlidir.', n: ['/takvim', 'Takvim'] },
  entegrasyonlar: { e: '🧩', t: 'Entegrasyonlar', d: 'Etiketler, RSS’ten otomatik fikir, webhook ve API anahtarları.', n: ['/gelistirici', 'API belgeleri'] },
  gelistirici: { e: '👩‍💻', t: 'API belgeleri', d: 'Arvela Social API’sinin örnekli belgeleri.', n: ['/entegrasyonlar', 'Entegrasyonlar'] },
  ekip: { e: '👥', t: 'Ekip', d: 'Çalışma alanına kullanıcı davet edin ve rollerini yönetin.', n: ['/', 'Bugün'] },
  paket: { e: '💳', t: 'Paket', d: 'Abonelik paketi, eklentiler ve fatura bilgileri.', n: ['/', 'Bugün'] },
  baglantilar: { e: '☁️', t: 'Canva ve Google Drive', d: 'Gönderileri Canva’da düzenlemek ve Drive’dan görsel almak ya da Drive’a aylık içerik göndermek için bağlantılar.', agency: true, n: ['/istem', 'Görsel stüdyosu'] },
  yonetim: { e: '🛡️', t: 'Yönetim', d: 'Tüm çalışma alanları ve markalar, paketler, fiyatlar ve editör kuyruğu (yalnız platform yöneticileri).', agency: true, n: ['/ajans', 'Ajans merkezi'] },
  ayarlar: { e: '⚙️', t: 'Ayarlar', d: 'Her gün kullanmadığınız sayfalar burada toplanır: markalar, rapor ve strateji, görsel tarz, yapay zekâ, bağlantılar, ekip ve paket.', n: ['/', 'Bugün'] },
  hesabim: { e: '🙋', t: 'Hesabım', d: 'Ad, bildirim tercihleri, şifre ve iki adımlı giriş.', n: ['/', 'Bugün'] },
};

// 0.13: menü sadeleşti; seyrek kullanılan sayfalar "Ayarlar" merkezinde toplanır (sayfaların hepsi yerinde, yalnız menüden çıktı)
// [yol, emoji, başlık, açıklama, kim: all | agency (Arvela yöneticisi) | owner (hesap sahibi)]
export const SETTINGS = [
  ['Marka ve süreç', [['/markalar', '🏷️', 'Markalar', 'Tüm markalar; yeni marka ekleyin, bilgileri ve hesapları düzenleyin.', 'all'],
    ['/strateji', '📊', 'Rapor ve strateji', 'Ajansın hazırladığı rapor, yol haritası, strateji ve içgörü belgeleri.', 'agency'],
    ['/moodboard', '🎨', 'Görsel tarz', 'Tasarım temaları: palet, tipografi ve fotoğraf dili. Görsel üretimi bu dile uyar.', 'agency'],
    ['/rapor', '🧾', 'Aylık rapor', 'Ayın paylaşım ve etkileşim özeti; yazdırılabilir.', 'all']]],
  ['Yapay zekâ', [['/yapay-zeka', '🤖', 'Yapay zekâ', 'Veri işleme onayı, bu ayki kullanım ve son işler.', 'all'],
    ['/ajanlar', '🧑‍💼', 'Ajanlar', 'Yapay zekâ çalışanları, puanları, dersleri ve kendini geliştirme.', 'agency']]],
  ['Bağlantılar', [['/baglantilar', '☁️', 'Canva ve Drive', 'Tasarımı Canva’da düzenleyin, Drive’dan görsel alın.', 'agency'],
    ['/entegrasyonlar', '🔌', 'Entegrasyonlar', 'Etiketler, RSS, webhook ve API.', 'all']]],
  ['Hesap', [['/ekip', '👥', 'Ekip', 'Ekip arkadaşları ve rolleri.', 'owner'], ['/paket', '💳', 'Paket', 'Paketiniz, sınırlar ve ödeme.', 'owner'],
    ['/hesabim', '🙋', 'Hesabım', 'Ad, bildirimler, şifre ve iki adımlı giriş.', 'all'], ['/sozluk', '📖', 'Sözlük', 'Sosyal medya terimleri, sade Türkçe ile.', 'all']]],
];
export const settingsFor = ({ admin = false, owner = false } = {}) => SETTINGS.map(([g, items]) => [g, items.filter(i => i[4] === 'all' || (i[4] === 'agency' && admin) || (i[4] === 'owner' && owner))]).filter(([, items]) => items.length);
export const SETTINGS_PATHS = new Set(SETTINGS.flatMap(([, items]) => items.map(i => i[0])));

// URL yolundan rehber anahtarı
export function guideKey(path) {
  const p = String(path || '/').replace(/\/+$/, '') || '/';
  if (p === '/') return 'bugun';
  if (/\.\w+$|\/indir$/.test(p) || /^\/(medya|urun-gorsel|yonetim\/medya)\/\d+/.test(p)) return null; // dosya ve görsel yanıtları
  if (p === '/ajans/kurulum') return 'kurulum';
  if (/^\/ajans\/is\/\d+/.test(p)) return 'is';
  if (/^\/belge\/\d+/.test(p)) return 'belge';
  if (/^\/gorev\/(\d+|yeni)/.test(p)) return 'gorev';
  if (p === '/gonderi/yeni') return 'gonderi-yeni';
  if (/^\/gonderi\/\d+\/paylas$/.test(p)) return 'paylas';
  if (/^\/gonderi\/\d+\/sablon$/.test(p)) return 'sablon';
  if (/^\/gonderi\/\d+/.test(p)) return 'gonderi';
  if (/^\/markalar\/\d+/.test(p)) return 'marka';
  if (/^\/yonetim/.test(p)) return 'yonetim';
  const k = p.slice(1).split('/')[0];
  return GUIDES[k] ? k : null;
}

// Marka durumundan sıradaki adım: { e, text, href, label, done }
// s: brandState(...) + { drafts, voiceOk, accounts, connected, consent, posts, brandId }
export function flowNext(s, { admin = false } = {}) {
  const docSt = (d) => !d ? 'yok' : d.status === 'onaylandi' ? 'tamam' : 'bekliyor';
  const n = (x) => Number(x || 0);
  if (s.setup && !s.setup.ready) return { e: '🧩', text: `Önce marka kurulumunu tamamlayın: ${missingText(s.setup)} eksik. Paylaşım hazırlığı bundan sonra açılır.`, href: '/marka-kurulum', label: 'Kuruluma devam', short: 'marka kurulumunu tamamlayın' };
  if (admin) {
    if (s.dna !== 'tamam') return { e: '🧬', text: s.dna === 'devam' ? 'Marka DNA görüşmesine devam edin ya da profili çıkarın.' : 'Marka DNA görüşmesini başlatın ya da müşteriye bağlantı gönderin.', href: '/dna', label: 'Marka DNA', short: 'Marka DNA görüşmesi' };
    for (const [k, name, page] of [['rapor', 'Rapor ve yol haritası', '/strateji'], ['strateji', 'Dijital strateji', '/strateji'], ['moodboard', 'Tasarım temaları', '/moodboard']]) {
      const st = docSt(s[k]);
      if (st === 'yok') return { e: k === 'moodboard' ? '🎨' : '📊', text: `${name} henüz yok. Ajana hazırlatın.`, href: page, label: 'Hazırlat', short: `${name} hazırlansın` };
      if (st !== 'tamam') return { e: '👀', text: k === 'moodboard' ? 'Tasarım temaları hazır. Birini seçin.' : `${name} onayınızı bekliyor. İnceleyip onaylayın ya da düzeltme isteyin.`, href: `/belge/${s[k].id}`, label: 'İncele', short: `${name} onayınızda` };
    }
    if (!n(s.monthPosts)) return { e: '🗓️', text: 'Bu ayın içerik planı yok. İçerik Stratejistine hazırlatın.', href: '/ajans#isler', label: 'Plan hazırlat', short: 'aylık planı hazırlatın' };
  } else {
    if (s.voiceOk === false) return { e: '🏷️', text: 'Marka sesini tanımlayın: ne sattığınızı ve hedef kitlenizi yazın.', href: `/markalar/${s.brandId}`, label: 'Marka kartı' };
    if (!n(s.accounts)) return { e: '🔗', text: 'Paylaşım yapacağınız sosyal hesapları ekleyin ya da bağlayın.', href: '/kanallar', label: 'Hesap ekle' };
    if (!n(s.posts)) return { e: '🗓️', text: 'İlk gönderinizi planlayın ya da yapay zekâya aylık plan yazdırın.', href: s.consent ? '/planla' : '/yapay-zeka', label: s.consent ? 'Aylık plan' : 'Yapay zekâyı aç' };
  }
  if (n(s.needMedia)) return { e: '🖼️', text: `${n(s.needMedia)} gönderi görsel bekliyor.`, href: admin ? '/istem' : '/studyo', label: admin ? 'Görsel üret' : 'Stüdyo' };
  if (n(s.drafts)) return { e: '📝', text: `${n(s.drafts)} taslak gönderi var. Gözden geçirip ${s.approvals === false ? 'onaylayın' : 'onaya gönderin'}.`, href: '/studyo', label: 'Taslaklar', short: `${n(s.drafts)} taslağı tamamlayın` };
  if (n(s.approvedWaiting)) return { e: '⏳', text: `${n(s.approvedWaiting)} gönderi onay bekliyor. Onaylayın ya da müşteriye onay bağlantısı gönderin.`, href: '/onaylar', label: 'Onay bekleyenler', short: `${n(s.approvedWaiting)} gönderi onay bekliyor` };
  if (n(s.approvedUpcoming) && !n(s.connected) && !n(s.accounts)) return { e: '🔗', text: 'Onaylı gönderiler var ama bağlı hesap yok. Hesapları bağlayın ya da paylaşım günü elle paylaşın.', href: '/kanallar', label: 'Hesap bağla' };
  if (admin && n(s.metricsCount) && !(s.insightAgeDays != null && s.insightAgeDays <= 14)) return { e: '📈', text: 'Ölçülmüş paylaşımlar var. Etkileşim içgörüsü çıkarıp stratejiye geri besleyin.', href: '/strateji', label: 'İçgörü' };
  if (admin && !n(s.nextMonthPosts) && s.day >= 20) return { e: '🗓️', text: 'Gelecek ayın planı henüz yok. Hazırlatın.', href: '/ajans?ay=gelecek#isler', label: 'Plan hazırlat', short: 'aylık planı hazırlatın' };
  if (n(s.approvedUpcoming) && !n(s.connected)) return { e: '🎉', text: 'Onaylı gönderiler hazır. Paylaşım günü Bugün sayfasında hatırlatılır; Paylaşım sayfasından elle paylaşırsınız.', href: '/', label: 'Bugün', done: true };
  return { e: '🎉', text: 'Her şey yolunda. Takvimi takip edin; paylaşımlar zamanı gelince yayına çıkar.', href: '/takvim', label: 'Takvim', done: true };
}
