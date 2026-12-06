---
name: gstack-review
description: PR açmadan veya birleştirmeden önce dalın tüm farkını (diff) gstack'in kontrol listesiyle incelemek için. Veri kaybı, yarış durumu, yetki/güven sınırı, SQL, yapay zekâ çıktısına güven, eksik durum ve test açıklarını arar; mekanik sorunları düzeltir, karar gerektirenleri sorar. "kodu incele", "PR öncesi kontrol", "review" denildiğinde ve her değişiklik akışının kontrol adımında kullan.
---

# gstack-review — PR öncesi kod incelemesi

Kaynak: https://github.com/garrytan/gstack (`review/`, MIT). Bu depoya uyarlanmış, kurulumsuz sürüm.
gstack'in `~/.claude/skills/gstack/bin/*` araçları ve `bun` bu projede **kurulu değil**. Kontrol listesinde
`gstack-*` bir komut veya ikili dosya geçen adımlar atlanır ya da aşağıdaki karşılığı kullanılır.
Bu depodaki `CLAUDE.md` ile çelişen her durumda `CLAUDE.md` geçerlidir.

## Ne zaman
- Değişiklik akışında commit'ten sonra, PR açmadan önce (her kod değişikliğinde).
- Birleştirmeden önce son kontrol olarak.
- Yalnız belge (`*.md`) değişikliklerinde kısa tutulur: Repo Conventions ve Completeness yeterli.

## Adımlar
1. **Fark:** `git fetch --depth=50 origin main 2>/dev/null; BASE=$(git merge-base HEAD origin/main 2>/dev/null || echo main)`;
   `git diff --stat $BASE...HEAD` ve `git diff $BASE...HEAD`. Commit edilmemiş değişiklik varsa `git diff` ile ekle.
   `.claude/skills/` altındaki dış skill dosyaları incelemeye girmez.
2. **PR türü:** `references/checklist.md` başındaki tanıma göre ilk satıra `PR type: <tür>` yaz.
3. **Geçiş 1 (KRİTİK):** checklist'teki SQL & Data Safety, Race Conditions, LLM Output Trust Boundary,
   Shell Injection, Enum & Value Completeness. (Gate Integrity'de `gstack-gate-diff` yok: farkta silinen/gevşetilen
   test, kontrol, CI adımı veya doğrulama var mı, elle bak.) Approval Classes adımını atla.
4. **Geçiş 2 (BİLGİ):** checklist'in kalan kategorileri. Frontend dosyası değiştiyse `design-checklist` yerine
   `ui-ux-pro-max` skill'inin "Pre-delivery checklist"ini ve CLAUDE.md'deki tasarım/mobil kurallarını uygula.
5. **Uzmanlar:** `references/specialists/` altında farka uyanları oku ve uygula: güvenlik (`security.md`) ve test
   (`testing.md`) her zaman; veri/şema değiştiyse `data-migration.md`; API/uç nokta değiştiyse `api-contract.md`;
   durum geçişleri (sipariş/üretim/oyun durumu) değiştiyse `state-machines.md`; ayrıca `performance.md`,
   `maintainability.md`, `simplification.md`. İş büyükse her biri için ayrı alt ajan kullanılabilir.
6. **Projeye özel kontroller:** `references/turev-ek-kontroller.md` — her incelemede zorunlu.
7. **Yan tarama:** checklist'teki "Sideways sweep": aynı hata sınıfını diğer giriş noktalarında (route, cron,
   webhook, eklenti kancaları) `grep` ile ara. Veri kaybı, güven sınırı ihlali ve sınırsız ücretli çağrı her zaman KRİTİK.
8. **Düzelt-önce:** checklist'teki "Fix-First Heuristic": mekanik sorunları düzelt ve ayrı commit at; güvenlik,
   yarış, tasarım kararı, kullanıcıya görünen davranış değişikliği ve 20 satırdan büyük düzeltmeleri tek soruda topla.

## Çıktı (Türkçe, kısa)
```
PR type: <tür>
Ön-inceleme: N bulgu (X kritik, Y bilgi)
OTOMATİK DÜZELTİLDİ:
- [dosya:satır] sorun → yapılan düzeltme
KARAR GEREKİYOR:
- [dosya:satır] sorun — önerilen düzeltme
DENENEMEYENLER: <test edilemeyen akışlar>
```
Bulgu yoksa: `Ön-inceleme: sorun bulunmadı.` ve denenemeyenler. Bu özet PR açıklamasına da eklenir.
