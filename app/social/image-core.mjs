// Arvela Social 0.13 — gerçekçi paylaşım görseli: biçime uygun boyut, markanın görsel dili ve yapay zekâ kalite kontrolü.
// Saf modül (veritabanısız). Test: tests/social_image.test.mjs
// Akış: istem → görsel → Claude görseli (ve referans fotoğrafları) inceler → puan düşükse düzeltmelerle bir kez daha üretilir → en iyisi kaydedilir.
import { maskPII } from './ai-core.mjs';

// Biçimin gerçek oranı (16'nın katı, GPT Image özel boyut); model kabul etmezse standart boyuta düşülür
export const IMAGE_SIZE = { kare: '1024x1024', dikey: '1088x1360', hikaye: '1008x1792' };
export const BASE_SIZE = { kare: '1024x1024', dikey: '1024x1536', hikaye: '1024x1536' };
export const sizeFor = (format) => ({ size: IMAGE_SIZE[format] || IMAGE_SIZE.kare, fallback: BASE_SIZE[format] || BASE_SIZE.kare });

export const QC_PASS = 75; // bu puanın altı yeniden üretilir
export const MAX_TRIES = 2; // ilk üretim + en çok bir düzeltme (maliyet denetimi)
export const QC_MAX_BYTES = 3_600_000; // incelemeye gönderilecek görsel üst sınırı (base64 ≈ 4,8 MB)

const str = (v, n = 400) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// Markanın görsel dili: DNA'daki görsel his ve fotoğraf notu + seçili tasarım temasının fotoğraf/kompozisyon/yapma listesi
export function lookOf(dna, theme) {
  const g = dna?.body?.gorsel || {}; const t = theme || dna?.theme || null; const parts = [];
  if (str(g.his)) parts.push(`his: ${str(g.his, 160)}`);
  if (str(g.fotograf)) parts.push(`fotoğraf: ${str(g.fotograf, 200)}`);
  if (t) {
    if (str(t.fotograf)) parts.push(`tema fotoğraf dili: ${str(t.fotograf, 200)}`);
    if (str(t.kompozisyon)) parts.push(`kompozisyon: ${str(t.kompozisyon, 160)}`);
    const no = (Array.isArray(t.yapma) ? t.yapma : []).map(x => str(x, 60)).filter(Boolean).slice(0, 5);
    if (no.length) parts.push(`kaçın: ${no.join(', ')}`);
  }
  return maskPII(parts.join(' · ')).slice(0, 700);
}

// Biçime göre kadraj: platform arayüzü ve şablon yazısı konunun üstüne binmesin
const FRAME = {
  kare: 'Kare kadraj: ana konu merkezde dengeli, kenarlardan kesilmesin.',
  dikey: 'Dikey 4:5 kadraj: ana konu ortada, üstte ve altta nefes payı bırak; konu kenarlardan kesilmesin.',
  hikaye: 'Dikey 9:16 hikâye kadrajı: ana konu orta bölümde; üstteki %14 ve alttaki %20 alan sade kalsın (uygulama düğmeleri oraya gelir).',
};

// Fotoğraf gerçekçiliği yönergesi (istemin sonuna eklenir)
export function realismText({ format = 'kare', look = '', fix = '' } = {}) {
  return `Gerçek bir fotoğraf gibi görünmeli: profesyonel fotoğraf makinesiyle çekilmiş (50 mm objektif, doğal alan derinliği), gerçek ışık ve tutarlı gölgeler, malzemelerin gerçek dokusu (kumaş lifi, ahşap damarı, cam ve metal yansıması), hafif doğal kusurlar. Bilgisayar çizimi, 3B render, plastik ya da cilalı yüzey, aşırı doygun renk, yapay parlama, eğrilmiş ya da erimiş nesne, bozuk el ve parmak olmasın. ${FRAME[format] || FRAME.kare}${look ? ` Markanın görsel dili: ${look}.` : ''}${fix ? ` Önceki denemede düzeltilecekler: ${str(fix, 600)}.` : ''}`;
}

// ---------- Kalite kontrolü (Claude görseli inceler) ----------
// n: { library, refs, logo } referans sayıları; görseller sırasıyla: [üretilen, ...referanslar]
export function qcPrompt({ brief = '', format = 'kare', look = '', products = [], library = 0, refs = 0, logo = false } = {}) {
  const nRef = library + refs + (logo ? 1 : 0);
  const refText = nRef ? `İlk görsel incelenecek ÜRETİLEN görseldir. Sonraki ${nRef} görsel referanstır: ${[library ? `${library} marka kütüphanesi fotoğrafı` : '', refs ? `${refs} gerçek ürün fotoğrafı (${products.slice(0, refs).map(p => maskPII(p.name)).join('; ')})` : '', logo ? 'son görsel marka logosu' : ''].filter(Boolean).join(', ')}.` : 'Tek görsel var: üretilen görsel. Referans yok.';
  return {
    system: 'Sen titiz bir reklam fotoğrafı editörüsün. Yapay zekâ ile üretilmiş sosyal medya görsellerini yayından önce denetlersin. Gerçek fotoğraftan ayırt edilebilen her kusuru yakalarsın; ama kusursuz görsele kusur uydurmazsın. Yalnız JSON yanıt verirsin.',
    prompt: `${refText}
Görsel brifi: ${maskPII(str(brief, 900)) || '-'}
Biçim: ${format}.${look ? ` Markanın görsel dili: ${look}.` : ''}

Üretilen görseli 0–10 arası puanla:
- gercekcilik: gerçek bir fotoğraf mı? Işık/gölge tutarlılığı, doku, perspektif, bozuk el/yüz/nesne, plastik ya da render görünümü.
- urun: ${nRef ? 'referanslardaki ürün(ler) biçim, renk, malzeme ve üzerindeki baskı/etiket olarak birebir aynı mı? Değiştirilmiş, yeniden çizilmiş ya da referansta olmayan ürün eklenmişse düşük puan.' : 'referans olmadığı için null yaz.'}
- temizlik: anlamsız harf/yazı, uydurma logo, filigran, çerçeve yok mu? (ürünün kendi orijinal baskısı kusur değildir)
- uyum: brife ve marka diline uyuyor mu, kadraj biçime uygun mu, ana konu kesilmiş mi?
Sorunları kısa Türkçe maddelerle yaz. "duzeltme" alanına, aynı görseli yeniden üretirken isteme eklenecek kısa ve somut düzeltme talimatını yaz (sorun yoksa boş bırak).
JSON: {"gercekcilik":0,"urun":null,"temizlik":0,"uyum":0,"sorunlar":["…"],"duzeltme":"…"}`,
  };
}

const sc = (v) => { if (v === null || v === undefined || v === '') return null; const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : null; };
// Kontrol sonucunu toplam puana çevirir. Ürün değişmişse ya da görselde yazı/logo varsa puan ne olursa olsun geçmez.
export function normalizeQc(j) {
  if (!j || typeof j !== 'object') return null;
  const o = { gercekcilik: sc(j.gercekcilik), urun: sc(j.urun), temizlik: sc(j.temizlik), uyum: sc(j.uyum) };
  if (o.gercekcilik === null || o.temizlik === null || o.uyum === null) return null;
  const w = o.urun === null ? [[o.gercekcilik, 0.5], [o.temizlik, 0.25], [o.uyum, 0.25]] : [[o.gercekcilik, 0.35], [o.urun, 0.35], [o.temizlik, 0.15], [o.uyum, 0.15]];
  const puan = Math.round(w.reduce((s, [v, k]) => s + v * k, 0) * 10);
  const sorunlar = (Array.isArray(j.sorunlar) ? j.sorunlar : []).map(x => str(x, 160)).filter(Boolean).slice(0, 6);
  const gecti = puan >= QC_PASS && o.temizlik > 4 && (o.urun === null || o.urun > 5);
  return { puan, gecti, olcut: o, sorunlar, duzeltme: str(j.duzeltme, 600) };
}

// Denemeler arasından en iyisi: geçen varsa geçen, yoksa en yüksek puan; kontrol edilemeyen (qc=null) en sona
export function pickBest(tries) {
  const score = (t) => t.qc ? (t.qc.gecti ? 1000 : 0) + t.qc.puan : -1;
  return [...tries].sort((a, b) => score(b) - score(a))[0] || null;
}

// Ekranda puan rozeti tonu
export const qcTone = (qc) => !qc ? '' : qc.gecti ? 'ok' : qc.puan >= 60 ? 'warn' : 'bad';
export const qcLabel = (qc) => !qc ? 'Kontrol edilmedi' : `${qc.gecti ? '✓' : '⚠'} Kalite ${qc.puan}/100`;
