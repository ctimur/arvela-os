---
name: arvela-marka
description: Arvela Digital & AI marka kılavuzu (renkler, fontlar, logo, ses). Arvela OS temaları, arveladigital.com, Arvela Social/Mailing ekranları, teklif, sunum, PDF, sosyal medya görseli veya herhangi bir Arvela çıktısı tasarlanırken ya da renk/font/logo kararı verilirken kullan.
---

# Arvela marka kılavuzu

Yapı Anthropic'in `brand-guidelines` skill'inden uyarlandı (Apache 2.0); içerik Arvela'nındır. Bağlayıcıdır:
başka bir skill (ui-ux-pro-max, design-taste-frontend, hallmark, theme-factory) farklı palet veya font önerirse bu dosya geçerlidir.

## Renkler
| Ad | Hex | Kullanım |
|---|---|---|
| Gold | `#B08433` | Ana vurgu: düğme, bağlantı, seçili durum, logo |
| Champagne | `#E2BE7A` | Koyu zeminde vurgu, ince çizgiler, öne çıkan rakamlar |
| Ink | `#141A22` | Ana metin, koyu düğme, başlık |
| Night | `#0B0D12` | Koyu mod zemini, koyu menü, hero alanları |
| Paper | `#F7F4EE` | Açık mod zemini, kart ardı |

- Durum renkleri (başarı, uyarı, hata) yalnız durum için; markanın yerine geçmez. Kontrast WCAG 2.2 AA (metin ≥ 4.5:1).
- Gold metin açık zeminde küçük boyutta kontrastı düşürür: küçük metinde koyu altın tonu (`#7A5A1E`, `themes.js` ACCENTS.altin.text) kullan.

## Tipografi
- Başlık: **Poppins** 500/700. Metin ve arayüz: **Inter** 400/600. Dosyalar: `app/web/assets/*.woff` (yerel; harici font yükleme yok).
- Yeni font ailesi eklenmez.

## Logo
- "Yelkenli v" sözcük markası, şampanya altın yönü; tanım metni **DIGITAL & AI**. Logo yeniden çizilmez, renkleri değiştirilmez, gölge/efekt eklenmez.

## Ses
- Slogan: **"Ek. Büyüt. Yelken aç."** Modern, işlevsel, güven veren; abartı ve doğrulanmamış iddia yok. Türkçe asıl, İngilizce eş.

## Tasarım hedefi
- Beğenilen tasarımlara alışkın birine bile "farklı bir anlayış" hissi. Şablon görünümü (mor gradyan, rastgele emoji ikon, eş boy kart ızgarası) yok.
- Arvela OS'te tasarım `app/themes.js`'e yeni tema olarak girer; Atlas korunur. Açık/koyu mod, mobilde soldan çekmece, alt çubuk yok.
