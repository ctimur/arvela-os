# Arvela OS — projeye özel inceleme kontrolleri

Kaynak: `CLAUDE.md`, `README.md`. **Depo herkese açıktır.**

## KRİTİK
- **Sır yok:** anahtar, şifre, token, müşteri e-postası/telefonu, VPS/hosting bilgisi farkta veya test verisinde var mı? Depo herkese açık; commit geçmişi geri alınamaz.
- **Roller sunucuda:** Yönetici / Çalışan / Freelancer / Müşteri. Her yeni rota `need(ctx, …)` ile korunuyor mu?
  Fiyat ve ekip bilgisi Çalışan'a, başka müşterinin verisi Müşteri'ye, atanmamış görev Freelancer'a sızıyor mu? Ajans kapsamı (`agency_id`) her sorguda var mı?
- **Müşteri kararları:** giriş zorunlu değil; e-posta doğrulamalı bağlantıyla onay/revizyon/seçim/bütçe kararı. Bağlantı tahmin edilemez mi, süresi ve tek kullanımlığı korunuyor mu? Her karar müşteri/proje/iş kaydına yazılıyor mu?
- **Forge:** değişiklik PR → Forge onayı → yayın. Onaydan sonra kod değişirse onay düşmeli (`nextStatus`). Geri alma çalışır kalmalı. `forge-*` iş akışları ve `deploy/` değişikliği yayın yöntemini bozuyor mu?
- **Yayın:** kaynak açılışta GitHub'daki onaylı commit arşivinden iner; compose 8.192 karakter sınırı; `arvela-src-NN` projeleri silinmez. `pr-check.yml` adımları (sözdizimi, testler, parça sınırı) geçiyor mu?
- **Veritabanı:** şema değişikliği yalnız eklemeli (`CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`); sorgular parametreli (`$1`), SQL'de metin birleştirme yok.
- **Yapay zekâ:** model çıktısı onaysız müşteriye/yayına gitmiyor; ücretli çağrılarda sınır var; müşteri kişisel verisi gereksiz yere modele gitmiyor.

## Bilgi
- **Çıktı kaçışı:** kullanıcı verisi `h()` ile işaretleniyor (hem XSS hem çeviri dışı tutma). Ham HTML'e kullanıcı verisi gömülmüyor.
- **Dil:** arayüz metni Türkçe yazılır; yeni ifade `app/i18n-en.json`'a İngilizcesiyle eklendi mi? (`tests/i18n.test.mjs`)
- **Tema:** yeni görünüm `app/themes.js` katmanı olarak eklenir; ayar değerleri kayıtlı seçeneklerin dışına çıkamaz. Açık/koyu mod ve mobil çekmece bozulmuyor mu?
- **Mobil:** Yönetici ve yetkili çalışan tüm iş/proje detayına mobilde de erişip düzenleyebilmeli; 360 px'de taşma yok.
- **Marka:** Gold #B08433, Champagne #E2BE7A, Ink #141A22, Night #0B0D12, Paper #F7F4EE; başlık Poppins, metin Inter.
- **Bağımlılık:** yalnız `pg`; gerekçesiz yeni paket yok. `VERSION` (server.js) değişiklikle artırıldı mı?
- **Test:** yeni modül/davranış için `tests/*.test.mjs`'e test eklendi mi?
