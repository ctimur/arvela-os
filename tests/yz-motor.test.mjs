import assert from 'node:assert';
import { createMotor, maliyet, tahmin, sinirOku, YEDEK, SINIR, GUNLUK } from '../app/yz-motor.js';
import { ENGINES } from '../app/ext-ai.js';

assert.equal(maliyet('claude-sonnet-5-6', 1e6, 1e6), 12); assert.equal(maliyet('bilinmeyen', 0, 1e6), 20, 'listede olmayan model en pahalı sayılır');
assert.ok(Object.keys(ENGINES.claude.models).every(m => tahmin(m, 'x'.repeat(16000), 6000) < 0.6), 'tek iş 10 $ sınıra sığar');
assert.equal(SINIR, 10); assert.equal(sinirOku('12,5'), 12.5); assert.equal(sinirOku('0'), 0);
for (const v of ['', ' ', null, 'abc', '-1', '5000', 'Infinity']) assert.equal(sinirOku(v), null, String(v));

class HttpError extends Error { constructor(s, m) { super(m); this.status = s; } }
let db; const sifirla = (x = {}) => { db = { harcanan: 0, bugun: 0, sinir: null, kayit: null, kilit: 0, ...x }; };
const q = async (s, p) => { if (/^UPDATE ai_usage/.test(s)) db.kayit = { id: p[0], model: p[1], in: p[2], out: p[3], cost: p[4], status: p[5] }; return { rows: [] }; };
const tq = async (s, p) => { if (/advisory/.test(s)) { db.kilit++; return { rows: [] }; } if (/^SELECT/.test(s)) { assert.ok(db.kilit, 'toplam, kilit alındıktan sonra okunur'); return { rows: [{ t: db.harcanan, n: db.bugun }] }; } db.harcanan += p[5]; return { rows: [{ id: 7 }] }; };
const one = async (s) => (/ai\.limit_usd/.test(s) ? (db.sinir === null ? null : { value: db.sinir }) : {});
let istekler, cevaplar;
const sse = (text, stop = 'end_turn') => new Response(`data: {"type":"message_start","message":{"usage":{"input_tokens":1000}}}\n\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\ndata: {"type":"message_delta","delta":{"stop_reason":"${stop}"},"usage":{"output_tokens":500}}\n\n`);
const oai = (o = {}) => Response.json({ status: 'completed', output: [{ type: 'reasoning' }, { content: [{ type: 'output_text', text: 'yedek' }] }], usage: { input_tokens: 100, output_tokens: 50 }, ...o });
const fetchImpl = async (url, o) => { istekler.push([url, JSON.parse(o.body)]); const c = cevaplar.shift(); if (c instanceof Error) throw c; return c; };
const kur = (env = { ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o' }) => createMotor({ one, all: async () => [], q, withTx: (f) => f(tq), HttpError, env, fetchImpl });
const is = { agencyId: 1, userId: 2, kind: 'taslak', model: 'claude-sonnet-5-6', metin: 'x'.repeat(1000), maxTokens: 6000 };
const calis = { model: 'claude-sonnet-5-6', system: 's', prompt: 'açık metin', yedekPrompt: 'maskeli metin', maxTokens: 6000 };
const hazirla = (...c) => { sifirla(); istekler = []; cevaplar = c; };

// sınır çağrıdan önce, en kötü durum tutarıyla
sifirla(); assert.equal(await kur().ayir(is), 7); assert.ok(db.harcanan > 0.2);
sifirla({ harcanan: 9.9 }); await assert.rejects(kur().ayir(is), e => e.status === 402);
sifirla({ sinir: '0' }); await assert.rejects(kur().ayir(is), e => e.status === 402);
sifirla({ harcanan: 9.9, sinir: '20' }); await kur().ayir(is);
sifirla({ bugun: GUNLUK }); await assert.rejects(kur().ayir(is), e => e.status === 429);
sifirla(); let n = 0; for (;;) { try { await kur().ayir(is); n++; } catch { break; } } assert.ok(db.harcanan <= 10 && n > 20, 'toplam sınırı hiç aşmaz');

// başarılı iş: gerçek maliyet yazılır
hazirla(sse('taslak')); let r = await kur().calistir(7, calis);
assert.equal(r.text, 'taslak'); assert.equal(istekler.length, 1); assert.equal(db.kayit.cost, 0.007); assert.equal(db.kayit.status, 'bitti');
// Claude hata verirse yedek: yalnız maskelenmiş metin gider, saklanmaz
hazirla(new Response('{}', { status: 500 }), oai()); r = await kur().calistir(7, calis);
assert.ok(r.yedek && r.text === 'yedek' && r.model === YEDEK); assert.equal(istekler[1][1].input, 'maskeli metin'); assert.equal(istekler[1][1].store, false); assert.ok(!JSON.stringify(istekler[1]).includes('açık'));
// maskeli metin ya da anahtar yoksa yedeğe geçilmez
hazirla(new Response('{}', { status: 500 })); await assert.rejects(kur().calistir(7, { ...calis, yedekPrompt: undefined })); assert.equal(istekler.length, 1); assert.equal(db.kayit.cost, 0);
hazirla(new Response('{}', { status: 500 })); await assert.rejects(kur({ ANTHROPIC_API_KEY: 'a' }).calistir(7, calis)); assert.equal(istekler.length, 1);
// zaman aşımı ücretlenmiş olabilir: ayrılan tutar düşülmez
hazirla(Object.assign(new Error('x'), { name: 'TimeoutError' }), oai()); await kur().calistir(7, calis); assert.ok(db.kayit.cost > 0.2);
// ret ve yarım yanıt: hata, ücret yazılır, başka motora gönderilmez
for (const st of ['refusal', 'max_tokens']) { hazirla(sse('yarım', st)); await assert.rejects(kur().calistir(7, calis)); assert.equal(istekler.length, 1); assert.equal(db.kayit.status, 'hata'); assert.ok(db.kayit.cost > 0); }
hazirla(new Response('{}', { status: 500 }), oai({ status: 'incomplete' })); await assert.rejects(kur().calistir(7, calis), /yarım/);
// yedek de ayrılır: zaman aşımı + yedek, ayrılan tutarı aşmaz
sifirla(); await kur().ayir(is); const ayrilan = db.harcanan; hazirla(Object.assign(new Error('x'), { name: 'TimeoutError' }), oai({ usage: { input_tokens: 400, output_tokens: 22000 } }));
await kur().calistir(7, { ...calis, system: '', prompt: is.metin, yedekPrompt: is.metin }); assert.ok(db.kayit.cost <= ayrilan, `${db.kayit.cost} > ${ayrilan}`);
sifirla(); await kur({ ANTHROPIC_API_KEY: 'a' }).ayir(is); assert.ok(db.harcanan < ayrilan);
// son bilgisi gelmeden kopan akış yarım sayılır, ücreti ihtiyatlı yazılır
hazirla(new Response('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"yarım"}}\n\n')); await assert.rejects(kur().calistir(7, calis), /yarıda/); assert.equal(db.kayit.status, 'hata'); assert.ok(db.kayit.cost > 0.2);
assert.equal(kur({}).hazir(), false);
console.log('yz-motor: ok');
