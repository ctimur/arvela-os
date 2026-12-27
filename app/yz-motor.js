// Arvela OS — ortak yapay zekâ katmanı. Metin üreten her iş buradan geçer:
// - aylık üst sınır (USD) çağrıdan ÖNCE, en kötü durum maliyeti ayrılarak denetlenir; sınır dolunca iş başlamaz,
// - her çağrının motoru, belirteci ve maliyeti ai_usage'a yazılır,
// - Claude yanıt vermezse OpenAI'ye geçilir; yedeğe her zaman maskelenmiş metin gider.
import { claudeCall } from './social/llm.mjs';

// USD / 1 milyon belirteç [girdi, çıktı]; liste fiyatları, 27.12.2026
export const FIYAT = {
  'claude-opus-5-6': [4, 20], 'claude-sonnet-5-6': [2, 10], 'claude-haiku-5-5': [0.5, 2.5], // Haiku: uzun istem fiyatı (kısası daha ucuz)
  'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'gpt-6.2-sol': [2, 10],
};
export const YEDEK = 'gpt-6.2-sol';
export const SINIR = 10; // aylık varsayılan üst sınır, USD
export const GUNLUK = 30; // bir kişinin bir günde başlatabileceği iş
const PAY = 16000; // düşünme payı (social/llm.mjs THINK_HEADROOM ile aynı)
const EN_PAHALI = [4, 20]; // listede olmayan model: en pahalısı gibi sayılır

export const maliyet = (model, girdi, cikti) => { const [g, c] = FIYAT[model] || EN_PAHALI; return ((Number(girdi) || 0) * g + (Number(cikti) || 0) * c) / 1e6; };
// Belirteç tahmini bilerek yüksek: Türkçede bir belirteç çoğu zaman 2 karakterden uzundur.
export const tahmin = (model, metin, maxTokens) => maliyet(model, Math.ceil(String(metin).length / 2), maxTokens + PAY);
export const sinirOku = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 1000 ? Math.round(n * 100) / 100 : null; };

export async function openaiCall({ system, prompt, maxTokens, key, model = YEDEK, fetchImpl = fetch, timeoutMs = 600_000 }) {
  const r = await fetchImpl('https://api.openai.com/v1/responses', { method: 'POST', signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body: JSON.stringify({ model, instructions: system, input: prompt, max_output_tokens: maxTokens + PAY, store: false }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { console.error('OpenAI hatası', r.status, j?.error?.code || '-'); throw new Error('Yedek motor yanıt veremedi.'); }
  const parca = (j.output || []).flatMap(o => o.content || []);
  return { text: parca.filter(c => c.type === 'output_text').map(c => c.text).join(''), stop: parca.some(c => c.type === 'refusal') ? 'refusal' : j.status === 'incomplete' ? 'max_tokens' : 'end_turn', in: j.usage?.input_tokens || 0, out: j.usage?.output_tokens || 0, model };
}

export async function migrateMotor({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS ai_usage (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id), user_id INT REFERENCES users(id) ON DELETE SET NULL, kind TEXT NOT NULL,
    client_id INT REFERENCES clients(id) ON DELETE SET NULL, model TEXT NOT NULL, tokens_in INT NOT NULL DEFAULT 0, tokens_out INT NOT NULL DEFAULT 0, cost NUMERIC(12,6) NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'acik', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q('CREATE INDEX IF NOT EXISTS ai_usage_ay ON ai_usage(agency_id, created_at)');
}

const AY = `created_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'`;
const GUN = `created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul'`;

export function createMotor({ one, all, q, withTx, HttpError, env = process.env, fetchImpl = fetch }) {
  const anahtar = () => ({ claude: env.ANTHROPIC_API_KEY || '', openai: env.OPENAI_API_KEY || '' });
  const hazir = () => !!anahtar().claude;
  const sinir = async (a) => sinirOku((await one(`SELECT value FROM settings WHERE agency_id=$1 AND key='ai.limit_usd'`, [a]))?.value) ?? SINIR;
  async function ozet(a) {
    const [s, r, tur, musteri] = await Promise.all([sinir(a), one(`SELECT COALESCE(sum(cost),0)::float8 t, count(*)::int n FROM ai_usage WHERE agency_id=$1 AND ${AY}`, [a]),
      all(`SELECT kind ad, sum(cost)::float8 t, count(*)::int n FROM ai_usage WHERE agency_id=$1 AND ${AY} GROUP BY 1 ORDER BY 2 DESC`, [a]),
      all(`SELECT c.name ad, sum(u.cost)::float8 t, count(*)::int n FROM ai_usage u JOIN clients c ON c.id=u.client_id WHERE u.agency_id=$1 AND u.${AY} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`, [a])]);
    return { sinir: s, harcanan: r.t, adet: r.n, tur, musteri, oran: s ? r.t / s : 1 };
  }
  // En kötü durum maliyetini (Claude zaman aşımı + yedek motor) ayırır; aynı ajansın istekleri sıraya girer, iki iş sınırı birlikte aşamaz.
  async function ayir({ agencyId, userId = null, clientId = null, kind, model, metin, maxTokens }) {
    const tutar = tahmin(model, metin, maxTokens) + (anahtar().openai ? tahmin(YEDEK, metin, maxTokens) : 0); const s = await sinir(agencyId);
    return withTx(async (tq) => {
      await tq('SELECT pg_advisory_xact_lock(4801, $1)', [agencyId]);
      const r = (await tq(`SELECT COALESCE(sum(cost),0)::float8 t, count(*) FILTER (WHERE user_id=$2 AND ${GUN})::int n FROM ai_usage WHERE agency_id=$1 AND ${AY}`, [agencyId, userId])).rows[0];
      if (r.t + tutar > s) throw new HttpError(402, 'Yapay zekânın aylık üst sınırına ulaşıldı. Yönetici sınırı Ayarlar → Yapay zekâ sayfasından değiştirebilir.');
      if (userId && r.n >= GUNLUK) throw new HttpError(429, 'Bugünkü yapay zekâ hakkınız doldu; yarın yeniden deneyin.');
      return (await tq('INSERT INTO ai_usage (agency_id, user_id, client_id, kind, model, cost) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [agencyId, userId, clientId, kind, model, tutar])).rows[0].id;
    });
  }
  const kapat = (id, { model, in: i = 0, out: o = 0, cost, ok = true }) => q('UPDATE ai_usage SET model=$2, tokens_in=$3, tokens_out=$4, cost=$5, status=$6 WHERE id=$1', [id, model, i, o, cost ?? maliyet(model, i, o), ok ? 'bitti' : 'hata']);

  // Süresi dolan ya da kopan istek de ücretlenmiş olabilir: ayrılan tutar geri verilmez.
  const belirsiz = (e) => e.name === 'TimeoutError' || e.name === 'AbortError' || /terminated/i.test(e.message);
  // Ayrılmış iş için motoru çalıştırır. yedekPrompt: maskelenmiş istem (yoksa yedeğe geçilmez).
  async function calistir(id, { model, system, prompt, yedekPrompt, maxTokens }) {
    const k = anahtar(); let r, ek = 0;
    try { r = await claudeCall({ system, prompt, maxTokens, model, key: k.claude, fetchImpl, timeoutMs: 600_000 }); }
    catch (e) {
      if (belirsiz(e)) ek = tahmin(model, system + prompt, maxTokens);
      if (!k.openai || !yedekPrompt) { await kapat(id, { model, cost: ek, ok: false }); throw e; }
      try { r = await openaiCall({ system, prompt: yedekPrompt, maxTokens, key: k.openai, fetchImpl }); r.yedek = true; }
      catch (e2) { await kapat(id, { model: YEDEK, cost: ek + (belirsiz(e2) ? tahmin(YEDEK, system + yedekPrompt, maxTokens) : 0), ok: false }); throw e2; }
    }
    const kesik = !r.stop; // akış son bilgisi gelmeden koptu: yanıt yarım, ücreti bilinmiyor
    const ok = r.stop === 'end_turn' && !!r.text.trim();
    await kapat(id, { ...r, ok, cost: ek + (kesik ? tahmin(model, system + prompt, maxTokens) : maliyet(r.model, r.in, r.out)) });
    if (kesik) throw new Error('Yapay zekânın yanıtı yarıda kesildi; yeniden deneyin.');
    if (r.stop === 'refusal') throw new Error('Yapay zekâ bu isteği güvenlik kuralları nedeniyle yanıtlamadı; metni sadeleştirip yeniden deneyin.');
    if (r.stop === 'max_tokens') throw new Error('Yanıt çok uzun olduğu için yarım kaldı; isteği daraltıp yeniden deneyin.');
    if (!ok) throw new Error('Yapay zekâ boş yanıt verdi; yeniden deneyin.');
    return r;
  }
  return { hazir, yedekHazir: () => !!anahtar().openai, ozet, ayir, kapat, calistir };
}
