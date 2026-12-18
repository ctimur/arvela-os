// Arvela Social 0.5 — Ajans katmanı: DNA soru doğrulama, belge doğrulama, süreç hattı, otomatik pilot, etkileşim analizi, ZIP okuyucu, puan kartı. Veritabanı gerektirmez.
import assert from 'node:assert';
import zlib from 'node:zlib';
import { AGENTS, TASKS, DNA_BANK, DNA_MIN, DNA_MAX, normalizeQuestion, dnaCoverage, dnaQuestionPrompt, agentSystem, normalizeDoc, normalizeSelf, themeColors,
  analyzeEngagement, engagementOf, pipeline, autopilotActions, scorecard, readZip, postIdFromName, agencyContextText, mockAgent, reportPrompt } from '../app/social/agents-core.mjs';

// Her işin bir ajanı var
for (const [k, t] of Object.entries(TASKS)) assert.ok(AGENTS[t.agent], `${k} ajanı`);
assert.ok(agentSystem('stratejist', { playbook: 'Not', lessons: ['Ders 1'] }).includes('Ders 1'));

// --- DNA soruları ---
const ans = (n) => Array.from({ length: n }, (_, i) => ({ soru: DNA_BANK[i % DNA_BANK.length].soru + (i >= DNA_BANK.length ? ' ' + i : ''), konu: DNA_BANK[i % DNA_BANK.length].konu, cevap: 'x' }));
assert.equal(normalizeQuestion(null, []).soru, DNA_BANK[0].soru, 'yapay zekâ yoksa soru bankası');
assert.equal(normalizeQuestion({ soru: DNA_BANK[0].soru, tur: 'metin' }, ans(1)).soru, DNA_BANK[1].soru, 'aynı soru tekrar sorulmaz');
assert.equal(normalizeQuestion({ bitti: true }, ans(2)).bitti, false, 'en az soru sayısından önce bitmez');
assert.equal(normalizeQuestion({ bitti: true }, ans(DNA_MIN)).bitti, true);
assert.equal(normalizeQuestion({ soru: 'Yeni?', tur: 'metin' }, ans(DNA_MAX)).bitti, true, 'en çok soru sınırı');
const tek = normalizeQuestion({ soru: 'Hangisi?', tur: 'tek', secenekler: ['A'], konu: 'yok' }, []);
assert.equal(tek.tur, 'metin', 'tek seçenekli seçim açık uçluya döner'); assert.equal(tek.konu, 'kimlik', 'bilinmeyen konu kapsanmayana döner');
const cok = normalizeQuestion({ soru: 'Hangileri?', tur: 'coklu', secenekler: ['A', 'B', 'A', '', 'C'] }, []);
assert.deepEqual(cok.secenekler, ['A', 'B', 'C']);
assert.equal(dnaCoverage([{ konu: 'kitle', cevap: 'x' }, { konu: 'rakip', cevap: '' }]).left.includes('rakip'), true, 'boş cevap konuyu kapsamaz');
assert.ok(!dnaQuestionPrompt({ name: 'M' }, [{ soru: 'S', konu: 'kimlik', cevap: 'beni ara 0532 123 45 67 a@b.com' }]).includes('a@b.com'), 'DNA istemi kişisel veriyi maskeler');

// --- Belgeler ---
assert.equal(normalizeDoc('rapor', {}), null, 'özetsiz rapor reddedilir');
assert.ok(normalizeDoc('rapor', mockAgent('rapor')));
const mb = normalizeDoc('moodboard', { temalar: [{ ad: 'A', palet: [{ hex: '#123456' }, { hex: 'kırmızı' }, { hex: '#abcdef' }, { hex: '#000000' }] }, { ad: 'B', palet: [{ hex: '#111111' }] }] });
assert.equal(mb.temalar.length, 1, 'üçten az geçerli rengi olan tema elenir'); assert.equal(mb.temalar[0].palet.length, 3); assert.equal(mb.temalar[0].palet[1].hex, '#ABCDEF');
assert.equal(normalizeDoc('moodboard', { temalar: [] }), null);
const ist = normalizeDoc('istem', { ogeler: [{ post_id: 7, dosya: '../../etc/passwd', istem: 'x' }, { post_id: 'a', istem: 'y' }] });
assert.equal(ist.ogeler.length, 1); assert.equal(ist.ogeler[0].dosya, 'P7-1.png', 'güvensiz dosya adı düzeltilir');
assert.equal(normalizeDoc('icgoru', { ozet: 'o', dersler: [{ ajan: 'yok', ders: 'x' }, { ajan: 'icerik', ders: 'y' }] }).dersler.length, 1, 'bilinmeyen ajana ders yazılmaz');
assert.deepEqual(normalizeSelf({ oz_degerlendirme: { puan: 14 } }).puan, 10); assert.equal(normalizeSelf({}).puan, null);
const tc = themeColors(mockAgent('moodboard').temalar[0]); assert.equal(tc.primary, '#4A2E1F'); assert.equal(tc.bg, '#F4EBDD');
assert.ok(!reportPrompt({ brand: { name: 'M' }, note: 'bana 0532 111 22 33 numaradan ulaş' }).includes('0532 111'), 'yönetici notu maskelenir');

// --- Etkileşim analizi ---
assert.equal(engagementOf({ likes: 10, comments: 2, shares: 1, saved: 1, reach: 100 }).rate, (10 + 4 + 3 + 3) / 100);
const rows = [
  { post_id: 1, platform: 'instagram', pillar: 'Ürün', published_at: '2026-12-01T16:30:00Z', caption: 'kısa', metrics: { likes: 50, reach: 500 } },
  { post_id: 2, platform: 'instagram', pillar: 'Ekip', published_at: '2026-12-02T06:00:00Z', caption: 'kısa', metrics: { likes: 5, reach: 500 } },
  { post_id: 3, platform: 'linkedin', pillar: 'Ürün', published_at: '2026-12-03T16:00:00Z', caption: 'x'.repeat(1000), metrics: null },
];
const an = analyzeEngagement(rows);
assert.equal(an.ornek, 2, 'metriksiz paylaşım sayılmaz'); assert.equal(an.sutun[0].ad, 'Ürün', 'en iyi sütun önde'); assert.equal(an.saat[0].ad, '19:00', 'İstanbul saatiyle'); assert.equal(an.en_iyi[0].post_id, 1);

// --- Süreç hattı ve otomatik pilot ---
const base = { dna: 'tamam', rapor: { status: 'onaylandi' }, strateji: { status: 'onaylandi' }, moodboard: { status: 'onaylandi' }, monthPosts: 10, nextMonthPosts: 0, needMedia: 0, approvedWaiting: 0, published30: 3, metricsCount: 0, insightAgeDays: null };
assert.equal(pipeline({ ...base, dna: 'yok' }).next.who, 'insan');
assert.equal(pipeline({ ...base, rapor: null }).next.who, 'stratejist');
assert.equal(pipeline({ ...base, rapor: { status: 'onay' } }).next.who, 'insan', 'rapor onayı insanda');
assert.equal(pipeline({ ...base, needMedia: 4 }).next.stage, 'uretim');
assert.deepEqual(autopilotActions({ ...base, dna: 'devam' }), [], 'DNA bitmeden otomatik pilot çalışmaz');
assert.deepEqual(autopilotActions({ ...base, rapor: null }).map(a => a.task), ['rapor']);
assert.deepEqual(autopilotActions({ ...base, rapor: { status: 'duzeltme' } }), [], 'onay beklerken durur');
assert.deepEqual(autopilotActions({ ...base, strateji: null }).map(a => a.task), ['strateji']);
const dec20 = new Date('2026-12-21T09:00:00Z');
assert.deepEqual(autopilotActions(base, { now: dec20 }).map(a => a.task + (a.month || '')), ['plangelecek'], 'ayın 20sinden sonra gelecek ay planı');
assert.deepEqual(autopilotActions(base, { now: new Date('2026-12-05T09:00:00Z') }), [], 'erken ayda plan yok');
assert.deepEqual(autopilotActions({ ...base, monthPosts: 0 }, { now: dec20, settings: { plan: false } }), [], 'plan kapalıysa plan yok');
assert.ok(autopilotActions({ ...base, metricsCount: 5, insightAgeDays: 9 }, { now: new Date('2026-12-05T09:00:00Z') }).some(a => a.task === 'icgoru'), 'haftalık içgörü');
assert.ok(autopilotActions({ ...base, improveDue: ['metin'] }, { now: new Date('2026-12-05T09:00:00Z') }).some(a => a.task === 'gelistir' && a.agent === 'metin'));

// --- Puan kartı ---
assert.equal(scorecard([]).health, 0);
const sc = scorecard([{ status: 'bitti', score: 9, human_score: 3, outcome: 'onaylandi' }, { status: 'bitti', score: 8, human_score: 2, outcome: 'duzeltme' }, { status: 'hata' }]);
assert.equal(sc.approval, 50); assert.equal(sc.human, 2.5); assert.equal(sc.gap, 3.5, 'öz puan yöneticiden yüksek'); assert.equal(sc.errors, 1);

// --- ZIP okuyucu ---
function zip(files) {
  const locals = []; const central = []; let off = 0;
  for (const [name, data, deflate] of files) {
    const n = Buffer.from(name); const body = deflate ? zlib.deflateRawSync(data) : data;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(deflate ? 8 : 0, 8); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(deflate ? 8 : 0, 10); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, n, body); central.push(ch, n); off += 30 + n.length + body.length;
  }
  const cd = Buffer.concat(central); const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, e]);
}
const z = readZip(zip([['klasor/P12-1.png', Buffer.from('aaaaaaaaaaaaaaaaaaaa'), true], ['__MACOSX/._P12-1.png', Buffer.from('x')], ['P13.txt', Buffer.from('Metin')], ['klasor/', Buffer.alloc(0)]]));
assert.deepEqual(z.map(f => f.name), ['P12-1.png', 'P13.txt']); assert.equal(z[0].data.toString(), 'aaaaaaaaaaaaaaaaaaaa', 'deflate açılır');
assert.throws(() => readZip(Buffer.from('zip değil bu dosya, uzun bir metin')), /zip/);
assert.throws(() => readZip(zip([['a.png', Buffer.alloc(1000, 1), true]]), { maxTotal: 100 }), /büyük/, 'zip bombası sınırı');
assert.equal(postIdFromName('P123-1.png'), 123); assert.equal(postIdFromName('p45_kapak.jpg'), 45); assert.equal(postIdFromName('77.png'), 77); assert.equal(postIdFromName('kapak.png'), null); assert.equal(postIdFromName('PX12.png'), null);

// --- Plan bağlamı ---
const ctxText = agencyContextText({ dna: { profile: mockAgent('dna_profil') }, strategy: mockAgent('strateji'), theme: mockAgent('moodboard').temalar[0], lessons: ['Akşam paylaş'] });
assert.ok(ctxText.includes('Aktif strateji') && ctxText.includes('Toprak') && ctxText.includes('Akşam paylaş'));
assert.equal(agencyContextText({}), '');
console.log('social_agency: tamam');
