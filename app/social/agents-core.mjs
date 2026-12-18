// Arvela Social — Ajans katmanı çekirdeği (veritabanı gerektirmez; testli).
// Yapay zekâ çalışanları (agent), Marka DNA görüşmesi, rapor/strateji/moodboard/istem paketi istemleri,
// cevap doğrulama, etkileşim analizi, otomatik pilot kararı ve ZIP okuyucu.
import zlib from 'node:zlib';
import { clip, nn } from './lib.mjs';
import { maskPII, brandBrief } from './ai-core.mjs';
import { PLATFORMS } from './plans.mjs';

// ---------- Ajans ekibi ----------
export const AGENTS = {
  direktor: { emoji: '🧭', name: 'Ajans Direktörü', role: 'Süreci yönetir, sıradaki işi seçer, ekibin çıktılarını haftalık denetler.', color: '#0B0D12', tasks: ['denetim', 'gelistir'] },
  analist: { emoji: '🧬', name: 'Marka Analisti', role: 'Marka DNA görüşmesini yürütür, cevaplardan marka kimliğini çıkarır.', color: '#7A5A1E', tasks: ['dna_soru', 'dna_profil'] },
  stratejist: { emoji: '🎯', name: 'Strateji Direktörü', role: 'Sosyal medya ve dijital pazarlama raporunu, yol haritasını ve stratejileri yazar.', color: '#B08433', tasks: ['rapor', 'strateji'] },
  sanat: { emoji: '🎨', name: 'Sanat Yönetmeni', role: 'Moodboard, tasarım çizgisi ve temaları kurar; görsel üretim istemlerini yazar.', color: '#8C5A3C', tasks: ['moodboard', 'istem'] },
  icerik: { emoji: '🗓️', name: 'İçerik Stratejisti', role: 'Strateji ve öğrenilenlere göre aylık içerik ve medya planını hazırlar.', color: '#2F6B3A', tasks: ['plan'] },
  metin: { emoji: '✍️', name: 'Metin Yazarı', role: 'Gönderi metinlerini marka sesiyle yazar ve iyileştirir.', color: '#2A4F7A', tasks: ['metin'] },
  performans: { emoji: '📈', name: 'Performans Analisti', role: 'Paylaşımların etkileşimini ölçer, içgörü ve ders çıkarır, stratejiye geri besler.', color: '#5B3F8C', tasks: ['icgoru'] },
};
export const TASKS = {
  dna_soru: { name: 'DNA sorusu', agent: 'analist' }, dna_profil: { name: 'Marka DNA profili', agent: 'analist' },
  rapor: { name: 'Rapor ve yol haritası', agent: 'stratejist' }, strateji: { name: 'Dijital strateji', agent: 'stratejist' },
  moodboard: { name: 'Moodboard ve tasarım temaları', agent: 'sanat' }, istem: { name: 'İstem paketi', agent: 'sanat' },
  plan: { name: 'İçerik planı', agent: 'icerik' }, metin: { name: 'Metin', agent: 'metin' },
  icgoru: { name: 'Etkileşim içgörüsü', agent: 'performans' }, denetim: { name: 'Haftalık denetim', agent: 'direktor' }, gelistir: { name: 'Kendini geliştirme', agent: 'direktor' },
};
export const DOC_KIND = { rapor: 'Rapor ve yol haritası', strateji: 'Strateji', moodboard: 'Moodboard', istem: 'İstem paketi', icgoru: 'İçgörü', dna: 'Marka DNA' };
export const DOC_ST = { taslak: 'Taslak', onay: 'Onay bekliyor', onaylandi: 'Onaylandı', duzeltme: 'Düzeltme istendi', arsiv: 'Arşiv' };
export const DOC_TONE = { taslak: '', onay: 'warn', onaylandi: 'ok', duzeltme: 'bad', arsiv: '' };

const RULES = `Kurallar:
- Türkçe yaz. Somut, uygulanabilir ve markaya özgü ol; genel geçer tavsiyeden kaçın.
- Fiyat, istatistik, pazar büyüklüğü, rakip verisi ya da tarih UYDURMA. Bilinmiyorsa "doğrulanmalı" diye işaretle ya da varsayım olarak belirt.
- Gerçek kişilerin adını ya da kişisel veriyi yazma. Sağlık, finans, hukuk konularında kesin vaat verme.
- Yalnız istenen JSON'u döndür; açıklama ekleme.`;
const SELF = `"oz_degerlendirme":{"puan":1-10,"guclu":"…","eksik":"…","ders":"bir sonraki işte neyi farklı yapacaksın (tek cümle)"}`;

// Agent'ın sistem istemi: rol + çalışma notu (kendini geliştirme ile güncellenir) + dersler
export function agentSystem(key, { playbook = '', lessons = [] } = {}) {
  const a = AGENTS[key] || AGENTS.direktor;
  return [`Sen Arvela Digital & AI ajansında "${a.name}" olarak çalışan bir yapay zekâ ajanısın. Görevin: ${a.role}`,
    'Ajans Türkiye\'deki markalara sosyal medya ve dijital pazarlama hizmeti verir. Her çıktının sonunda kendi işini dürüstçe puanlarsın (öz değerlendirme); yüksek puanı yalnız gerçekten hak ettiğinde verirsin.',
    playbook ? `Çalışma notun (önceki işlerinden çıkardığın yöntem):\n${clip(playbook, 2000)}` : '',
    lessons.length ? `Öğrendiğin dersler (uy):\n${lessons.slice(0, 12).map(l => '- ' + clip(l, 240)).join('\n')}` : '', RULES].filter(Boolean).join('\n\n');
}

// ---------- Marka DNA görüşmesi ----------
export const DNA_TOPICS = {
  kimlik: 'Marka hikâyesi ve köken', urun: 'Ürün / hizmet ve teklif', kitle: 'Hedef kitle', rakip: 'Rakipler ve pazar', fark: 'Farklılaşma ve vaat',
  kisilik: 'Marka kişiliği ve ses tonu', gorsel: 'Görsel dünya', hedef: 'Hedefler ve başarı ölçütü', kanal: 'Kanallar ve mevcut durum', sinir: 'Sınırlar, yasaklar, kaynaklar',
};
export const DNA_MIN = 8, DNA_MAX = 18;
export const DNA_EMOJI = { kimlik: '📖', urun: '🛍️', kitle: '👥', rakip: '⚔️', fark: '💎', kisilik: '🎭', gorsel: '🎨', hedef: '🎯', kanal: '📱', sinir: '🚧' };
// Marka kişiliği eksenleri (DNA profili görseli): 0 = ilk uç, 100 = ikinci uç
export const PERSONA_AXES = { samimi_resmi: ['Samimi', 'Resmî'], eglenceli_ciddi: ['Eğlenceli', 'Ciddi'], cesur_temkinli: ['Cesur', 'Temkinli'], modern_geleneksel: ['Modern', 'Geleneksel'], sade_gosterisli: ['Sade', 'Gösterişli'] };
export const PERSONA_KEYS = Object.keys(PERSONA_AXES);
// Yapay zekâ yokken ya da hata verdiğinde kullanılan sabit soru bankası (konu sırasıyla)
export const DNA_BANK = [
  { konu: 'kimlik', soru: 'Markanızı bir cümleyle nasıl anlatırsınız? Nasıl ve neden doğdu?', tur: 'metin' },
  { konu: 'urun', soru: 'En çok satan ya da en çok öne çıkarmak istediğiniz ürün/hizmet hangisi? Fiyat seviyeniz nasıl?', tur: 'tek', secenekler: ['Ekonomik', 'Orta segment', 'Üst segment', 'Lüks / premium'] },
  { konu: 'kitle', soru: 'İdeal müşteriniz kim? Yaş, şehir, meslek, alışkanlık… Size neden geliyor?', tur: 'metin' },
  { konu: 'rakip', soru: 'Sizi en çok kimlerle kıyaslıyorlar? Beğendiğiniz ya da hiç benzemek istemediğiniz hesaplar var mı?', tur: 'metin' },
  { konu: 'fark', soru: 'Müşteriniz neden rakibe değil de size gelmeli? Tek bir neden seçseydiniz hangisi olurdu?', tur: 'metin' },
  { konu: 'kisilik', soru: 'Markanız bir insan olsaydı nasıl biri olurdu?', tur: 'coklu', secenekler: ['Samimi', 'Uzman', 'Eğlenceli', 'Lüks', 'Cesur', 'Sakin', 'Yenilikçi', 'Geleneksel'] },
  { konu: 'gorsel', soru: 'Görsel olarak hangi dünyaya yakınsınız? Renk, ışık, his…', tur: 'coklu', secenekler: ['Minimal ve ferah', 'Sıcak ve doğal', 'Koyu ve premium', 'Canlı ve renkli', 'Retro', 'Teknolojik'] },
  { konu: 'hedef', soru: 'Önümüzdeki 3 ayda sosyal medyadan en çok ne bekliyorsunuz?', tur: 'coklu', secenekler: ['Satış / talep', 'Bilinirlik', 'Takipçi', 'Randevu / rezervasyon', 'Topluluk', 'İşe alım'] },
  { konu: 'kanal', soru: 'Hangi hesaplarınız aktif ve şu an nasıl gidiyor? Ne denediniz, ne işe yaradı?', tur: 'metin' },
  { konu: 'sinir', soru: 'Asla yapmamamız ya da söylememiz gereken bir şey var mı? Çekim, ürün, bütçe gibi kaynaklarınız neler?', tur: 'metin' },
];
export const QTYPES = { metin: 'Açık uçlu', tek: 'Tek seçim', coklu: 'Çoklu seçim', olcek: '1–5 ölçek' };

export function dnaTranscript(answers = []) {
  return answers.map((a, i) => `${i + 1}. [${DNA_TOPICS[a.konu] || a.konu}] S: ${maskPII(a.soru)}\n   C: ${maskPII(a.cevap) || '(boş)'}`).join('\n');
}
export function dnaCoverage(answers = []) {
  const done = new Set(answers.filter(a => String(a.cevap || '').trim()).map(a => a.konu));
  return { done: [...done], left: Object.keys(DNA_TOPICS).filter(k => !done.has(k)) };
}
export function dnaQuestionPrompt(brand, answers) {
  const cov = dnaCoverage(answers);
  return `${brandBrief(brand)}

Görev: Bu markanın "Marka DNA" görüşmesini yürütüyorsun. Şimdiye kadarki cevaplar:
${dnaTranscript(answers) || '(henüz cevap yok)'}

Kapsanmayan konular: ${cov.left.map(k => `${k} (${DNA_TOPICS[k]})`).join(', ') || 'yok'}.
Sıradaki TEK soruyu sor. Önceki cevaplardaki boşluğa, çelişkiye ya da ilginç ipucuna göre derinleş; sorulanı tekrar etme.
- Kısa ve anlaşılır sor (en çok 160 karakter); işletme sahibi telefondan cevaplayacak.
- Uygunsa seçenek ver (tek / coklu, en çok 8 seçenek); "olcek" 1–5 arası değerlendirme içindir.
- En az ${DNA_MIN}, en çok ${DNA_MAX} soru sorulacak; şu an ${answers.length} soru soruldu. Konular yeterince kapsandıysa "bitti": true döndür.
JSON: {"soru":"…","aciklama":"neden sorduğun (tek kısa cümle, kullanıcıya görünür)","konu":"${Object.keys(DNA_TOPICS).join('|')}","tur":"metin|tek|coklu|olcek","secenekler":["…"],"bitti":false}`;
}
export function normalizeQuestion(j, answers = []) {
  const cov = dnaCoverage(answers);
  const asked = new Set(answers.map(a => String(a.soru).trim().toLowerCase()));
  const fallback = () => { const b = DNA_BANK.find(x => !asked.has(x.soru.toLowerCase()) && cov.left.includes(x.konu)) || DNA_BANK.find(x => !asked.has(x.soru.toLowerCase())); return b ? { ...b, secenekler: b.secenekler || [], aciklama: '', bitti: false } : { bitti: true }; };
  if (answers.length >= DNA_MAX) return { bitti: true };
  if (!j || typeof j !== 'object') return fallback();
  if (j.bitti === true && answers.length >= DNA_MIN) return { bitti: true };
  const soru = clip(nn(j.soru), 300); if (!soru || asked.has(soru.toLowerCase())) return fallback();
  const tur = QTYPES[j.tur] ? j.tur : 'metin';
  const secenekler = ['tek', 'coklu'].includes(tur) ? [...new Set((Array.isArray(j.secenekler) ? j.secenekler : []).map(s => clip(nn(s), 60)).filter(Boolean))].slice(0, 8) : [];
  return { soru, aciklama: clip(nn(j.aciklama), 200) || '', konu: DNA_TOPICS[j.konu] ? j.konu : (cov.left[0] || 'kimlik'), tur: ['tek', 'coklu'].includes(tur) && secenekler.length < 2 ? 'metin' : tur, secenekler, bitti: false };
}
export function dnaProfilePrompt(brand, answers) {
  return `${brandBrief(brand)}

${(answers || []).length ? `Marka DNA görüşmesinin cevapları:\n${dnaTranscript(answers)}` : 'Görüşme yapılmadı; DNA\'yı yukarıdaki hazır marka kılavuzundan çıkar.'}

Görev: ${brand.guide ? 'Marka kılavuzunu ve varsa cevapları birlikte kullanarak' : 'Cevaplardan'} markanın DNA'sını çıkar. Kaynaklarda olmayanı uydurma; çıkarım yaptığın yeri "varsayım" diye belirt.${brand.guide ? ' Kılavuzdaki renk, tipografi, logo kuralları, tasarım çizgileri, içerik karışımı ve yasakları DNA\'ya eksiksiz taşı (gorsel.renk_ipuclari içinde hex kodlarıyla).' : ''}
JSON: {"ozet":"3-4 cümle","misyon":"…","vaat":"tek cümle değer önerisi","degerler":["…"],"arketip":"marka arketipi ve kısa gerekçe",
"ses":{"ton":"…","yap":["…"],"yapma":["…"],"ornek_cumleler":["…"]},
"personalar":[{"ad":"temsilî ad","profil":"…","ihtiyac":"…","itiraz":"…","kanal":"…"}],
"farklilastiricilar":["…"],"rakipler":[{"ad":"…","not":"…"}],"icerik_sutunlari":["en çok 6, kısa"],"yasaklar":["…"],
"gorsel":{"his":"…","renk_ipuclari":["…"],"fotograf":"…"},"hedefler":[{"hedef":"…","olcut":"…"}],"varsayimlar":["…"],
"emoji":"markayı temsil eden tek emoji","kisilik_olcek":{${PERSONA_KEYS.map(k => `"${k}":0-100`).join(',')}},${SELF}}
kisilik_olcek: her eksende 0 = ilk uç, 100 = ikinci uç (${PERSONA_KEYS.map(k => PERSONA_AXES[k].join(' ↔ ')).join('; ')}).`;
}

// ---------- Rapor, strateji, moodboard ----------
const dnaBrief = (dna) => dna?.profile ? `Marka DNA:\n${clip(JSON.stringify({ ...dna.profile, oz_degerlendirme: undefined }), 6000)}` : 'Marka DNA henüz çıkarılmadı; marka kartındaki bilgilerle çalış ve eksikleri belirt.';
// Rapordaki dijital sağlık puanları (radar grafiği)
export const REPORT_SCORES = { marka_netligi: 'Marka netliği', icerik_kalitesi: 'İçerik kalitesi', duzen: 'Paylaşım düzeni', etkilesim: 'Etkileşim', dijital_varlik: 'Dijital varlık', donusum: 'Dönüşüm' };
const scores = (o, keys) => o && typeof o === 'object' ? Object.fromEntries(keys.filter(k => Number.isFinite(Number(o[k]))).map(k => [k, Math.max(0, Math.min(100, Math.round(Number(o[k]))))])) : {};
export function reportPrompt({ brand, dna, accounts = [], insights = '', note = '', catalog = '' }) {
  return `${brandBrief(brand, accounts)}

${dnaBrief(dna)}${catalog ? `\n\n${catalog}` : ''}
${insights ? `\nSon performans içgörüleri:\n${clip(insights, 3000)}` : ''}${note ? `\nYönetici notu / düzeltme isteği: ${maskPII(note)}` : ''}

Görev: Bu marka için ayrıntılı "Sosyal Medya ve Dijital Pazarlama Raporu" ve 90 günlük yol haritası hazırla.
JSON: {"baslik":"…","yonetici_ozeti":"5-6 cümle","puanlar":{${Object.keys(REPORT_SCORES).map(k => `"${k}":0-100`).join(',')}},
"durum":{"guclu":["…"],"zayif":["…"],"firsat":["…"],"tehdit":["…"]},
"hedef_kitle":[{"segment":"…","icgoru":"…","mesaj":"…"}],
"rakip_analizi":[{"rakip":"ad ya da tip","yaklasim":"…","bosluk":"bizim fırsatımız"}],
"konumlandirma":"tek paragraf",
"kanal_stratejisi":[{"kanal":"${Object.keys(PLATFORMS).join('|')}","rol":"…","siklik":"haftada N","formatlar":["…"],"kpi":"…"}],
"icerik_sutunlari":[{"ad":"…","amac":"…","oran":25,"ornekler":["…"]}],
"dijital_pazarlama":[{"alan":"Reklam|SEO|E-posta|Influencer|Web|Topluluk","oneri":"…","oncelik":"yuksek|orta|dusuk"}],
"kpi":[{"metrik":"…","baslangic":"bilinmiyorsa ölçülecek","hedef":"…","sure":"…"}],
"yol_haritasi":[{"donem":"0-30 gün","odak":"…","isler":["…"]},{"donem":"31-60 gün","odak":"…","isler":["…"]},{"donem":"61-90 gün","odak":"…","isler":["…"]}],
"riskler":["…"],${SELF}}`;
}
export function strategyPrompt({ brand, dna, report, insights = '', note = '', accounts = [], catalog = '' }) {
  return `${brandBrief(brand, accounts)}

${dnaBrief(dna)}${catalog ? `\n\n${catalog}` : ''}

Onaylı rapor özeti:
${clip(JSON.stringify({ ozet: report?.yonetici_ozeti, konum: report?.konumlandirma, kanallar: report?.kanal_stratejisi, sutunlar: report?.icerik_sutunlari, kpi: report?.kpi, yol: report?.yol_haritasi }), 6000)}
${insights ? `\nSon performans içgörüleri (stratejiyi bunlara göre ayarla):\n${clip(insights, 3000)}` : ''}${note ? `\nYönetici notu / düzeltme isteği: ${maskPII(note)}` : ''}

Görev: Önümüzdeki dönem için uygulanabilir dijital strateji yaz. Ölçülebilir hedefler ve test edilecek deneyler ekle.
JSON: {"ad":"…","donem":"örn. Ocak-Mart 2027","amac":"…","hedefler":[{"hedef":"…","metrik":"…","deger":"…"}],
"taktikler":[{"ad":"…","aciklama":"…","kanal":"…","siklik":"…"}],
"icerik_karisimi":[{"sutun":"…","oran":30,"format":"carousel|reels|tekli|hikaye|video|metin"}],
"yayin_ritmi":[{"kanal":"…","haftalik":3,"saatler":["19:30"]}],
"deneyler":[{"hipotez":"…","test":"…","metrik":"…","sure":"2 hafta"}],
"kampanyalar":[{"ad":"…","zaman":"…","fikir":"…"}],"riskler":["…"],${SELF}}`;
}
export function moodboardPrompt({ brand, dna, strategy, note = '', catalog = '' }) {
  return `${brandBrief(brand)}

${dnaBrief(dna)}${catalog ? `\n\n${catalog}` : ''}
${strategy ? `\nAktif strateji: ${clip(JSON.stringify({ amac: strategy.amac, karisim: strategy.icerik_karisimi }), 1500)}` : ''}${note ? `\nYönetici notu / düzeltme isteği: ${maskPII(note)}` : ''}

Görev: Sanat yönetmeni olarak markaya 3 farklı tasarım teması (tasarım çizgisi) öner. Her tema bir moodboard'dur: palet, tipografi, fotoğraf stili, kompozisyon, doku, yap/yapma ve görsel üretim istemleri.
Palet 5 renk; hex kodları geçerli olsun; metin/zemin kontrastı okunur olsun. Şablon görünümünden (mor gradyan, rastgele emoji) kaçın.
JSON: {"temalar":[{"ad":"…","konsept":"2 cümle","palet":[{"ad":"…","hex":"#RRGGBB","rol":"ana|vurgu|zemin|metin|destek"}],
"tipografi":{"baslik":"yazı tipi tarzı","metin":"…","not":"…"},"fotograf":"ışık, açı, renk derecelendirme","kompozisyon":"…","doku":"…","anahtar_kelimeler":["…"],
"yap":["…"],"yapma":["…"],"istemler":["görsel üretim motoru için İngilizce istem, metin/logo içermesin"]}],${SELF}}`;
}
export const ENGINES = {
  midjourney: { name: 'Midjourney', hint: 'İngilizce, virgülle ayrılmış betimleme; sonunda --ar ve --style raw gibi parametreler.' },
  chatgpt: { name: 'ChatGPT / GPT Image', hint: 'Doğal dilde ayrıntılı İngilizce sahne anlatımı; görselde yazı istenmiyorsa belirt.' },
  gemini: { name: 'Gemini / Imagen', hint: 'Doğal dil, fotoğrafik ayrıntılar (lens, ışık), negatif istem ayrı.' },
  ideogram: { name: 'Ideogram', hint: 'Görselde kısa Türkçe başlık gerekirse tırnak içinde verilebilir.' },
  runway: { name: 'Runway / Sora / Kling (video)', hint: '5-10 saniyelik dikey video; kamera hareketi, sahne akışı, süre.' },
  canva: { name: 'Canva Magic', hint: 'Kısa Türkçe tasarım tarifi; marka renkleri ve yazı stili belirtilir.' },
};
export function promptPackPrompt({ brand, dna, theme, posts, engine, note = '', products = [] }) {
  const E = ENGINES[engine] || ENGINES.chatgpt;
  return `${brandBrief(brand)}

${dnaBrief(dna)}
${theme ? `\nAktif tasarım teması: ${clip(JSON.stringify(theme), 2500)}` : ''}${note ? `\nEk istek: ${maskPII(note)}` : ''}

Gönderiler:
${posts.map(p => `- P${p.id} | ${p.format || 'kare'} | ${maskPII(p.title || '')} | görsel fikri: ${maskPII(p.visual_brief || '-')} | metin: ${maskPII(String(p.caption || '').slice(0, 300))}`).join('\n')}

${products.length ? `\nGönderilerde [U<id>] ile anılan GERÇEK ürünler ve orijinal fotoğrafları (istemde bu fotoğrafın referans görsel olarak yükleneceğini belirt; ürünün biçimini, rengini, baskısını ve etiketini DEĞİŞTİRME, ürünü yeniden çizme, yalnız sahne/arka plan/ışık kur):\n${products.map(p => `- [U${p.id}] ${maskPII(p.name)} · ${p.category || 'Diğer'} · fotoğraf: ${(p.images || []).slice(0, 2).join(' , ') || '-'}${p.url ? ` · sayfa: ${p.url}` : ''}`).join('\n')}\n` : ''}
Görev: Her gönderi için "${E.name}" motoruna verilecek ayrıntılı istem yaz. ${E.hint}
Tema paletine, fotoğraf stiline ve yap/yapma listesine uy. Logo, marka adı, gerçek kişi ve filigran isteme.
Dosya adı tam olarak "P<id>-1.png" (video için .mp4) olsun; kullanıcı üretilen dosyaları bu adlarla zip'leyip geri yükleyecek.
JSON: {"ogeler":[{"post_id":123,"dosya":"P123-1.png","istem":"…","negatif":"…","oran":"1:1|4:5|9:16","referans":"kullanılacak ürün fotoğrafı adresi ya da boş","not":"çekim/kurgu notu"}],${SELF}}`;
}
export function insightPrompt({ brand, analysis, strategy }) {
  return `${brandBrief(brand)}

${strategy ? `Aktif strateji: ${clip(JSON.stringify({ amac: strategy.amac, hedefler: strategy.hedefler, deneyler: strategy.deneyler }), 2000)}\n` : ''}
Paylaşım verilerinin özeti (hesaplanmış):
${clip(JSON.stringify(analysis), 6000)}

Görev: Performans analisti olarak bulguları yorumla. Az veride kesin konuşma; örneklem küçükse belirt.
Ekip ajanları için uygulanabilir dersler çıkar (hangi ajan için olduğunu belirt: icerik, metin, sanat, stratejist).
JSON: {"ozet":"3 cümle","bulgular":[{"bulgu":"…","kanit":"…"}],"oneriler":["…"],"strateji_guncellemesi":"stratejide neyi değiştirmeli",
"dersler":[{"ajan":"icerik|metin|sanat|stratejist","ders":"tek cümle"}],${SELF}}`;
}
export function improvePrompt({ agent, playbook, runs, lessons }) {
  const a = AGENTS[agent];
  return `Ajan: ${a.name} — ${a.role}

Mevcut çalışma notu:
${playbook || '(yok)'}

Son işlerin (öz puan, yönetici puanı/geri bildirimi, sonuç):
${runs.map(r => `- #${r.id} ${TASKS[r.task]?.name || r.task}: öz ${r.score ?? '-'}/10, yönetici ${r.human_score ?? '-'}/5${r.outcome ? `, sonuç: ${r.outcome}` : ''}${r.feedback ? `, geri bildirim: "${maskPII(clip(r.feedback, 300))}"` : ''}${r.self_review?.eksik ? `, eksik: ${clip(r.self_review.eksik, 200)}` : ''}`).join('\n')}

Aktif dersler:
${lessons.map(l => '- ' + l).join('\n') || '(yok)'}

Görev: Kendi performansını değerlendir ve çalışma notunu yeniden yaz (en çok 1200 karakter, madde madde, uygulanabilir yöntem).
Tekrar eden hataları ve yönetici geri bildirimlerini öncele. Artık gereksiz dersleri belirt.
JSON: {"degerlendirme":"2-3 cümle","calisma_notu":"…","yeni_dersler":["…"],"emekli_dersler":["aynen yazılmış eski ders"],"puan":1-10}`;
}

// ---------- Cevap doğrulama ----------
const arr = (v, n = 12, len = 300) => (Array.isArray(v) ? v : []).map(x => typeof x === 'string' ? clip(x.trim(), len) : x).filter(Boolean).slice(0, n);
const str = (v, n = 2000) => clip(nn(typeof v === 'string' ? v : v == null ? null : JSON.stringify(v)), n) || '';
export function normalizeSelf(j) {
  const s = j?.oz_degerlendirme || {}; const p = Math.round(Number(s.puan));
  return { puan: Number.isFinite(p) ? Math.min(10, Math.max(1, p)) : null, guclu: str(s.guclu, 400), eksik: str(s.eksik, 400), ders: str(s.ders, 300) };
}
const HEXRE = /^#[0-9a-fA-F]{6}$/;
export function normalizeDoc(kind, j) {
  if (!j || typeof j !== 'object') return null;
  if (kind === 'dna') { if (!str(j.ozet)) return null; return { ...j, emoji: str(j.emoji, 8) || '', kisilik_olcek: scores(j.kisilik_olcek, PERSONA_KEYS), icerik_sutunlari: arr(j.icerik_sutunlari, 6, 60), yasaklar: arr(j.yasaklar, 12, 120), degerler: arr(j.degerler, 8, 80), personalar: arr(j.personalar, 4), farklilastiricilar: arr(j.farklilastiricilar, 8) }; }
  if (kind === 'rapor') { if (!str(j.yonetici_ozeti)) return null; return { ...j, puanlar: scores(j.puanlar, Object.keys(REPORT_SCORES)), yol_haritasi: arr(j.yol_haritasi, 6), kanal_stratejisi: arr(j.kanal_stratejisi, 8), icerik_sutunlari: arr(j.icerik_sutunlari, 8), kpi: arr(j.kpi, 10) }; }
  if (kind === 'strateji') { if (!str(j.amac) && !arr(j.taktikler).length) return null; return { ...j, taktikler: arr(j.taktikler, 12), deneyler: arr(j.deneyler, 6), icerik_karisimi: arr(j.icerik_karisimi, 8), yayin_ritmi: arr(j.yayin_ritmi, 8) }; }
  if (kind === 'moodboard') {
    const temalar = arr(j.temalar, 4).filter(t => t && typeof t === 'object').map(t => ({ ...t, ad: str(t.ad, 60) || 'Tema', palet: arr(t.palet, 6).filter(c => c && HEXRE.test(c.hex)).map(c => ({ ad: str(c.ad, 30), hex: c.hex.toUpperCase(), rol: str(c.rol, 20) })), istemler: arr(t.istemler, 6, 800), yap: arr(t.yap, 8), yapma: arr(t.yapma, 8), anahtar_kelimeler: arr(t.anahtar_kelimeler, 10, 40) }))
      .filter(t => t.palet.length >= 3);
    return temalar.length ? { ...j, temalar } : null;
  }
  if (kind === 'istem') { const ogeler = arr(j.ogeler, 60).filter(o => o && Number.isInteger(Number(o.post_id)) && str(o.istem)).map(o => ({ post_id: Number(o.post_id), dosya: /^P\d+-\d+\.(png|jpg|jpeg|webp|mp4)$/i.test(o.dosya || '') ? o.dosya : `P${Number(o.post_id)}-1.png`, istem: str(o.istem, 3000), negatif: str(o.negatif, 600), oran: str(o.oran, 10), referans: /^https:\/\/[^\s"'<>]+$/.test(str(o.referans, 600)) ? str(o.referans, 600) : '', not: str(o.not, 400) })); return ogeler.length ? { ...j, ogeler } : null; }
  if (kind === 'icgoru') { if (!str(j.ozet)) return null; return { ...j, bulgular: arr(j.bulgular, 10), oneriler: arr(j.oneriler, 10), dersler: arr(j.dersler, 10).filter(d => d && AGENTS[d.ajan] && str(d.ders)) }; }
  return j;
}
// Moodboard temasından marka renkleri (şablon görselleri için)
export function themeColors(theme) {
  const p = theme?.palet || []; const by = (r) => p.find(c => String(c.rol).toLowerCase().startsWith(r))?.hex;
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255); };
  const sorted = [...p].sort((a, b) => lum(a.hex) - lum(b.hex));
  return { primary: by('ana') || sorted[0]?.hex, accent: by('vurgu') || p[1]?.hex, bg: by('zemin') || sorted.at(-1)?.hex, text: by('metin') || sorted[0]?.hex };
}

// ---------- Etkileşim analizi (performans döngüsü) ----------
const DOW = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export function engagementOf(m = {}) {
  const e = (m.likes || 0) + (m.comments || 0) * 2 + (m.shares || 0) * 3 + (m.saved || 0) * 3 + (m.clicks || 0);
  const base = m.reach || m.views || 0; return { e, rate: base ? e / base : null, base };
}
// rows: { post_id, platform, pillar, format, template, published_at, caption, hashtags, metrics }
export function analyzeEngagement(rows = []) {
  const items = rows.filter(r => r.metrics && typeof r.metrics === 'object').map(r => { const x = engagementOf(r.metrics); const d = new Date(new Date(r.published_at).getTime() + 3 * 3600e3);
    return { ...r, eng: x.e, rate: x.rate, base: x.base, dow: DOW[d.getUTCDay()], hour: `${String(d.getUTCHours()).padStart(2, '0')}:00`, len: String(r.caption || '').length < 300 ? 'kısa metin' : String(r.caption || '').length < 900 ? 'orta metin' : 'uzun metin', tags: (String(r.hashtags || '').match(/#/g) || []).length }; });
  const group = (key) => { const m = new Map(); for (const it of items) { const k = it[key] || 'belirsiz'; const g = m.get(k) || { ad: k, n: 0, eng: 0, rates: [] }; g.n++; g.eng += it.eng; if (it.rate != null) g.rates.push(it.rate); m.set(k, g); }
    return [...m.values()].map(g => ({ ad: g.ad, n: g.n, ort_etkilesim: Math.round(g.eng / g.n), ort_oran: g.rates.length ? +(g.rates.reduce((s, x) => s + x, 0) / g.rates.length * 100).toFixed(2) : null })).sort((a, b) => (b.ort_oran ?? -1) - (a.ort_oran ?? -1) || b.ort_etkilesim - a.ort_etkilesim); };
  const sorted = [...items].sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0) || b.eng - a.eng);
  const pick = (r) => ({ post_id: r.post_id, baslik: clip(r.title || r.caption, 80), platform: r.platform, sutun: r.pillar, etkilesim: r.eng, oran: r.rate != null ? +(r.rate * 100).toFixed(2) : null });
  return { ornek: items.length, toplam_etkilesim: items.reduce((s, x) => s + x.eng, 0), toplam_erisim: items.reduce((s, x) => s + x.base, 0),
    sutun: group('pillar'), platform: group('platform'), format: group('format'), sablon: group('template'), gun: group('dow'), saat: group('hour'), uzunluk: group('len'),
    en_iyi: sorted.slice(0, 5).map(pick), en_zayif: sorted.slice(-3).reverse().map(pick) };
}
// İçerik planına eklenen ajans bağlamı (DNA + strateji + tema + öğrenilenler)
export function agencyContextText({ dna, strategy, theme, insight, lessons = [] }) {
  const parts = [];
  if (dna?.profile) parts.push(`Marka DNA: vaat "${clip(dna.profile.vaat, 200)}"; ton: ${clip(dna.profile.ses?.ton, 200)}; farklılaştırıcılar: ${arr(dna.profile.farklilastiricilar, 4).join('; ')}; yasaklar: ${arr(dna.profile.yasaklar, 6).join('; ')}`);
  if (strategy) parts.push(`Aktif strateji (${clip(strategy.ad, 80)}): amaç ${clip(strategy.amac, 300)}. İçerik karışımı: ${arr(strategy.icerik_karisimi, 8).map(x => `${x.sutun} %${x.oran} (${x.format})`).join(', ')}. Yayın ritmi: ${arr(strategy.yayin_ritmi, 6).map(x => `${x.kanal} haftada ${x.haftalik} ${(x.saatler || []).join('/')}`).join(', ')}. Deneyler: ${arr(strategy.deneyler, 3).map(d => d.hipotez).join(' | ')}`);
  if (theme) parts.push(`Tasarım teması "${clip(theme.ad, 60)}": ${clip(theme.konsept, 200)}; fotoğraf: ${clip(theme.fotograf, 200)}; yapma: ${arr(theme.yapma, 4).join(', ')}`);
  if (insight) parts.push(`Son performans içgörüsü: ${clip(insight.ozet, 400)} Öneriler: ${arr(insight.oneriler, 4).join(' | ')}`);
  if (lessons.length) parts.push(`Ekibin öğrendikleri: ${lessons.slice(0, 8).join(' | ')}`);
  return parts.length ? `Ajans bağlamı (buna uy):\n- ${parts.join('\n- ')}` : '';
}

// ---------- Süreç hattı ve otomatik pilot ----------
export const STAGES = [
  ['dna', 'Marka DNA', 'Müşteriyle dinamik soru görüşmesi'], ['rapor', 'Rapor ve yol haritası', 'Detaylı analiz, 90 günlük plan'], ['strateji', 'Strateji', 'Hedef, taktik, deney'],
  ['moodboard', 'Tasarım teması', 'Moodboard, palet, tipografi'], ['plan', 'İçerik planı', 'Aylık takvim ve metinler'], ['uretim', 'Üretim', 'Görseller: dahili AI, istem + zip, Canva'],
  ['yayin', 'Yayın', 'Onaylı gönderiler kanallara'], ['olcum', 'Ölçüm ve öğrenme', 'Etkileşim → içgörü → strateji'],
];
// s: { dna:'yok|devam|tamam', rapor/strateji/moodboard: null|{status}, nextMonthPosts, monthPosts, needMedia, approvedWaiting, published30, insightAgeDays, metricsCount }
export function pipeline(s) {
  const doc = (d) => !d ? 'yok' : d.status === 'onaylandi' ? 'tamam' : d.status === 'duzeltme' ? 'duzeltme' : 'bekliyor';
  const st = {
    dna: s.dna === 'tamam' ? 'tamam' : s.dna === 'devam' ? 'devam' : 'yok', rapor: doc(s.rapor), strateji: doc(s.strateji), moodboard: doc(s.moodboard),
    plan: s.monthPosts > 0 ? 'tamam' : 'yok', uretim: s.monthPosts > 0 && !s.needMedia ? 'tamam' : s.monthPosts > 0 ? 'devam' : 'yok',
    yayin: s.published30 > 0 ? 'tamam' : s.approvedWaiting > 0 ? 'devam' : 'yok', olcum: s.insightAgeDays != null && s.insightAgeDays <= 14 ? 'tamam' : s.metricsCount > 0 ? 'devam' : 'yok',
  };
  const next = st.dna !== 'tamam' ? { stage: 'dna', who: 'insan', text: st.dna === 'devam' ? 'DNA görüşmesi sürüyor; müşteri ya da siz cevaplamaya devam edin.' : 'Marka DNA görüşmesini başlatın ya da müşteriye bağlantı gönderin.' }
    : st.rapor === 'yok' ? { stage: 'rapor', who: 'stratejist', text: 'Strateji Direktörü raporu ve yol haritasını yazacak.' }
    : st.rapor !== 'tamam' ? { stage: 'rapor', who: 'insan', text: 'Raporu inceleyip onaylayın ya da düzeltme isteyin.' }
    : st.strateji === 'yok' ? { stage: 'strateji', who: 'stratejist', text: 'Strateji Direktörü dijital stratejiyi yazacak.' }
    : st.strateji !== 'tamam' ? { stage: 'strateji', who: 'insan', text: 'Stratejiyi onaylayın.' }
    : st.moodboard === 'yok' ? { stage: 'moodboard', who: 'sanat', text: 'Sanat Yönetmeni tasarım temalarını hazırlayacak.' }
    : st.moodboard !== 'tamam' ? { stage: 'moodboard', who: 'insan', text: 'Bir tasarım teması seçin.' }
    : st.plan === 'yok' ? { stage: 'plan', who: 'icerik', text: 'İçerik Stratejisti bu ayın planını hazırlayacak.' }
    : st.uretim !== 'tamam' ? { stage: 'uretim', who: 'insan', text: 'Görselsiz gönderiler için görsel üretin: dahili AI, istem paketi + zip ya da Canva.' }
    : s.drafts > 0 ? { stage: 'yayin', who: 'insan', text: `${s.drafts} taslak gönderi var: gözden geçirip onaya gönderin.` }
    : st.olcum !== 'tamam' && s.metricsCount > 0 ? { stage: 'olcum', who: 'performans', text: 'Performans Analisti etkileşimden içgörü çıkaracak.' }
    : { stage: 'yayin', who: 'insan', text: 'Onay bekleyen gönderileri onaylayın; bağlı kanallarda zamanı gelince otomatik paylaşılır.' };
  return { st, next };
}
// Otomatik pilotun bu turda çalıştıracağı ajan işleri (insan onayı gereken yerde durur)
export function autopilotActions(s, { now = new Date(), settings = {} } = {}) {
  const out = []; const { st } = pipeline(s); const day = new Date(now.getTime() + 3 * 3600e3).getUTCDate();
  if (st.dna !== 'tamam') return out;
  if (st.rapor === 'yok') return [{ task: 'rapor' }];
  if (st.rapor !== 'tamam') return out;
  if (st.strateji === 'yok') return [{ task: 'strateji' }];
  if (st.strateji !== 'tamam') return out;
  if (st.moodboard === 'yok') out.push({ task: 'moodboard' });
  if (settings.plan !== false) {
    if (s.monthPosts === 0) out.push({ task: 'plan', month: 'bu' });
    else if (day >= (settings.planDay || 20) && s.nextMonthPosts === 0) out.push({ task: 'plan', month: 'gelecek' });
  }
  if (s.metricsCount >= 3 && (s.insightAgeDays == null || s.insightAgeDays >= 7)) out.push({ task: 'icgoru' });
  if (s.improveDue?.length) for (const a of s.improveDue.slice(0, 2)) out.push({ task: 'gelistir', agent: a });
  return out;
}

// ---------- Agent puan kartı ----------
export function scorecard(runs = []) {
  const done = runs.filter(r => r.status === 'bitti');
  const avg = (xs) => xs.length ? +(xs.reduce((s, x) => s + x, 0) / xs.length).toFixed(1) : null;
  const self = avg(done.map(r => r.score).filter(x => x != null)); const human = avg(done.map(r => r.human_score).filter(x => x != null));
  const decided = done.filter(r => r.outcome === 'onaylandi' || r.outcome === 'duzeltme');
  const approval = decided.length ? Math.round(decided.filter(r => r.outcome === 'onaylandi').length / decided.length * 100) : null;
  // Kalibrasyon: öz puan (10'luk) yönetici puanıyla (5'lik → 10'luk) ne kadar örtüşüyor
  const pairs = done.filter(r => r.score != null && r.human_score != null);
  const gap = pairs.length ? avg(pairs.map(r => r.score - r.human_score * 2)) : null;
  const errors = runs.filter(r => r.status === 'hata').length;
  const health = !runs.length ? 0 : Math.round(Math.max(0, Math.min(100, (human != null ? human * 20 : self != null ? self * 10 : 60) * 0.6 + (approval ?? 70) * 0.4 - errors * 3)));
  return { runs: runs.length, done: done.length, errors, self, human, approval, gap, health };
}

// ---------- ZIP okuyucu (yalnız saklanan ve deflate; bağımlılık yok) ----------
export function readZip(buf, { maxFiles = 200, maxTotal = 200 * 1024 * 1024 } = {}) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) throw new Error('Geçerli bir zip dosyası değil.');
  let eocd = -1; for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Geçerli bir zip dosyası değil.');
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const out = []; let total = 0;
  if (count > maxFiles) throw new Error(`Zip içinde en çok ${maxFiles} dosya olabilir.`);
  for (let i = 0; i < count; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Zip dizini bozuk.');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), usize = buf.readUInt32LE(p + 24), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.slice(p + 46, p + 46 + nlen).toString('utf8'); p += 46 + nlen + xlen + clen;
    if (name.endsWith('/') || name.startsWith('__MACOSX/') || name.split('/').pop().startsWith('.')) continue;
    if (off + 30 > buf.length || buf.readUInt32LE(off) !== 0x04034b50) throw new Error('Zip içeriği bozuk.');
    const ds = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28); const raw = buf.slice(ds, ds + csize);
    total += usize; if (total > maxTotal) throw new Error('Zip açıldığında çok büyük.');
    let data; if (method === 0) data = raw; else if (method === 8) data = zlib.inflateRawSync(raw, { maxOutputLength: Math.max(usize, 1) + 1024 }); else continue;
    out.push({ name: name.split('/').pop(), path: name, data });
  }
  return out;
}
// Zip'teki dosyanın hangi gönderiye ait olduğu: P123-1.png, p123_kapak.jpg, 123.png
export const postIdFromName = (n) => { const m = /^p?(\d{1,9})(?=[-_. ]|$)/i.exec(String(n).split('/').pop().replace(/\.[a-z0-9]+$/i, '')); return m ? Number(m[1]) : null; };

// ---------- Deneme (SOCIAL_AI_MOCK=1) cevapları ----------
export function mockAgent(task, ctx = {}) {
  const self = { oz_degerlendirme: { puan: 7, guclu: 'Markaya özgü öneriler', eksik: 'Rakip verisi doğrulanmalı', ders: 'Rakipleri cevaplardan daha net çıkar' } };
  if (task === 'dna_soru') { const n = ctx.n || 0; if (n >= DNA_MIN) return { bitti: true }; const b = DNA_BANK[n % DNA_BANK.length]; return { ...b, aciklama: 'Deneme sorusu', bitti: false }; }
  if (task === 'dna_profil') return { ozet: 'Deneme DNA özeti: mahalle sıcaklığında, özenli bir marka.', misyon: 'Günlük ritüelleri güzelleştirmek', vaat: 'Her gün aynı özen', degerler: ['Özen', 'Samimiyet'], arketip: 'Bakıcı', ses: { ton: 'Samimi, sıcak', yap: ['Kısa cümle'], yapma: ['Abartı'], ornek_cumleler: ['Bugün ne içiyoruz?'] }, personalar: [{ ad: 'Elif', profil: '28, ofis çalışanı', ihtiyac: 'Hızlı ve kaliteli', itiraz: 'Fiyat', kanal: 'Instagram' }], farklilastiricilar: ['Taze kavrum'], rakipler: [{ ad: 'Zincir kafeler', not: 'Standart' }], icerik_sutunlari: ['Ürün', 'Ekip', 'İpuçları', 'Topluluk'], yasaklar: ['en ucuz'], gorsel: { his: 'Sıcak ve doğal', renk_ipuclari: ['toprak tonları'], fotograf: 'Gün ışığı' }, hedefler: [{ hedef: 'Bilinirlik', olcut: 'Erişim' }], varsayimlar: ['Bütçe sınırlı'], emoji: '☕', kisilik_olcek: { samimi_resmi: 20, eglenceli_ciddi: 40, cesur_temkinli: 55, modern_geleneksel: 45, sade_gosterisli: 25 }, ...self };
  if (task === 'rapor') return { baslik: 'Deneme raporu', puanlar: { marka_netligi: 72, icerik_kalitesi: 58, duzen: 35, etkilesim: 44, dijital_varlik: 50, donusum: 30 }, yonetici_ozeti: 'Deneme yönetici özeti. Marka güçlü bir topluluk potansiyeline sahip.', durum: { guclu: ['Samimi ses'], zayif: ['Düzensiz paylaşım'], firsat: ['Reels'], tehdit: ['Zincirler'] }, hedef_kitle: [{ segment: 'Genç profesyoneller', icgoru: 'Ritüel arıyor', mesaj: 'Günün molası' }], rakip_analizi: [{ rakip: 'Zincir kafe', yaklasim: 'Kampanya', bosluk: 'Kişisel hikâye' }], konumlandirma: 'Mahallenin özenli kahvecisi.', kanal_stratejisi: [{ kanal: 'instagram', rol: 'Ana vitrin', siklik: 'haftada 4', formatlar: ['reels', 'carousel'], kpi: 'Kaydetme' }], icerik_sutunlari: [{ ad: 'Ürün', amac: 'Satış', oran: 40, ornekler: ['Yeni harman'] }, { ad: 'Ekip', amac: 'Güven', oran: 30, ornekler: ['Barista'] }], dijital_pazarlama: [{ alan: 'Reklam', oneri: 'Yakın çevre reklamı', oncelik: 'yuksek' }], kpi: [{ metrik: 'Etkileşim oranı', baslangic: 'ölçülecek', hedef: '%4', sure: '90 gün' }], yol_haritasi: [{ donem: '0-30 gün', odak: 'Temel', isler: ['Profil düzeni'] }, { donem: '31-60 gün', odak: 'Büyüme', isler: ['Reels serisi'] }, { donem: '61-90 gün', odak: 'Dönüşüm', isler: ['Kampanya'] }], riskler: ['Süreklilik'], ...self };
  if (task === 'strateji') return { ad: 'Deneme stratejisi', donem: 'Ocak-Mart', amac: 'Bilinirlik ve sadakat', hedefler: [{ hedef: 'Etkileşim', metrik: 'oran', deger: '%4' }], taktikler: [{ ad: 'Barista serisi', aciklama: 'Haftalık reels', kanal: 'instagram', siklik: 'haftada 1' }], icerik_karisimi: [{ sutun: 'Ürün', oran: 40, format: 'reels' }, { sutun: 'Ekip', oran: 30, format: 'carousel' }], yayin_ritmi: [{ kanal: 'instagram', haftalik: 4, saatler: ['19:30'] }], deneyler: [{ hipotez: 'Akşam paylaşımı daha çok kaydedilir', test: 'Sabah vs akşam', metrik: 'kaydetme', sure: '2 hafta' }], kampanyalar: [], riskler: [], ...self };
  if (task === 'moodboard') return { temalar: [{ ad: 'Toprak', konsept: 'Sıcak, doğal, el yapımı.', palet: [{ ad: 'Kahve', hex: '#4A2E1F', rol: 'ana' }, { ad: 'Krem', hex: '#F4EBDD', rol: 'zemin' }, { ad: 'Bakır', hex: '#B8693D', rol: 'vurgu' }, { ad: 'Mürekkep', hex: '#1E1A17', rol: 'metin' }, { ad: 'Adaçayı', hex: '#8A9A7B', rol: 'destek' }], tipografi: { baslik: 'Serif, sıcak', metin: 'Sade sans', not: '' }, fotograf: 'Gün ışığı, yakın çekim', kompozisyon: 'Bol boşluk', doku: 'Kâğıt', anahtar_kelimeler: ['sıcak', 'el yapımı'], yap: ['Doğal ışık'], yapma: ['Stok fotoğraf'], istemler: ['Close-up of a ceramic coffee cup on oak table, morning window light, warm tones, no text'] }, { ad: 'Gece', konsept: 'Koyu ve premium.', palet: [{ ad: 'Gece', hex: '#0B0D12', rol: 'ana' }, { ad: 'Şampanya', hex: '#E2BE7A', rol: 'vurgu' }, { ad: 'Kâğıt', hex: '#F7F4EE', rol: 'zemin' }, { ad: 'Mürekkep', hex: '#141A22', rol: 'metin' }], tipografi: { baslik: 'Geometrik', metin: 'Inter' }, fotograf: 'Düşük anahtar', kompozisyon: 'Merkez', doku: 'Mat', anahtar_kelimeler: ['premium'], yap: [], yapma: [], istemler: [] }], ...self };
  if (task === 'istem') return { ogeler: (ctx.posts || []).map(p => ({ post_id: p.id, dosya: `P${p.id}-1.png`, istem: `Deneme istemi P${p.id}`, negatif: 'text, logo', oran: '1:1', not: '' })), ...self };
  if (task === 'icgoru') return { ozet: 'Deneme içgörüsü: akşam paylaşımları öne çıkıyor.', bulgular: [{ bulgu: 'Akşam daha iyi', kanit: 'ort. oran' }], oneriler: ['Akşam 19:30'], strateji_guncellemesi: 'Ritmi akşama kaydır', dersler: [{ ajan: 'icerik', ders: 'Ana gönderileri 19:00-21:00 arasına koy' }], ...self };
  if (task === 'gelistir') return { degerlendirme: 'Deneme değerlendirmesi.', calisma_notu: '- Önce DNA ve stratejiyi oku\n- Somut örnek ver', yeni_dersler: ['Her öneriye ölçüt ekle'], emekli_dersler: [], puan: 7 };
  return {};
}
