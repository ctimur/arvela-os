// Arvela Social yapay zekâ çağrısı (0.6.2): düşünme payı, akış okuma, yarım/bozuk JSON'da yeniden deneme, anlaşılır hatalar (sahte fetch).
import assert from 'node:assert';
const L = await import('../app/social/llm.mjs');
const { extractJson } = await import('../app/social/ai-core.mjs');

// --- istek gövdesi: Opus'ta düşünmeye pay, Sonnet 5.5 kısa işte düşünme kapalı, çaba açık
let b = L.buildBody({ model: 'claude-opus-5-5', system: 's', prompt: 'p', maxTokens: 10000, effort: 'medium', think: true });
assert.strictEqual(b.max_tokens, 10000 + L.THINK_HEADROOM); assert.strictEqual(b.thinking, undefined); assert.strictEqual(b.output_config.effort, 'medium'); assert.strictEqual(b.stream, true);
b = L.buildBody({ model: 'claude-sonnet-5-5', system: 's', prompt: 'p', maxTokens: 1500, effort: 'low', think: false });
assert.deepStrictEqual(b.thinking, { type: 'between_tools' }); assert.strictEqual(b.max_tokens, 1875);
b = L.buildBody({ model: 'claude-opus-5-5', system: 's', prompt: 'p', maxTokens: 1500, think: false });
assert.strictEqual(b.thinking, undefined, 'Opus 5.5 düşünme kapatılamaz'); assert.ok(b.max_tokens > 1500);
assert.strictEqual(L.buildBody({ model: 'claude-opus-5-5', maxTokens: 60000 }).max_tokens, 64000, 'üst sınır');

// --- sahte SSE akışı
const sse = (text, stop = 'end_turn', chunks = 3) => {
  const ev = [{ type: 'message_start', message: { usage: { input_tokens: 11 } } }, { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: '' } }];
  const n = Math.ceil(text.length / chunks); for (let i = 0; i < text.length; i += n) ev.push({ type: 'content_block_delta', index: 1, delta: { type: 'text_delta', text: text.slice(i, i + n) } });
  ev.push({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 42 } }, { type: 'message_stop' });
  const raw = ev.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('');
  const parts = [raw.slice(0, 37), raw.slice(37, 200), raw.slice(200)].map(s => new TextEncoder().encode(s)); // olay sınırları parçalara bölünür
  return { ok: true, status: 200, body: (async function* () { for (const p of parts) yield p; })() };
};
const fakeFetch = (queue, seen = []) => async (url, init) => { seen.push(JSON.parse(init.body)); const r = queue.shift(); if (!r) throw new Error('beklenmeyen çağrı'); return typeof r === 'function' ? r() : r; };

// metin parçaları birleşir, düşünme blokları metne karışmaz
let seen = []; let r = await L.claudeCall({ model: 'claude-sonnet-5-5', system: 's', prompt: 'p', maxTokens: 900, key: 'k', fetchImpl: fakeFetch([sse('{"soru":"Neden şimdi?","tur":"metin"}')], seen) });
assert.deepStrictEqual(extractJson(r.text), { soru: 'Neden şimdi?', tur: 'metin' }); assert.strictEqual(r.stop, 'end_turn'); assert.strictEqual(r.in, 11); assert.strictEqual(r.out, 42);

// yoğunluk (529) iki kez yeniden denenir
const busy = { ok: false, status: 529, json: async () => ({ error: { type: 'overloaded_error' } }) };
const t0 = Date.now(); const orig = setTimeout; globalThis.setTimeout = (f) => orig(f, 0);
r = await L.claudeCall({ model: 'm', prompt: 'p', key: 'k', fetchImpl: fakeFetch([busy, sse('{"a":1}')]) }); assert.strictEqual(r.text, '{"a":1}');
await assert.rejects(L.claudeCall({ model: 'm', prompt: 'p', key: 'k', fetchImpl: fakeFetch([busy, busy, busy]) }), /yoğun/);
await assert.rejects(L.claudeCall({ model: 'm', prompt: 'p', key: 'k', fetchImpl: fakeFetch([{ ok: false, status: 400, json: async () => ({ error: { type: 'invalid_request_error' } }) }]) }), /yanıt veremedi/);
globalThis.setTimeout = orig; assert.ok(Date.now() - t0 < 2000);

// --- claudeJson: yarım kalan yanıt daha geniş sınırla yeniden denenir (asıl hata buydu: düşünme max_tokens'ı yiyordu)
const call = (queue, seen) => (o) => L.claudeCall({ ...o, key: 'k', fetchImpl: fakeFetch(queue, seen) });
seen = []; let q = [sse('{"ozet":"yarım', 'max_tokens'), sse('{"ozet":"tam"}')];
let out = await L.claudeJson(call(q, seen), { model: 'claude-opus-5-5', prompt: 'p', maxTokens: 10000, effort: 'medium', think: true });
assert.strictEqual(out.json.ozet, 'tam'); assert.strictEqual(seen.length, 2); assert.ok(seen[1].max_tokens > seen[0].max_tokens, 'ikinci deneme daha geniş'); assert.strictEqual(seen[1].output_config.effort, 'low');
assert.strictEqual(out.tok.out, 84, 'iki denemenin belirteçleri toplanır');
// biçim bozuksa uyarıyla bir kez daha
seen = []; q = [sse('Tabii, işte profil:'), sse('```json\n{"ozet":"ok"}\n```')];
out = await L.claudeJson(call(q, seen), { model: 'claude-sonnet-5-5', prompt: 'p', maxTokens: 900 }); assert.strictEqual(out.json.ozet, 'ok'); assert.ok(seen[1].messages[0].content.includes('geçerli JSON'));
// iki deneme de yarım → anlaşılır hata
await assert.rejects(L.claudeJson(call([sse('{"a":', 'max_tokens'), sse('{"a":', 'max_tokens')], []), { model: 'm', prompt: 'p' }), /yarım kaldı/);
await assert.rejects(L.claudeJson(call([sse('nope'), sse('yine')], []), { model: 'm', prompt: 'p' }), /beklenen biçimde/);
// güvenlik reddi yeniden denenmez
seen = []; await assert.rejects(L.claudeJson(call([sse('', 'refusal')], seen), { model: 'm', prompt: 'p' }), /güvenlik/); assert.strictEqual(seen.length, 1);
// akış içi hata
await assert.rejects(L.claudeCall({ model: 'm', prompt: 'p', key: 'k', fetchImpl: fakeFetch([{ ok: true, status: 200, body: (async function* () { yield new TextEncoder().encode('event: error\ndata: {"type":"error","error":{"type":"api_error"}}\n\n'); })() }]) }), /yanıt veremedi/);

console.log('social_llm: tamam');

// Görsel üretimi: kapatılmış/ reddedilen model sıradakine geçer; moderasyon ve diğer hatalar anlaşılır
{
  const { imageCall, IMAGE_MODELS } = await import('../app/social/llm.mjs');
  assert.deepEqual(IMAGE_MODELS({}), ['gpt-image-2.6-flare', 'gpt-image-2.5-sunburst']);
  assert.equal(IMAGE_MODELS({ SOCIAL_IMAGE_MODEL: 'gpt-image-1' })[0], 'gpt-image-1');
  const res = (status, body) => ({ ok: status === 200, status, json: async () => body });
  const seen = []; const ok = { data: [{ b64_json: Buffer.from('png').toString('base64') }] };
  const f1 = async (url, o) => { const m = JSON.parse(o.body).model; seen.push(m); return m === 'gpt-image-1' ? res(400, { error: { code: 'invalid_value', param: 'model' } }) : res(200, ok); };
  const r1 = await imageCall({ prompt: 'p', size: '1024x1024', key: 'k', fetchImpl: f1, env: { SOCIAL_IMAGE_MODEL: 'gpt-image-1' } });
  assert.equal(r1.model, 'gpt-image-2.6-flare'); assert.equal(r1.buf.toString(), 'png'); assert.deepEqual(seen, ['gpt-image-1', 'gpt-image-2.6-flare']);
  await assert.rejects(imageCall({ prompt: 'p', size: '1024x1024', key: 'k', env: {}, fetchImpl: async () => res(400, { error: { code: 'moderation_blocked' } }) }), /kurallarına takıldı/);
  let n = 0; await assert.rejects(imageCall({ prompt: 'p', size: '1024x1024', key: 'k', env: {}, fetchImpl: async () => { n++; return res(500, {}); } }), /servis yanıtı 500/); assert.equal(n, 1, '500 hatasında model değiştirilmez');
  await assert.rejects(imageCall({ prompt: 'p', size: '1024x1024', key: 'k', env: {}, fetchImpl: async () => res(401, { error: { code: 'invalid_api_key' } }) }), /anahtarı geçersiz/);
}

// Ürün referanslı görsel: gerçek ürün fotoğrafı varsa /images/edits'e çok parçalı form ile gider
{
  const { imageCall } = await import('../app/social/llm.mjs');
  const { imagePrompt } = await import('../app/social/ai-core.mjs');
  let call = null; const ok = { data: [{ b64_json: Buffer.from('png').toString('base64') }] };
  const f = async (url, o) => { call = { url, o }; return { ok: true, status: 200, json: async () => ok }; };
  const r = await imageCall({ prompt: 'p', size: '1024x1024', key: 'k', env: {}, refs: [{ buf: Buffer.from('jpgdata'), mime: 'image/jpeg' }], fetchImpl: f });
  assert.equal(r.buf.toString(), 'png'); assert.match(call.url, /\/images\/edits$/); assert.ok(call.o.body instanceof FormData);
  assert.equal(call.o.body.get('model'), 'gpt-image-2.6-sunburst', 'referanslı üretimde hassas model önce'); assert.equal(call.o.body.getAll('image[]').length, 1); assert.equal(call.o.headers['content-type'], undefined, 'çok parçalı sınırı fetch belirler');
  await imageCall({ prompt: 'p', size: '1024x1024', key: 'k', env: {}, fetchImpl: f }); assert.match(call.url, /\/images\/generations$/);
  const pr = imagePrompt({ prompt: 'Masada ajanda [U459] ve kalem [U9], iletişim: a@b.com', sector: 'Mağaza', products: [{ id: 459, name: 'Organizer Ajanda' }], refs: 1 });
  assert.match(pr, /ajanda \(Organizer Ajanda\)/); assert.doesNotMatch(pr, /\[U\d+\]/); assert.match(pr, /birebir koru/); assert.match(pr, /\[e-posta\]/);
  assert.doesNotMatch(imagePrompt({ prompt: 'x', products: [] }), /referans/);
  assert.doesNotMatch(imagePrompt({ prompt: '[U1]', products: [{ id: 1, name: 'Kart: m@x.com 0532 123 45 67' }], refs: 1 }), /m@x\.com|0532/, 'ürün adı da maskelenir');
}
{ // Kütüphane görselleri + logo referansı
  const { imagePrompt } = await import('../app/social/ai-core.mjs');
  const lib = imagePrompt({ prompt: 'Vitrinde [U5]', products: [{ id: 5, name: 'Kartvizit' }], refs: 1, library: 2, logo: true });
  assert.match(lib, /İlk 2 referans fotoğraf markanın kendi kütüphanesinden/); assert.match(lib, /Sonraki 1 referans/); assert.match(lib, /yalnız referanslardaki ürünleri kullan/);
  assert.match(lib, /Son referans markanın logosudur/); assert.match(lib, /başka logo/);
  const only = imagePrompt({ prompt: 'Masa düzeni', library: 1 });
  assert.match(only, /İlk 1 referans/); assert.doesNotMatch(only, /Sonraki|logosudur/); assert.match(only, /uydurma/);
  assert.doesNotMatch(imagePrompt({ prompt: 'x' }), /uydurma|logosudur/, 'referanssız istem değişmez');
}
console.log('social_llm görsel referansı: tamam');
