// Arvela Social 0.13 — gerçekçi görsel: boyut, görsel dil, kalite kontrolü, en iyi deneme seçimi ve istek ayrıntıları. Veritabanı gerektirmez.
import assert from 'node:assert';
import { sizeFor, lookOf, realismText, qcPrompt, normalizeQc, pickBest, qcLabel, qcTone, QC_PASS } from '../app/social/image-core.mjs';
import { imageCall, buildBody, IMAGE_MODELS } from '../app/social/llm.mjs';

// Biçimin gerçek oranı (16'nın katı) ve standart yedek boyut
assert.deepEqual(sizeFor('dikey'), { size: '1088x1360', fallback: '1024x1536' });
assert.deepEqual(sizeFor('hikaye'), { size: '1008x1792', fallback: '1024x1536' });
assert.deepEqual(sizeFor('bilinmeyen'), { size: '1024x1024', fallback: '1024x1024' });
for (const f of ['kare', 'dikey', 'hikaye']) { const [w, h] = sizeFor(f).size.split('x').map(Number); assert.equal(w % 16 + h % 16, 0, f); }
assert.ok(Math.abs(1088 / 1360 - 0.8) < 1e-9 && Math.abs(1008 / 1792 - 9 / 16) < 1e-9, 'oranlar 4:5 ve 9:16');

// Görsel dil: DNA + tema; kişisel veri maskelenir
const look = lookOf({ body: { gorsel: { his: 'Sıcak ve doğal', fotograf: 'Gün ışığı, yakın çekim' } } }, { fotograf: 'Pencere ışığı', kompozisyon: 'Bol boşluk', yapma: ['Stok fotoğraf', 'Neon'] });
assert.match(look, /Sıcak ve doğal/); assert.match(look, /Pencere ışığı/); assert.match(look, /kaçın: Stok fotoğraf, Neon/);
assert.equal(lookOf(null, null), '');
assert.doesNotMatch(lookOf({ body: { gorsel: { his: 'ara: a@b.com' } } }), /a@b\.com/);

// Gerçekçilik yönergesi: kadraj biçime göre, düzeltme notu eklenir
assert.match(realismText({ format: 'hikaye' }), /%20/); assert.match(realismText({ format: 'dikey' }), /4:5/);
assert.match(realismText({ fix: 'Eli düzelt' }), /Önceki denemede düzeltilecekler: Eli düzelt/);
assert.doesNotMatch(realismText({}), /referans|uydurma/);

// Kalite kontrolü istemi: referans sırası ve ürün ölçütü
const qp = qcPrompt({ brief: 'Masada ajanda', products: [{ name: 'Organizer' }], library: 1, refs: 1, logo: true });
assert.match(qp.prompt, /Sonraki 3 görsel referanstır/); assert.match(qp.prompt, /Organizer/); assert.match(qp.prompt, /birebir aynı/);
assert.match(qcPrompt({}).prompt, /Referans yok/); assert.match(qcPrompt({}).prompt, /null yaz/);

// Puanlama: ağırlıklı toplam; ürün değiştiyse ya da yazı/logo varsa geçmez
const good = normalizeQc({ gercekcilik: 9, urun: 9, temizlik: 10, uyum: 8, sorunlar: [], duzeltme: '' });
assert.equal(good.puan, 90); assert.equal(good.gecti, true);
const noRef = normalizeQc({ gercekcilik: 8, urun: null, temizlik: 8, uyum: 8 }); assert.equal(noRef.puan, 80); assert.equal(noRef.olcut.urun, null);
assert.equal(normalizeQc({ gercekcilik: 10, urun: 4, temizlik: 10, uyum: 10 }).gecti, false, 'ürün değişti');
assert.equal(normalizeQc({ gercekcilik: 10, temizlik: 3, uyum: 10 }).gecti, false, 'görselde yazı/logo');
assert.equal(normalizeQc({ gercekcilik: 20, temizlik: -5, uyum: 'x' }), null, 'eksik ölçüt');
assert.equal(normalizeQc({ gercekcilik: 20, temizlik: -5, uyum: 5 }).olcut.gercekcilik, 10, 'sınırlanır');
assert.equal(normalizeQc('bozuk'), null);
assert.ok(QC_PASS > 50 && QC_PASS < 100);

// En iyi deneme: geçen > yüksek puan > kontrolsüz
const t = (puan, gecti) => ({ qc: puan == null ? null : { puan, gecti } });
assert.equal(pickBest([t(70, false), t(78, true), t(90, false)]).qc.puan, 78);
assert.equal(pickBest([t(null), t(40, false)]).qc.puan, 40);
assert.equal(pickBest([]), null);
assert.match(qcLabel({ puan: 88, gecti: true }), /✓ Kalite 88\/100/); assert.equal(qcTone({ puan: 62, gecti: false }), 'warn'); assert.equal(qcLabel(null), 'Kontrol edilmedi');

// Görsel girdili Claude isteği: görsel blokları metinden önce
const b = buildBody({ model: 'claude-sonnet-5-5', system: 's', prompt: 'p', images: [{ mime: 'image/jpeg', buf: Buffer.from('x') }] });
assert.equal(b.messages[0].content[0].type, 'image'); assert.equal(b.messages[0].content[0].source.data, Buffer.from('x').toString('base64')); assert.equal(b.messages[0].content[1].text, 'p');
assert.equal(buildBody({ model: 'm', system: 's', prompt: 'p' }).messages[0].content, 'p', 'görselsiz istek değişmez');

// Görsel üretimi: JPEG ve gerçek oran istenir; model tanımazsa yedek boyuta ve PNG'ye düşülür
{
  assert.deepEqual(IMAGE_MODELS({}, { precise: true }).slice(0, 2), ['gpt-image-2.6-sunburst', 'gpt-image-2.6-flare']);
  const ok = { data: [{ b64_json: Buffer.from('jpg').toString('base64') }] }; const res = (s, j) => ({ ok: s === 200, status: s, json: async () => j });
  const sent = [];
  const f = async (url, o) => { const j = JSON.parse(o.body); sent.push(j);
    if (j.size === '1088x1360') return res(400, { error: { code: 'invalid_value', param: 'size' } });
    if (j.output_format) return res(400, { error: { code: 'unknown_parameter', param: 'output_format' } });
    return res(200, ok); };
  const r = await imageCall({ prompt: 'p', size: '1088x1360', fallbackSize: '1024x1536', key: 'k', env: {}, fetchImpl: f });
  assert.equal(r.size, '1024x1536'); assert.equal(sent[0].output_format, 'jpeg'); assert.equal(sent.at(-1).output_format, undefined); assert.equal(sent.length, 3); assert.equal(r.model, 'gpt-image-2.6-flare');
}
console.log('social_image: tamam');
