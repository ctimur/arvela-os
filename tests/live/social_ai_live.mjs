// Arvela Social — gerçek modelle uçtan uca ajan testi (CI'da elle ya da ilgili dosya değişince çalışır; ANTHROPIC_API_KEY gerekir).
// Üretimdeki ayarların aynısıyla (model, çaba, düşünme, max_tokens) tüm ajan işlerini sırayla koşar ve normalize çıktıyı doğrular.
// Hayalî bir marka kullanılır; gerçek müşteri verisi yoktur. Çıktı içeriği loga yazılmaz, yalnız özet ve süre.
import { claudeCall, claudeJson } from '../../app/social/llm.mjs';
import { planPrompt, textPrompt, normalizePlan, normalizeOptions } from '../../app/social/ai-core.mjs';
import { agentSystem, dnaQuestionPrompt, normalizeQuestion, dnaProfilePrompt, reportPrompt, strategyPrompt, moodboardPrompt, promptPackPrompt, insightPrompt,
  improvePrompt, normalizeDoc, normalizeSelf, analyzeEngagement, DNA_BANK } from '../../app/social/agents-core.mjs';

const key = process.env.ANTHROPIC_API_KEY; if (!key) { console.log('ANTHROPIC_API_KEY yok; canlı test atlandı.'); process.exit(0); }
const MODEL = process.env.SOCIAL_AI_MODEL || 'claude-sonnet-5-5', DEEP = process.env.SOCIAL_AI_MODEL_DEEP || 'claude-opus-5-5';
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const call = (o) => claudeCall({ ...o, key });
// Üretimdeki callAgent ile aynı ayarlar (agency-run.mjs)
const agent = (name, task, prompt, { deep = false, maxTokens = 6000 } = {}) =>
  claudeJson(call, { system: agentSystem(name), prompt, maxTokens, model: deep ? DEEP : MODEL, effort: task === 'dna_soru' ? 'low' : 'medium', think: deep });

const brand = { id: 1, name: 'Deneme Kırtasiye', sector: 'Kırtasiye ve ofis malzemesi e-ticaret', website: 'https://ornek.example', offer: 'Ofis ve okul kırtasiyesi, kişiye özel baskılı defter',
  audience: 'Küçük ofisler ve öğretmenler', tone: 'Samimi, uzman', pillars: [], emoji: true, language: 'tr' };
const answers = DNA_BANK.map((q, i) => ({ konu: q.konu, soru: q.soru, cevap: [
  'Mahallede başlayan bir kırtasiye; 2019\'da internete taşındık. Kişiye özel defter baskısıyla tanındık.', 'Orta segment', 'Küçük ofis sahipleri ve öğretmenler; hızlı teslimat ve baskı kalitesi için geliyorlar.',
  'Büyük pazar yerleri ve yerel kırtasiyeler. Çok kurumsal ve soğuk hesaplara benzemek istemiyoruz.', 'Aynı gün kargo ve tek adetten kişiye özel baskı.', 'Samimi, Uzman, Yenilikçi',
  'Minimal ve ferah, Canlı ve renkli', 'Satış / talep, Bilinirlik', 'Instagram var ama son bir yıldır düzensiz.', 'Rakip adı anılmaz; fiyat karşılaştırması yapılmaz. Ürün fotoğrafları bizde var.'][i] }));

const results = []; let dna, report, strategy, mood, plan;
async function step(name, fn) {
  if (only.length && !only.includes(name)) return;
  const t = Date.now();
  try { const info = await fn(); results.push({ name, ok: true, s: ((Date.now() - t) / 1000).toFixed(1), info }); console.log(`OK   ${name} · ${((Date.now() - t) / 1000).toFixed(1)} sn · ${info}`); }
  catch (e) { results.push({ name, ok: false }); console.log(`HATA ${name} · ${((Date.now() - t) / 1000).toFixed(1)} sn · ${e.message}`); }
}
const tokInfo = (tok) => `${tok.model} · çıktı ${tok.out} belirteç · durma ${tok.stop}`;
const need = (c, m) => { if (!c) throw new Error(m); };

await step('dna_soru', async () => {
  const { json, tok } = await agent('analist', 'dna_soru', dnaQuestionPrompt(brand, answers.slice(0, 3)), { maxTokens: 1500 });
  const q = normalizeQuestion(json, answers.slice(0, 3)); need(q.soru && !DNA_BANK.some(b => b.soru === q.soru), 'Soru üretilmedi (yedek soru bankasına düştü).');
  return `${q.tur} · ${tokInfo(tok)}`;
});
await step('dna_profil', async () => {
  const { json, tok } = await agent('analist', 'dna_profil', dnaProfilePrompt(brand, answers), { deep: true, maxTokens: 10000 });
  dna = normalizeDoc('dna', json); need(dna, 'DNA profili eksik.'); need(Object.keys(dna.kisilik_olcek).length === 5, 'Kişilik ölçeği eksik.');
  need(normalizeSelf(json).puan, 'Öz değerlendirme yok.'); return `${dna.icerik_sutunlari.length} sütun · ${tokInfo(tok)}`;
});
// Hazır marka kılavuzundan (görüşmesiz) DNA: kılavuzdaki renk kodu DNA'ya taşınmalı (kurgusal kılavuz)
await step('dna_kilavuz', async () => {
  const guide = 'DENEME KIRTASİYE MARKA KILAVUZU\n1. DNA: Okul ve ofis için güvenilir, sade, yardımsever kırtasiye markası.\n2. Renkler: Ana lacivert #1B2A6B, vurgu turuncu #F28C28, zemin beyaz #FFFFFF.\n3. Logo: Logo yeniden çizilmez, yapay zekâ ile üretilmez; yalnız orijinal dosya kullanılır.\n4. Tasarım çizgisi: Düz zemin, tek ürün kahraman, bol boşluk.\n5. İçerik karışımı: %40 ürün, %30 ipucu, %20 kampanya, %10 marka hikâyesi.\n6. Yasaklar: Rakip adı, fiyat karşılaştırması, abartılı vaat.';
  const { json, tok } = await agent('analist', 'dna_profil', dnaProfilePrompt({ ...brand, guide }, []), { deep: true, maxTokens: 10000 });
  const d = normalizeDoc('dna', json); need(d, 'Kılavuzdan DNA eksik.');
  need(JSON.stringify(d).toUpperCase().includes('#1B2A6B'), 'Kılavuzdaki renk kodu DNA\'ya taşınmadı.'); return `${d.icerik_sutunlari.length} sütun · ${tokInfo(tok)}`;
});
const dnaRow = () => ({ profile: dna || {}, answers });
await step('rapor', async () => {
  const { json, tok } = await agent('stratejist', 'rapor', reportPrompt({ brand, dna: dnaRow(), accounts: [{ platform: 'instagram' }] }), { deep: true, maxTokens: 12000 });
  report = normalizeDoc('rapor', json); need(report, 'Rapor eksik.'); need(Object.keys(report.puanlar).length >= 5, 'Puanlar eksik.'); return `${report.yol_haritasi.length} dönem · ${tokInfo(tok)}`;
});
await step('strateji', async () => {
  const { json, tok } = await agent('stratejist', 'strateji', strategyPrompt({ brand, dna: dnaRow(), report: report || {}, accounts: [{ platform: 'instagram' }] }), { deep: true, maxTokens: 9000 });
  strategy = normalizeDoc('strateji', json); need(strategy, 'Strateji eksik.'); return `${strategy.taktikler.length} taktik · ${tokInfo(tok)}`;
});
await step('moodboard', async () => {
  const { json, tok } = await agent('sanat', 'moodboard', moodboardPrompt({ brand, dna: dnaRow(), strategy }), { maxTokens: 8000 });
  mood = normalizeDoc('moodboard', json); need(mood, 'Tema yok ya da paletler geçersiz.'); return `${mood.temalar.length} tema · ${tokInfo(tok)}`;
});
await step('plan', async () => {
  const month = new Date(Date.now() + 32 * 864e5).toISOString().slice(0, 7);
  const pr = planPrompt({ brand, accounts: [{ platform: 'instagram' }], month, count: 8, platforms: ['instagram'], focus: null, today: new Date().toISOString().slice(0, 10), context: '' });
  const { json, tok } = await claudeJson(call, { ...pr, model: MODEL, maxTokens: Math.min(24000, 1500 + 8 * 800) });
  plan = normalizePlan(json.gonderiler, { month, platforms: ['instagram'], pillars: [] }); need(plan.length >= 6, `Plan kısa: ${plan.length}`); return `${plan.length} gönderi · ${tokInfo(tok)}`;
});
await step('metin', async () => {
  const post = { title: 'Kişiye özel defter', caption: 'Yeni dönem defterleriniz hazır.', platforms: ['instagram'], pillar: 'Ürün' };
  const { json, tok } = await claudeJson(call, { ...textPrompt({ brand, accounts: [{ platform: 'instagram' }], post, op: 'iyilestir', note: '', max: 2200 }), model: MODEL, maxTokens: 4000, effort: 'low' });
  const o = normalizeOptions(json, 2200); need(o.length >= 2, 'Seçenek yok.'); return `${o.length} seçenek · ${tokInfo(tok)}`;
});
await step('istem', async () => {
  const posts = (plan || [{ title: 'Defter', caption: 'Yeni defter', visual_brief: 'Masada defter', format: 'kare' }]).slice(0, 4).map((p, i) => ({ id: 100 + i, title: p.title, caption: p.caption, visual_brief: p.visual_brief, format: p.format || 'kare' }));
  const { json, tok } = await agent('sanat', 'istem', promptPackPrompt({ brand, dna: dnaRow(), theme: mood?.temalar?.[0], posts, engine: 'chatgpt' }), { maxTokens: Math.min(16000, 1500 + posts.length * 600) });
  const d = normalizeDoc('istem', json); need(d && d.ogeler.length >= posts.length, 'İstemler eksik.'); return `${d.ogeler.length} istem · ${tokInfo(tok)}`;
});
await step('icgoru', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ post_id: i + 1, platform: 'instagram', pillar: ['Ürün', 'İpucu', 'Topluluk'][i % 3], format: 'kare', template: 'kapak',
    published_at: new Date(Date.now() - (i + 1) * 3 * 864e5).toISOString(), caption: 'Deneme', hashtags: '#a #b', title: `Gönderi ${i + 1}`, metrics: { likes: 20 + i * 7, comments: i % 4, saved: i % 3, reach: 500 + i * 40 } }));
  const { json, tok } = await agent('performans', 'icgoru', insightPrompt({ brand, analysis: analyzeEngagement(rows), strategy }), { maxTokens: 5000 });
  const d = normalizeDoc('icgoru', json); need(d, 'İçgörü eksik.'); return `${d.oneriler.length} öneri · ${tokInfo(tok)}`;
});
await step('gelistir', async () => {
  const runs = [{ id: 1, task: 'rapor', score: 7, human_score: 3, feedback: 'Rakip bölümü yüzeysel', self_review: { eksik: 'Rakip verisi' } }, { id: 2, task: 'strateji', score: 8, human_score: 4 }];
  const { json, tok } = await agent('stratejist', 'gelistir', improvePrompt({ agent: 'stratejist', playbook: '', runs, lessons: ['Rakipleri net yaz'] }), { maxTokens: 3000 });
  need(String(json.calisma_notu || '').trim(), 'Çalışma notu yok.'); return tokInfo(tok);
});

// Görsel üretimi (OpenAI): anahtar varsa tek kare, üretimdeki ayarlarla tek kare
if (process.env.OPENAI_API_KEY) await step('gorsel', async () => {
  const { imageCall } = await import('../../app/social/llm.mjs');
  const t = Date.now(); const r = await imageCall({ prompt: 'Minimal flat lay of a blank notebook and a pencil on a white desk, soft daylight. No text, no logo.', size: '1024x1024', key: process.env.OPENAI_API_KEY });
  need(r.buf.length > 1000, 'Görsel boş geldi.'); globalThis.__refImg = r.buf; return `${r.model} · ${(r.buf.length / 1024).toFixed(0)} KB · ${((Date.now() - t) / 1000).toFixed(1)} sn`;
});
// Ürün referanslı görsel (/images/edits): bir önceki karedeki defter gerçek ürün yerine geçer
if (process.env.OPENAI_API_KEY) await step('gorsel_ref', async () => {
  const { imageCall } = await import('../../app/social/llm.mjs');
  need(globalThis.__refImg, 'Referans görsel yok (gorsel adımı geçmedi).');
  const t = Date.now(); const r = await imageCall({ prompt: 'Place the exact notebook from the reference photo on a modern office desk next to a coffee cup, soft morning light. Keep the product identical. No added text.', size: '1024x1024', key: process.env.OPENAI_API_KEY, refs: [{ buf: globalThis.__refImg, mime: 'image/png' }] });
  need(r.buf.length > 1000, 'Görsel boş geldi.'); return `${r.model} · ${(r.buf.length / 1024).toFixed(0)} KB · ${((Date.now() - t) / 1000).toFixed(1)} sn`;
});

const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} iş geçti.`);
process.exit(bad.length ? 1 : 0);
