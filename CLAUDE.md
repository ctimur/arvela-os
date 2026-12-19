# CLAUDE.md — Arvela OS

Arvela Digital & AI ajansının işletim sistemi (müşteri portalı, iş yönetimi, Arvela Social, ajans sitesi). Canlı: https://os.arveladigital.com
Sistem ayrıntısı `README.md`. Arayüz Türkçe yazılır, İngilizcesi `app/i18n-en.json`'a eklenir. Yanıt dili Türkçe.

## Kesin kurallar
- **Depo herkese açık.** Sır (anahtar, şifre, token, `.env`), müşteri kişisel verisi ve iç ticari bilgi hiçbir dosyaya, commit'e, PR'a veya log'a yazılmaz.
- **Yayın akışı (2026-12-19, Forge kaldırıldı):** her değişiklik bu depodaki bir dalda PR olarak açılır. `PR kontrol` (ve AI dosyaları değişince `Social AI canlı test`) yeşil olunca `auto-merge.yml` PR'ı kendiliğinden `main`'e birleştirir ve "Yayına al"ı başlatır. Taslak PR birleştirilmez (beklemek için taslak aç). Geri alma: GitHub'da PR'ın "Revert" düğmesi. `main`'e doğrudan gönderme.
- **Yayın:** `main`'deki `app/**` veya `deploy/**` değişikliği yayını tetikler. `arvela-src-NN` projelerini silme; compose 8.192 karakter sınırına dikkat (README → Yayın).
- **Bağımlılık:** yalnız `pg`, Node 22, PostgreSQL 16. Gerekçesiz yeni paket yok.
- **Roller sunucuda:** Yönetici / Çalışan / Freelancer / Müşteri; her rota `need(ctx, …)` ile korunur, sorgular ajans kapsamlıdır.
- **Müşteri asla giriş yapmaya zorlanmaz:** kararlar e-posta doğrulamalı bağlantıyla da verilir ve kayda yazılır.
- **Şema yalnız eklemeli**, sorgular parametreli. Kullanıcı verisi `h()` ile işaretlenir.
- Her değişiklikte `VERSION` (`app/server.js`) artar; ilgili `tests/*.test.mjs` güncellenir. PR öncesi: `for f in app/*.js app/social/*.mjs; do node --check "$f"; done` ve `for t in tests/*.test.mjs; do node "$t"; done`.

## Tasarım
- Marka kılavuzu bağlayıcıdır: Gold `#B08433`, Champagne `#E2BE7A`, Ink `#141A22`, Night `#0B0D12`, Paper `#F7F4EE`; başlık Poppins, metin Inter (`app/web/assets`).
- Temalar `app/themes.js` katmanlarıdır (varsayılan **Atlas**: açık/koyu mod, gruplu akordiyon menü, mobilde soldan açılan çekmece, alt çubuk yok). Yeni tasarım yeni tema kaydı olarak eklenir ve Ayarlar → Tema'dan seçilir; mevcut temalar bozulmaz.
- Mobilde Yönetici ve yetkili çalışan tüm iş/proje detayına erişip düzenleyebilmeli; 360 px'de taşma yok.
- Hedef: alışılmış beğenilen tasarımlara alışkın kişiye bile "farklı bir anlayış" hissi veren, modern ve işlevsel arayüz.
- UI/UX revizyon görevi: `.claude/gorevler/ui-ux-revizyon.md`.

## Kodlama ilkeleri (Karpathy)
Kaynak: [andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) (MIT), Türkçeye uyarlandı. Yukarıdaki kesin kurallar her zaman önceliklidir. Yazım hatası veya tek satırlık işlerde sağduyu yeterli.
1. **Kodlamadan önce düşün.** Varsayımlarını açıkça yaz. Birden çok yorum varsa sessizce birini seçme, seçenekleri sun. Daha basit bir yol varsa söyle. Belirsizlik varsa dur, neyin belirsiz olduğunu söyle ve sor.
2. **Önce sadelik.** İstenenden fazla özellik, tek kullanımlık soyutlama, istenmemiş "esneklik/ayar" ve olamayacak durumlar için hata işleme ekleme. 200 satır 50'ye inebiliyorsa yeniden yaz.
3. **Cerrahi değişiklik.** Yalnız gerekeni değiştir. Komşu kodu, yorumları, biçimi "iyileştirme"; bozuk olmayanı yeniden düzenleme; mevcut stile uy. İlgisiz ölü kodu fark edersen söyle, silme. Yalnız kendi değişikliğinin kullanılmaz bıraktığı import/değişken/fonksiyonu temizle. Değişen her satır doğrudan isteğe bağlanabilmeli.
4. **Hedefe göre yürüt.** İşi doğrulanabilir hedefe çevir ("hatayı düzelt" → "hatayı gösteren kontrolü yaz, sonra geçir"). Çok adımlı işlerde kısa plan yaz: `1. adım → doğrulama: …`.

## İnceleme ve koruma (gstack)
- PR açmadan önce `gstack-review` skill'i ile dalın tüm farkını incele; projeye özel maddeler `references/turev-ek-kontroller.md`. Özeti PR açıklamasına ekle.
- `.claude/settings.json` iki kanca çalıştırır: gstack `careful` (`rm -rf`, `reset --hard`, `main`'e force-push gibi komutlarda onay ister/engeller) ve `turev-koruma.sh` (bu deponun kuralları; desenler `.claude/hooks/turev-koruma-desenleri.txt`). Kanca uyarısını komutu farklı yazarak aşma; kullanıcıya sor.

## Dış skill'ler
`.claude/skills/` altındaki dış skill'ler genel rehberdir; bu dosya ile çelişirse bu dosya geçerlidir. Kaynaklar: `.claude/skills/KAYNAKLAR.md`.
- `ui-ux-pro-max`: tasarım/erişilebilirlik rehberi. Önerdiği palet ve fontlar marka kılavuzunun önüne geçmez; stil ve UX kuralları serbestçe kullanılır. Arama: `python3 .claude/skills/ui-ux-pro-max/scripts/search.py "<sorgu>" --domain ux` (yeni tema yönü için `--design-system`).
- Pazarlama skill'leri (marketingskills): ajans sitesi, Arvela Social ve Arvela Mailing metinleri, teklifler, e-posta dizileri, SEO. Önce `.claude/product-marketing.md` okunur (konumu burası; `.agents/`e taşınmaz). Metin Türkçe + İngilizce; doğrulanmamış iddia yazılmaz.
- **Marka:** `arvela-marka` her tasarım işinde önce okunur; diğer tasarım skill'leri palet/font önerirse marka kılavuzu geçerlidir.
- **Tasarım:** `frontend-design` (estetik yön), `design-taste-frontend` (taste-skill: sanat yönetimi + tarayıcı kontrolü; Stop kancası yalnız `.taste-skill/` derlemesi varsa çalışır), `hallmark` (yapay zekâ görünümünü ayıklama), `theme-factory` (teklif/sunum/doküman temaları), `diagram-design` (teklif ve süreç diyagramları), `webapp-testing` (Playwright ile yerel ekran görüntüsü).
- **Video:** `hyperframes`, `hyperframes-cli` (HTML → MP4; Arvela Social içerikleri). CLI `npx hyperframes` ile çalışır, ağ ister.
- **Otomasyon:** n8n skill'leri (`n8n-workflow-patterns`, `n8n-expression-syntax`, `n8n-error-handling`, `n8n-code-javascript`, `n8n-self-hosting`, `n8n-validation-expert`…; `using-n8n-mcp-skills` giriş noktasıdır). `mcp-builder`: Arvela OS için MCP sunucusu yazarken.
- **Yöntem (superpowers):** `brainstorming` → `writing-plans` → `executing-plans`/`subagent-driven-development`; hatada `systematic-debugging`; "bitti" demeden `verification-before-completion`; `test-driven-development`. Bu skill'lerdeki `superpowers:<ad>` başvuruları buradaki `<ad>` skill'idir; `using-git-worktrees` kurulu değildir, aynı dalda çalışılır. Yayın akışı ve CLAUDE.md kuralları bu yöntemin önündedir.
- **Güvenlik (Trail of Bits):** `differential-review` (PR farkı güvenlik incelemesi; `gstack-review` ile birlikte), `agentic-actions-auditor` (`.github/workflows`, özellikle `auto-merge.yml` değişince), `supply-chain-risk-auditor` (bağımlılık eklenince).
- `.claude/` ve `CLAUDE.md` `.gitattributes` ile yayın arşivinden dışlanır; skill eklemek açılış süresini etkilemez.
