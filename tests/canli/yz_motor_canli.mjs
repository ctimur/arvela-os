// Ortak yapay zekâ katmanı — gerçek anahtarlarla kısa deneme (yz-motor.js değişince CI'da çalışır; birkaç kuruşluk iki çağrı).
// Hayalî metin kullanılır; çıktı içeriği loga yazılmaz.
import { claudeCall } from '../../app/social/llm.mjs';
import { openaiCall, maliyet, YEDEK } from '../../app/yz-motor.js';
import { DEFAULTS } from '../../app/ext-ai.js';
import { extract, FORMAT } from '../../app/ext-suggest.js';

const { ANTHROPIC_API_KEY: ck, OPENAI_API_KEY: ok } = process.env;
if (!ck || !ok) { console.log('Anahtar yok; canlı deneme atlandı.'); process.exit(0); }
const istek = { system: 'Bir ajans için kısa Türkçe taslak yaz.' + FORMAT, prompt: 'Hizmet: tek sayfalık site\nAşama: Başlık metni\nİki cümlelik taslak ve en çok üç öneri ver.', maxTokens: 2000 };
let hata = 0;
for (const [ad, f] of [['Claude', () => claudeCall({ ...istek, model: DEFAULTS['ai.model'], key: ck })], ['OpenAI', () => openaiCall({ ...istek, key: ok })]]) {
  try {
    const r = await f(); const x = extract(r.text); const iyi = r.stop === 'end_turn' && x.text && x.items.length && r.in && r.out;
    console.log(`${iyi ? 'OK  ' : 'HATA'} ${ad} · ${r.model} · durma ${r.stop} · ${r.in}/${r.out} belirteç · ${maliyet(r.model, r.in, r.out).toFixed(4)} $ · ${x.items.length} öneri`); if (!iyi) hata = 1;
  } catch (e) { console.log(`HATA ${ad} · ${e.message}`); hata = 1; }
}
process.exit(hata);
