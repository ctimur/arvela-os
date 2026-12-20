// Arvela Social — Claude Messages API çağrısı (saf, bağımlılıksız; testte fetch enjekte edilir).
// Yeni modeller (Opus 5.5, Sonnet 5.5) düşünmeyi varsayılan açar ve düşünme max_tokens'tan yer; bu yüzden:
// - akış (SSE) kullanılır: uzun çıktıda istek zaman aşımına düşmez,
// - düşünmeye pay bırakılır, çaba (effort) açıkça verilir; Sonnet 5.5'te kısa işlerde düşünme kapatılır,
// - stop_reason denetlenir: yarım kalan JSON sessizce "biçim hatası"na dönmez.
import { extractJson } from './ai-core.mjs';

const API = 'https://api.anthropic.com/v1/messages';
export const THINK_HEADROOM = 16000; // düşünmeye bırakılan pay (Opus'ta düşünme kapatılamaz)

// İstek gövdesi: model ailesine göre düşünme/çaba ayarı
// images: [{ mime, buf }] verilirse (görsel kalite kontrolü) metinden önce görsel blokları olarak gider
export function buildBody({ model, system, prompt, maxTokens = 4000, effort = 'medium', think = false, images = [] }) {
  const sonnet55 = /sonnet-5-5/.test(model);
  const content = images.length ? [...images.map(x => ({ type: 'image', source: { type: 'base64', media_type: x.mime, data: x.buf.toString('base64') } })), { type: 'text', text: prompt }] : prompt;
  const body = { model, system, messages: [{ role: 'user', content }], stream: true, output_config: { effort } };
  if (sonnet55 && !think && effort !== 'xhigh' && effort !== 'max') { body.thinking = { type: 'between_tools' }; body.max_tokens = Math.min(64000, Math.round(maxTokens * 1.25)); }
  else body.max_tokens = Math.min(64000, maxTokens + THINK_HEADROOM);
  return body;
}

// SSE akışını okur: metin, durma nedeni, belirteçler
export async function readStream(res) {
  const dec = new TextDecoder(); let buf = '', text = '', stop = null, inTok = 0, outTok = 0, err = null;
  const handle = (data) => {
    let e; try { e = JSON.parse(data); } catch { return; }
    if (e.type === 'message_start') inTok = e.message?.usage?.input_tokens || 0;
    else if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') text += e.delta.text;
    else if (e.type === 'message_delta') { stop = e.delta?.stop_reason || stop; outTok = e.usage?.output_tokens || outTok; }
    else if (e.type === 'error') err = e.error?.type || 'error';
  };
  for await (const chunk of res.body) {
    buf += dec.decode(chunk, { stream: true }); let i;
    while ((i = buf.indexOf('\n\n')) >= 0) { const ev = buf.slice(0, i); buf = buf.slice(i + 2); for (const l of ev.split('\n')) if (l.startsWith('data:')) handle(l.slice(5).trim()); }
  }
  for (const l of buf.split('\n')) if (l.startsWith('data:')) handle(l.slice(5).trim());
  return { text, stop, in: inTok, out: outTok, err };
}

const busy = (s) => s === 429 || s === 529 || s === 503;
export async function claudeCall({ system, prompt, maxTokens, model, effort, think, images, key, fetchImpl = fetch, timeoutMs = 900_000 }) {
  const body = buildBody({ model, system, prompt, maxTokens, effort, think, images });
  for (let attempt = 0; ; attempt++) {
    const r = await fetchImpl(API, { method: 'POST', signal: AbortSignal.timeout(timeoutMs),
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      if (busy(r.status) && attempt < 2) { await new Promise(ok => setTimeout(ok, 4000 * (attempt + 1))); continue; }
      console.error('Claude hatası', r.status, j?.error?.type, j?.error?.message?.slice(0, 200));
      throw new Error(busy(r.status) ? 'Yapay zekâ şu an yoğun; birkaç dakika sonra tekrar deneyin.' : 'Yapay zekâ yanıt veremedi.');
    }
    const s = await readStream(r);
    if (s.err) { if (attempt < 2 && /overloaded|rate_limit/.test(s.err)) { await new Promise(ok => setTimeout(ok, 4000 * (attempt + 1))); continue; } console.error('Claude akış hatası', s.err); throw new Error('Yapay zekâ yanıt veremedi.'); }
    return { text: s.text, stop: s.stop, in: s.in, out: s.out, model, maxTokens: body.max_tokens };
  }
}

// JSON bekleyen çağrı: yarım kalırsa daha geniş sınırla, biçim bozuksa bir kez daha dener
export async function claudeJson(call, opts) {
  let r = await call(opts); let json = extractJson(r.text);
  if (!json && r.stop !== 'refusal') {
    console.error('Yapay zekâ JSON vermedi', { stop: r.stop, out: r.out, len: r.text.length, model: r.model });
    const retry = r.stop === 'max_tokens' ? { ...opts, maxTokens: Math.min(48000, (opts.maxTokens || 4000) * 2), effort: 'low' }
      : { ...opts, prompt: `${opts.prompt}\n\nÖNEMLİ: Yanıtın yalnız tek bir geçerli JSON nesnesi olsun; öncesinde ya da sonrasında metin yazma.` };
    const r2 = await call(retry); json = extractJson(r2.text);
    r = { ...r2, in: r.in + r2.in, out: r.out + r2.out };
  }
  if (!json) {
    if (r.stop === 'refusal') throw new Error('Yapay zekâ bu isteği güvenlik kuralları nedeniyle yanıtlamadı; cevaplardaki hassas ifadeleri sadeleştirip tekrar deneyin.');
    if (r.stop === 'max_tokens') throw new Error('Yapay zekânın yanıtı çok uzun olduğu için yarım kaldı; tekrar deneyin.');
    throw new Error('Yapay zekâ beklenen biçimde yanıt vermedi; tekrar deneyin.');
  }
  return { json, tok: r };
}

// ---------- Görsel üretimi (OpenAI Images) ----------
// gpt-image-1 23.10.2026'da kapatıldı; varsayılan güncel model, biri reddederse sıradaki denenir.
// Referanslı (ürün fotoğraflı) üretimde ayrıntı ve hassas düzenleme için önce Sunburst denenir.
export const IMAGE_MODELS = (env = process.env, { precise = false } = {}) => [...new Set([env.SOCIAL_IMAGE_MODEL, ...(precise ? ['gpt-image-2.6-sunburst'] : []), 'gpt-image-2.6-flare', 'gpt-image-2.5-sunburst'].filter(Boolean))];
export const IMAGE_MODEL = (env = process.env) => IMAGE_MODELS(env)[0];
const MODEL_REJECTED = (status, err) => status === 404 || (status === 400 && (['model_not_found', 'invalid_value', 'unsupported_value'].includes(err?.code) || err?.param === 'model' || err?.param === 'quality'));
// refs: gerçek ürün fotoğrafları ({ buf, mime }); verilirse /images/edits ile referanslı üretim yapılır, ürün aslına sadık kalır
// size: biçimin gerçek oranı (örn. 1088x1360); model reddederse fallbackSize ile aynı model yeniden denenir.
// Çıktı JPEG istenir (paylaşım için yeterli, kütüphanede az yer); model bu ayarı tanımazsa PNG'ye dönülür.
export async function imageCall({ prompt, size, fallbackSize = null, key, refs = [], fetchImpl = fetch, env = process.env, timeoutMs = 240_000 }) {
  let last = null;
  for (const model of IMAGE_MODELS(env, { precise: refs.length > 0 })) {
    const quality = env.SOCIAL_IMAGE_QUALITY || 'medium'; // orta kalite: maliyet denetimi
    let sz = size, jpeg = true, next = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      const fields = { model, prompt, size: sz, n: '1', quality, ...(jpeg ? { output_format: 'jpeg', output_compression: '92' } : {}) };
      let body, headers;
      if (refs.length) {
        body = new FormData(); for (const [k, v] of Object.entries(fields)) body.append(k, v);
        refs.forEach((x, i) => body.append('image[]', new Blob([x.buf], { type: x.mime }), `urun-${i + 1}.${(x.mime.split('/')[1] || 'png').replace('jpeg', 'jpg')}`));
        headers = { Authorization: 'Bearer ' + key };
      } else {
        body = JSON.stringify({ ...fields, n: 1, ...(jpeg ? { output_compression: 92 } : {}) }); headers = { Authorization: 'Bearer ' + key, 'content-type': 'application/json' };
      }
      const r = await fetchImpl(`https://api.openai.com/v1/images/${refs.length ? 'edits' : 'generations'}`, { method: 'POST', signal: AbortSignal.timeout(timeoutMs), headers, body });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.data?.[0]?.b64_json) return { buf: Buffer.from(j.data[0].b64_json, 'base64'), model, size: sz };
      const err = j?.error || {}; last = { status: r.status, err };
      console.error('görsel hatası', r.status, err.code || '-', err.param || '-', model); // istem ve kişisel veri loglanmaz
      if (err.code === 'moderation_blocked') throw new Error('Bu istem görsel kurallarına takıldı; istemi farklı anlatıp tekrar deneyin.');
      if (r.status === 400 && err.param === 'size' && fallbackSize && sz !== fallbackSize) { sz = fallbackSize; continue; }
      if (r.status === 400 && /^output_(format|compression)$/.test(err.param || '') && jpeg) { jpeg = false; continue; }
      next = MODEL_REJECTED(r.status, err); break;
    }
    if (!next) break;
  }
  if (last?.status === 401) throw new Error('Görsel servisi anahtarı geçersiz; yöneticiye bildirin (OPENAI_API_KEY).');
  if (last?.status === 429) throw new Error('Görsel servisi şu an yoğun ya da kota doldu; birkaç dakika sonra tekrar deneyin.');
  throw new Error(`Görsel üretilemedi (servis yanıtı ${last?.status || '-'}${last?.err?.code ? ' · ' + last.err.code : ''}). Birkaç dakika sonra tekrar deneyin.`);
}
