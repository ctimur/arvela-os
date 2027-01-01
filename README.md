# Arvela OS

Arvela Digital & AI ajansının işletim sistemi: müşteri portalı, roller, hizmet kataloğu, projeler, görevler, onaylar ve müşteri siteleri.

Canlı: https://os.arveladigital.com

## Yapı

| Yol | Ne |
|---|---|
| `app/server.js` | HTTP sunucusu, şema, giriş/oturum, panel, müşteriler, projeler, görevler, onaylar, katalog, ekip, portal |
| `app/ext-sites.js` | Siteler modülü (hosting / SSL / WordPress durumu) ve ilk içe aktarım |
| `app/ext-gorev.js`, `app/gorev-kural.js`, `app/gorev-ui.js` | Görevler (0.42): liste, pano, takvim; Ctrl + G ile her sayfadan ekleme, birden çok sorumlu ve izleyen, dosya, erteleme, bekleme nedeni, toplu işlem, geçmiş, gecikme bildirimi ve isteğe bağlı sabah özeti |
| `app/ext-gorev-plan.js` | Tekrarlayan görevler ve görev şablonları (0.43): `task_series` sıradaki görevi beş dakikalık zamanlayıcıyla açar (haftalık 2, aylık 7 gün önce; günlük işte öncekisi bitmeden açılmaz), `task_templates` hazır iş listelerini müşteri ya da projeye tarihleriyle ekler |
| `app/ext-puan.js` | Memnuniyet puanı (0.44): proje "Tamamlandı" olunca müşteriden bir kez 1-5 puan ve isteğe bağlı yorum istenir; portalda ya da giriş yapmadan karar bağlantısında verilir. Müşteriye kendiliğinden e-posta gitmez |
| `app/ext-hatirlat.js` | Tek dokunuşla WhatsApp hatırlatması (0.45): bekleyen karar, geciken fatura, görev ve puan için hazır metinle kişinin kendi WhatsApp'ı açılır, son hatırlatma tarihi yazılır. Kendiliğinden mesaj gitmez |
| `app/yz-motor.js`, `app/ext-ai.js` | Ortak yapay zekâ katmanı (0.48): Claude'a doğrudan bağlantı (anahtar yoksa n8n), Claude yanıt vermezse maskelenmiş metinle OpenAI, her çağrının maliyeti (`ai_usage`), aylık üst sınır (`ai.limit_usd`, varsayılan 10 $; en kötü durum tutarı çağrıdan önce ayrılır) ve kişi başına günde 30 iş. Metin üreten yeni işler `motor.ayir` + `motor.calistir` kullanır |
| `app/eposta.js`, `app/eposta-gorsel/` | E-posta tasarımları (0.52): Ufuk (genel), Galeri (Arvela Social), İki Yaka (karar), Seyir (aylık özet), Yelken (puan). Etkileşim CSS iledir; Gmail ve Outlook aynı seçenekleri bağlantı olarak görür. n8n gövdeyi 20.000 karakterde kestiği için metinler kısaltılır. E-postadaki `?s=` yalnız sayfadaki seçimi hazırlar, karar yazmaz |
| `app/ext-ozet.js` | Aylık müşteri özeti (0.50): `/ozetler`; ayın ilk 5 günü taslaklar hazırlanır (`client_reports`), ekip düzeltip portala koyar, müşteri `/portal/ozet/:id` ya da karar bağlantısında görür |
| `app/ext-takvim.js` | Google Takvim eşitlemesi (0.51): `/takvim`; kişi kendi Google hesabını bağlar, yalnız sistemin açtığı “Arvela OS” takvimine erişilir (`calendar.app.created`). Tarihli açık görevler oraya yazılır, orada taşınan görevin tarihi değişir, eklenen iş görev olur; 5 dakikada bir. İzin anahtarı şifreli durur (`takvim_bagla`). `SOCIAL_GOOGLE_CLIENT_ID/SECRET` ister; yönlendirme adresi `/takvim/donus` |
| `app/ext-meta-form.js` | Instagram/Facebook hazır form başvuruları (0.59): `/ayarlar/meta-form`; Yönetici Facebook’a bir kez bağlanır, sayfanın formları 5 dakikada bir okunur, her başvuru `/satis`’a aday olur ve bağlayan Yöneticiye e-posta gider. Sayfa anahtarı şifreli durur (`meta_form`), `meta_form_basvuru` yalnız kayıt numarasını tutar. Başvuru bilgisi yapay zekâya verilmez (KVKK metni). `META_APP_ID/SECRET` ister; yönlendirme adresi `/ayarlar/meta-form/donus` |
| `app/ext-toplanti.js` | Toplantı notundan görev (0.49): `/toplanti`; not `meeting_notes` tablosunda, müşteri/yetkili/ekip adları her zaman gizlenip gönderilir, öneriler ekip onaylayınca görev olur |
| `app/ext-sure.js` | Görevde sayaç ve elle süre (0.47, `task_time`; kişi başına tek açık sayaç, en çok 12 saat, görev bitince durur) ve `/karlilik`: müşteri başına gelir, ekip süresi, freelancer ve kalan (yalnız Yönetici). Saat maliyeti `/ekip`'te girilir, kayda o günkü değeriyle yazılır |
| `app/ext-uygulama.js`, `app/web-push.js` | Telefona kurulum ve anlık bildirim (0.46): `/uygulama`, `/sw.js` (yalnız bildirim; sayfa önbelleği yok), oturuma bağlı abonelik (`push_abone`), paketsiz Web Push (RFC 8291/8292; anahtar ilk kullanımda üretilir, `push_anahtar`) |
| `app/ext-marka.js` | Portalda müşterinin logosu (1 MB) ve kapak fotoğrafı (4 MB): PNG, JPG, WebP; tür içerikten denetlenir, görseli yalnız o müşteri ve ekip görür |
| `app/ext-gelisme.js` | Proje gelişmeleri (0.55): projede yapılan her iş için tek satır (`project_updates`). Projeye GitHub deposu bağlanırsa (`sahip/depo` ya da `sahip/depo#kelime`) ana dala giren her değişiklik 15 dakikada bir okunur; `FORGE_GITHUB_TOKEN`'ın o depoyu okuma izni gerekir. Yalnız ekip görür, bildirim gitmez |
| `app/ext-rehber.js`, `app/boyut.js` | Her sayfadaki “Bu sayfada ne yapabilirsin?” bölümünün maddeleri (giriş cümlesi `ext-guide.js`) ve kişisel Kompakt / Normal / Geniş seçimi |
| `app/ext-ufuk.js`, `app/ufuk-css.js`, `app/ufuk/` | Ufuk teması (0.41): altı başlıklı menü, Bugün, iş rotası, bölüm grafikleri, müşteri portalı; Pexels lisanslı fotoğraflar. Koyu ve açık görünüm (0.53): renkler yalnız `ufuk-css.js` başındaki `ACIK` ve `KOYU` değişken takımlarında durur, kurallara sabit renk yazılmaz. Ayarlar → Tema’dan seçilir; açılış görünümü orada, kişisel seçim hesap menüsünde |
| `app/seed-catalog.json` | Hizmet kataloğu: 8 kategori, 104 modül (ilk açılışta yüklenir) |
| `app/import-sites.json` | Hostinger'dan aktarılan 25 müşteri, 29 site (ilk açılışta yüklenir) |
| `deploy/docker-compose.yml` | KVM 1'deki üretim projesi (gizli değerler hariç) |
| `deploy/rechunk.py` | Kaynak dosyaları Hostinger'ın 8.192 karakterlik compose sınırına sığan parçalara böler |

Bağımlılık: yalnızca `pg`. Node 22, PostgreSQL 16.

## Arvela Social · Ajans katmanı (social 0.6)

`app/social/` ayrı servistir (social.arveladigital.com, port 3100, `social` veritabanı). Yöneticiler (`SOCIAL_ADMIN_EMAILS`) için ajans katmanı:

| Ekran | Ne |
|---|---|
| `/ajans` | Ajans merkezi: süreç ve ekip sağlığı halkaları, süreç hattı (DNA → rapor → strateji → tema → plan → üretim → yayın → ölçüm), ajan aktivitesi, içerik karışımı, yaklaşan gönderiler, otomatik pilot |
| `/ajans/kurulum` | Kurulum durumu: hangi yapay zekâ, kanal ve eklenti etkin; eksikler için GitHub sır adları ve dönüş adresleri |
| `/dna`, `/d/<bağlantı>` | Marka DNA: önceki cevaplara göre soru üreten görüşme; müşteri hesap açmadan bağlantıdan cevaplar |
| `/strateji`, `/belge/<id>` | Rapor ve 90 günlük yol haritası, dijital strateji, etkileşim içgörüsü; onay / düzeltme (ajan yeni sürüm yazar) |
| `/moodboard` | 3 tasarım teması (palet, tipografi, fotoğraf stili, istemler); seçilen tema marka renklerine işlenir |
| `/istem` | Harici motorlar için istem paketi (.txt/.json), dahili görsel üretimi, zip yükleme (`P<id>-1.png` gönderiye eklenir) |
| `/ajanlar` | Yedi yapay zekâ ajanı: öz değerlendirme, yönetici puanı, dersler, haftalık kendini geliştirme (çalışma notu sürümleri) |
| `/baglantilar` | Canva (gönderiyi tasarla / geri al) ve Google Drive (klasörden içe al, ayı yedekle) |
| `/kanallar` | Tam yetkili kanallar: Instagram + Facebook, LinkedIn, TikTok (fotoğraf gönderisi), Pinterest (pano başına pin); süreli anahtarlar otomatik yenilenir |
| `/analitik` | Etkileşim eğilimi, platform payı, gün × saat ısı haritası, en iyi gönderiler |

Görev bağlantısı (0.17, `baglanti.mjs`): ekip üyesi Hesabım'dan kendi anahtarını oluşturur; TaskArvela `/api/gorev-baglantisi` üzerinden yalnız onun sorumlu olduğu görevleri okur ve bitti/açık yazar. Yalnız karma saklanır (`task_keys`); şifre değişince silinir.

Arayüz (0.14, "Galeri"): menü yedi bölümdür (Bugün, Görevler, Takvim, Stüdyo, Onay, Sonuçlar, Marka; `nav.mjs`). Görünüm katmanı `galeri-css.mjs`, ortak parçalar (fotoğraf kartı, beş aşama, tek "sıradaki adım" düğmesi) `galeri.mjs`, yeni ekranlar `studio.mjs`. Tanıtım ve giriş fotoğrafları `app/social/assets/` (kaynak: `KAYNAK.txt`).

Çoklu marka ve arama (0.18, `pano-core.mjs` saf, `pano.mjs` rotalar): `/markalar` her markanın durumunu aciliyet sırasıyla gösterir (paylaşılamayan, kopan hesap, geciken, kurulum, düzeltme, onay, görselsiz, 14 günlük doluluk); Bugün'de diğer markalarda bekleyenler; `/onaylar?marka=hepsi` tüm markaların onay kuyruğu; Ctrl + K ya da `/ara` sayfa, marka ve gönderi arar. `POST /marka-sec` isteğe bağlı `to` ile yalnız `BRAND_TO` sayfalarına gider. Sayfa rehberi ilk girişte açık gelir, sonra kapalıdır. Onay kutuları `ask()`, hata bildirimleri `say()` (`client.mjs`); `data-guard` olan form kaydedilmeden çıkılırsa uyarır.

Güvenilirlik (0.19): `/sifre-unuttum` → `/sifre/<bağlantı>` tek kullanımlık, 1 saatlik şifre yenileme (yalnız karma saklanır). Onaylı gönderinin metni, etiketi, ilk yorumu, hesabı ya da zamanı değişirse taslağa, görseli değişirse onay kuyruğuna döner (`contentChanged`, `approval.mjs`). Yeniden başlatmada yarım kalan plan, görsel ve ajan işi bir kez sürdürülür (`resume.mjs`, `tries`). Ölçümler günlük saklanır (`metric_log`, `follower_log`). Kopan ya da 5 gün içinde süresi dolacak hesap için ekibe bir kez e-posta gider (`warnAccounts`). CSS, JS ve sorgusuz sayfalar gzip ile gider.

İki adımlı giriş ve küçük görseller (0.20): isteğe bağlı doğrulama uygulaması kodu (`iki-adim.mjs` rotalar, `totp.mjs` ve `qr.mjs` saf). Anahtar `SOCIAL_TOKEN_KEY` ile şifreli, 8 kurtarma kodu karma saklanır; giriş, davet ve şifre yenileme aynı kapıdan (`signIn`) geçer. Telefonunu kaybeden: kurtarma kodu → Ekip'te hesap sahibi → Yönetim'de platform yöneticisi → `/kopru/yonetici`. `/medya/:id?k=1` 640 piksellik önizleme verir (`media.thumb`); yoksa asıl görsel gider ve düzenleme yetkisi olanın tarayıcısı küçüğünü bir kez üretir. Onay ekranları ve paylaşım hep asıl görseli kullanır.

Görevler (0.15): ekip içi iş takibi (`tasks-core.mjs` kurallar, `tasks-data.mjs` sorgular, `tasks-view.mjs` ekran, `tasks.mjs` rotalar ve e-postalar). Hesap sahibi hepsini, editör kendisine atanan/verdiği/izlediği görevi görür; onaylayıcı (müşteri) görmez. Görev, eklendiği sayfaya sunucuda çözülen adresle bağlanır. Hatırlatma ve gecikme bir kez, günlük özet 08.30'dan sonra günde bir kez gider (`startReminders`). Sayfa rehberi metinleri `guide-steps.mjs`; görünüm boyutu (Kompakt/Normal/Geniş) kişiye özeldir (`users.ui_size`).

Çekirdek mantık `agents-core.mjs`'te (veritabanısız, `tests/social_agency.test.mjs`). Otomatik pilot `SOCIAL_AUTOPILOT_MIN` (varsayılan 30) dakikada bir çalışır, insan onayı gereken yerde durur. Derin işler (rapor, strateji, DNA profili) `SOCIAL_AI_MODEL_DEEP` (varsayılan `claude-opus-5-5`), diğerleri `SOCIAL_AI_MODEL` ile koşar. Canva/Drive için GitHub sırları: `SOCIAL_CANVA_CLIENT_ID/SECRET`, `SOCIAL_GOOGLE_CLIENT_ID/SECRET`; yönlendirme adresleri `https://social.arveladigital.com/baglantilar/canva/donus` ve `/baglantilar/google/donus`. TikTok için `TIKTOK_CLIENT_KEY/SECRET` (Content Posting API, alan adı doğrulaması), Pinterest için `PINTEREST_APP_ID/SECRET`; dönüş adresleri `/kanallar/tiktok/donus` ve `/kanallar/pinterest/donus`. Grafikler `viz.mjs`'te sunucuda SVG olarak çizilir (bağımlılıksız, `tests/social_viz.test.mjs`).

## Roller

- **Yönetici:** her şey; fiyatlar, ekip, işlem kayıtları.
- **Çalışan:** müşteri, site, proje, görev, onay; fiyat ve ekip yok.
- **Freelancer:** yalnızca kendisine atanan görevler.
- **Müşteri:** yalnızca kendi hizmetleri, siteleri, projeleri ve onayları.

## Yerelde çalıştırma

```sh
cd app
npm install
DATABASE_URL=postgres://user:pass@localhost:5432/arvela SETUP_TOKEN=yerel-anahtar COOKIE_SECURE=0 node server.js
```

İlk açılışta `/kurulum` sayfası `SETUP_TOKEN` ile ilk yönetici hesabını açar; hesap açıldıktan sonra kapanır.

## Yayın

Sunucu: Hostinger KVM 1, Ubuntu 24.04 + Docker + Traefik (Let's Encrypt).

`main` dalına `app/` ya da `deploy/` altında bir değişiklik gönderildiğinde **Yayına al** iş akışı (`.github/workflows/deploy.yml`) çalışır:

1. JavaScript ve JSON dosyalarını kontrol eder, parçaların sınıra sığdığını doğrular.
2. `deploy/deploy.py` değişen parçaları `arvela-src-NN` projelerine yazar, `arvela-os` projesini yeni SHA-256 özetleriyle yeniden yayınlar ve `/healthz` sağlıklı dönene kadar bekler.

Gerekli GitHub ayarları (Settings → Secrets and variables → Actions, `production` ortamı):

| Ad | Tür | Ne |
|---|---|---|
| `HOSTINGER_API_TOKEN` | secret | hPanel → Profil → API'den alınan anahtar |
| `DB_PASSWORD` | secret | Sunucudaki mevcut veritabanı şifresi (değiştirmeyin; veritabanı bununla açıldı) |
| `SETUP_TOKEN` | secret | İlk kurulum anahtarı |
| `VPS_ID` | variable | `1249062` (isteğe bağlı) |

Neden parça: Hostinger Docker API'si tek compose dosyasında en fazla 8.192 karakter kabul ediyor. Kaynak dosyalar `arvela_src` diskine parça parça yazılır; `arvela-os` açılışta birleştirir ve özetleri doğrular, uyuşmazlıkta başlamaz. Sınırlar `deploy/boundaries.json`'da sabittir; bir parça büyürse oraya yeni bir sınır satırı ekleyin ve `deploy/deploy.py` içindeki `ORDER` sayısını artırın.

`arvela-src-NN` projelerini silmeyin: kaynak disk onlara bağlı.
