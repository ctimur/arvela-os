# Görev: Arvela OS UI/UX incelemesi, revizyon önerileri ve yeni tema

Bu dosya Arvela projesinde başlatılacak çalışmanın tam talimatıdır. Başlatmak için:
"`.claude/gorevler/ui-ux-revizyon.md` görevini yürüt."

## Amaç
Arvela OS'in tüm arayüzünü (yönetim paneli, müşteri portalı, Arvela Social, arveladigital.com sitesi) incelemek;
ayrıntılı tasarım revizyonları çıkarmak ve Atlas ailesinden olmayan en az bir **yeni tema** önermek ve uygulamak.
Hedef: beğenilen tasarımlara alışkın birine bile "farklı bir anlayış" hissi veren, modern, işlevsel, dikkat çekici arayüz.

## Sabitler
- Marka kılavuzu: Gold `#B08433`, Champagne `#E2BE7A`, Ink `#141A22`, Night `#0B0D12`, Paper `#F7F4EE`; Poppins başlık, Inter metin.
- Mevcut temalar (Atlas vb.) bozulmaz; yeni tasarım `app/themes.js`'e yeni kayıt olarak eklenir, Ayarlar → Tema'dan seçilir.
- Açık/koyu mod, mobilde soldan açılan çekmece (alt çubuk yok), tablo görünümleri ve filtreler korunur.
- Mobil: Yönetici ve yetkili çalışan tüm iş/proje detayına erişip düzenleyebilmeli; 360 px'de taşma yok.
- Türkçe + İngilizce (`app/i18n-en.json`). Kurallar: `CLAUDE.md`.

## Kullanılacak skill'ler
- `ui-ux-pro-max` — `--design-system` ile yön araştırması, `--domain ux` ile erişilebilirlik/etkileşim kuralları, "Pre-delivery checklist".
- `gstack-review` — PR öncesi inceleme.
- `arvela-marka` — her adımdan önce; palet ve font buradan.
- `frontend-design` ve `design-taste-frontend` — yeni tema yönleri için estetik yön ve sanat yönetimi.
- `hallmark` — bulgular ve yeni tema için "yapay zekâ yapmış gibi" kalıplarını ayıklama.
- `webapp-testing` — 1440 px / 360 px, açık/koyu ekran görüntüleri (önce/sonra).
- `brainstorming` → `writing-plans` — tema yönlerini kullanıcıyla seçme ve uygulama planı.
- `verification-before-completion` — teslimden önce görüntülerle doğrulama.

## Adımlar
1. **Envanter:** `app/server.js` (temel CSS değişkenleri, `layout`), `app/ext-look.js` (Atlas: menü, üst çubuk, çekmece, mod), `app/themes.js`,
   `app/social/ui.mjs`, `app/web/style.mjs` + `pages.mjs` + `content.mjs`. Ekranları listele: panel, Bugün, müşteriler, projeler, görevler,
   onaylar, katalog, teklif/fatura, CRM, randevu, Forge, ayarlar, müşteri portalı, e-posta doğrulamalı karar sayfası, Social, site.
2. **Görsel inceleme:** yerelde demo veriyle çalıştır (`app/demo.json`, README → Yerelde çalıştırma), 1440 px ve 360 px'de, açık ve koyu modda
   her ana ekranın ekran görüntüsünü al. Çalıştırılamazsa koddan inceleme yap ve bunu raporda belirt.
3. **Bulgular:** her ekran için önem sırasıyla (Kritik / Yüksek / Orta / Düşük): sorun, kanıt (dosya:satır veya görüntü),
   önerilen düzeltme, etki. Başlıklar: görsel hiyerarşi, tipografi ölçeği, renk ve kontrast (WCAG 2.2 AA), boşluk ritmi,
   bileşen tutarlılığı, form ve veri girişi kolaylığı, tablo/filtre kullanımı, boş/yükleniyor/hata durumları,
   gezinme ve bilgi mimarisi, mobil dokunma hedefleri (≥ 44 px), hareket ve geçişler, i18n taşmaları.
4. **Yeni tema yönleri:** marka kılavuzu sabit kalarak 3 farklı yön (Atlas ailesinden değil), her biri için ad, fikir, düzen,
   tipografi ölçeği, renk kullanımı, bileşen dili ve hangi ekranda nasıl göründüğü. Kullanıcıya seçtir.
5. **Uygulama:** seçilen yönü `app/themes.js`'e yeni tema olarak ekle (ayar seçenekleriyle); gereken temel bileşen düzeltmelerini
   mevcut temaları bozmadan yap. `VERSION` artır, `tests/themes.test.mjs` ve ilgili testleri güncelle.
6. **Rapor:** revizyon raporunu doküman olarak yayınla; ekran görüntüleri önce/sonra.
7. **Teslim:** `feature/tema-<ad>` dalı → `gstack-review` → PR (açıklamada rapor özeti ve görüntüler) → Forge'da Yönetici onayı.
   Küçük, mantıklı parçalara böl: (a) erişilebilirlik ve hata düzeltmeleri, (b) yeni tema.

## Teslim edilenler
- Ayrıntılı UI/UX revizyon raporu (önceliklendirilmiş).
- 3 yeni tema yönü ve seçilenin uygulanmış hali (Ayarlar → Tema).
- Forge'da onay bekleyen PR('lar).
