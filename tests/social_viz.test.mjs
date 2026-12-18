// Arvela Social görsel katman ve yeni kanallar (0.6): SVG grafikler, analitik seri hesabı, rapor/DNA puan doğrulama, TikTok ve Pinterest akışı (sahte fetch).
import assert from 'node:assert';
process.env.SOCIAL_TOKEN_KEY = 'ab'.repeat(32); process.env.SOCIAL_URL = 'https://social.test';
process.env.TIKTOK_CLIENT_KEY = 'ttk'; process.env.TIKTOK_CLIENT_SECRET = 'tts'; process.env.TIKTOK_POLL_MS = '1';
process.env.PINTEREST_APP_ID = 'pid'; process.env.PINTEREST_APP_SECRET = 'psec';
const V = await import('../app/social/viz.mjs');
const C = await import('../app/social/agents-core.mjs');
const P = await import('../app/social/providers.mjs');

// --- grafikler: geçerli SVG, etiketler kaçışlı, sınırlar korunur
const r = V.ring(140, { label: '<x>' }); assert.ok(r.startsWith('<svg') && r.includes('>100<') && r.includes('&lt;x&gt;') && !r.includes('<x>'));
assert.ok(V.ring(-5).includes('>0<'), 'alt sınır'); assert.ok(V.ring(50, { text: '🎨' }).includes('🎨'));
const d = V.donut([{ label: 'A<b>', value: 3 }, { label: 'B', value: 1 }, { label: 'Sıfır', value: 0 }]);
assert.ok(d.includes('A&lt;b&gt;') && d.includes('75%') && d.includes('25%') && !d.includes('Sıfır'), 'yüzde ve sıfır dilim');
assert.ok(V.donut([]).includes('Veri yok'), 'boş pasta');
const b = V.bars([{ label: 'Pzt', value: 4 }, { label: 'Sal', value: 0 }]); assert.equal((b.match(/<rect/g) || []).length, 2); assert.ok(b.includes('Pzt 4'));
const bl = V.bars([{ label: 'instagram (akış/Reels)', value: 3 }, { label: 'b', value: 1 }, { label: 'c', value: 1 }, { label: 'd', value: 1 }]); assert.ok(bl.includes('>instagram…<'), 'uzun çubuk etiketi kısaltılır'); assert.ok(bl.includes('instagram (akış/Reels): 3'), 'tam etiket ipucunda kalır');
assert.equal(V.spark([1]), '', 'tek noktadan eğri çizilmez'); assert.ok(V.spark([1, 3, 2]).includes('<polyline'));
assert.equal(V.radar([{ label: 'a', value: 1 }, { label: 'b', value: 2 }]), '', 'en az 3 eksen');
assert.equal((V.radar([1, 2, 3, 4, 5].map(i => ({ label: 'e' + i, value: i * 20 }))).match(/<circle/g) || []).length, 5);
assert.ok(V.meters([{ label: 'X', value: 50, max: 100 }]).includes('width:50%'));
const h = V.heat([{ d: 0, h: 9, v: 5 }, { d: 0, h: 9, v: 5 }, { d: 6, h: 23, v: 1 }]);
assert.ok(h.includes('Pzt 08:00 · 10') && h.includes('Paz 22:00 · 1'), 'saatler kovalara toplanır');
assert.equal(V.emojiFor('Ürün tanıtımı'), '🛍️'); assert.equal(V.emojiFor('???'), '📌'); assert.equal(V.platEmo('pinterest'), '📌'); assert.equal(V.platColor('yok', 1), V.VIZ[1]);

// --- analitik serisi: günlük/haftalık kovalar, platform payı, İstanbul saati
const now = Date.parse('2026-12-18T12:00:00Z');
const rows = [{ published_at: '2026-12-17T06:00:00Z', platform: 'instagram', metrics: { likes: 10, comments: 2, reach: 100 } },
  { published_at: '2026-12-10T18:00:00Z', platform: 'facebook', metrics: { likes: 1, shares: 1 } }];
const cd = V.chartData(rows, 30, now); assert.equal(cd.series.length, 30); assert.equal(cd.series.reduce((s, x) => s + x.value, 0), 14 + 4);
assert.deepEqual(cd.plat, { instagram: 14, facebook: 4 }); assert.deepEqual(cd.cells[0], { d: 3, h: 9, v: 14 }, 'Perşembe 09:00 (İstanbul)');
assert.equal(V.chartData(rows, 90, now).series.length, 13, '90 gün haftalık');

// --- yapay zekâ çıktısı: puanlar 0–100'e sıkıştırılır, bilinmeyen anahtar atılır
const dna = C.normalizeDoc('dna', { ozet: 'x', emoji: '☕☕☕☕☕☕☕☕☕', kisilik_olcek: { samimi_resmi: 140, eglenceli_ciddi: '30', uydurma: 5, cesur_temkinli: 'yok' } });
assert.deepEqual(dna.kisilik_olcek, { samimi_resmi: 100, eglenceli_ciddi: 30 }); assert.ok(dna.emoji.length <= 8);
assert.deepEqual(C.normalizeDoc('rapor', { yonetici_ozeti: 'x', puanlar: { duzen: -4, etkilesim: 55.6, x: 9 } }).puanlar, { duzen: 0, etkilesim: 56 });
assert.deepEqual(C.normalizeDoc('rapor', { yonetici_ozeti: 'x', puanlar: 'bozuk' }).puanlar, {});
assert.ok(C.dnaProfilePrompt({ name: 'M' }, []).includes('"samimi_resmi":0-100') && C.reportPrompt({ brand: { name: 'M' } }).includes('"marka_netligi":0-100'));
assert.ok(Object.values(C.AGENTS).every(a => a.emoji), 'her ajanın emojisi var');

// --- anahtar paketleme
const pk = P.packToken({ access_token: 'a1', refresh_token: 'r1', expires_in: 60 }, 1000); assert.deepEqual(JSON.parse(pk), { a: 'a1', r: 'r1', e: 61000 });
assert.deepEqual(P.unpackToken('duz-anahtar'), { a: 'duz-anahtar' }); assert.equal(P.providerFor('tt_user'), P.tiktok); assert.equal(P.providerFor('pin_board'), P.pinterest); assert.equal(P.providerFor('x'), null);
assert.ok(P.PROVIDERS.tiktok.ready() && P.PROVIDERS.pinterest.ready());

// --- sahte fetch
const calls = []; let reply = () => ({});
globalThis.fetch = async (url, o = {}) => { const u = String(url); const body = o.body instanceof URLSearchParams ? Object.fromEntries(o.body) : o.body && typeof o.body === 'string' ? JSON.parse(o.body) : null;
  calls.push({ u, m: o.method || 'GET', body, h: o.headers }); const x = reply(u, o.method || 'GET', body); return new Response(JSON.stringify(x.json ?? {}), { status: x.status || 200 }); };

// TikTok: yetki adresi, bağlanma, fotoğraf gönderisi, yenileme, metrik
const ta = new URL(P.tiktok.authUrl('st')); assert.equal(ta.searchParams.get('redirect_uri'), 'https://social.test/kanallar/tiktok/donus'); assert.ok(ta.searchParams.get('scope').includes('video.publish'));
reply = (u) => /oauth\/token/.test(u) ? { json: { access_token: 'ta', refresh_token: 'tr', expires_in: 86400, refresh_expires_in: 31536000, open_id: 'o1' } } : /user\/info/.test(u) ? { json: { data: { user: { open_id: 'o1', display_name: 'Kuzey', username: 'kuzey', follower_count: 12 } }, error: { code: 'ok' } } } : {};
const [tt] = await P.tiktok.connect('kod'); assert.equal(tt.kind, 'tt_user'); assert.equal(tt.handle, '@kuzey'); assert.equal(tt.followers, 12); assert.equal(P.unpackToken(tt.token).r, 'tr');
calls.length = 0;
reply = (u) => /creator_info/.test(u) ? { json: { data: { privacy_level_options: ['SELF_ONLY', 'PUBLIC_TO_EVERYONE'] }, error: { code: 'ok' } } } : /content\/init/.test(u) ? { json: { data: { publish_id: 'p1' }, error: { code: 'ok' } } }
  : /status\/fetch/.test(u) ? { json: { data: { status: 'PUBLISH_COMPLETE', publicaly_available_post_id: [7001] }, error: { code: 'ok' } } } : {};
const tr = await P.tiktok.publish({ kind: 'tt_user', handle: '@kuzey' }, tt.token, { text: 'Başlık satırı\nAçıklama', title: 'Kış harmanı' }, [{ mime: 'image/png', url: 'p' }, { mime: 'image/jpeg', url: 'https://social.test/m/1' }]);
assert.deepEqual(tr, { id: '7001', url: 'https://www.tiktok.com/@kuzey/photo/7001' });
const init = calls.find(c => /content\/init/.test(c.u)).body; assert.equal(init.media_type, 'PHOTO'); assert.equal(init.post_info.privacy_level, 'PUBLIC_TO_EVERYONE'); assert.deepEqual(init.source_info.photo_images, ['https://social.test/m/1'], 'PNG ayıklanır');
assert.equal(init.post_info.title, 'Kış harmanı'); assert.equal(calls.find(c => /content\/init/.test(c.u)).h.Authorization, 'Bearer ta');
await assert.rejects(P.tiktok.publish({}, tt.token, { text: 'x' }, [{ mime: 'image/png', url: 'p' }]), (e) => e.retry === false && /JPEG ya da WEBP/.test(e.message));
reply = (u) => /status\/fetch/.test(u) ? { json: { data: { status: 'FAILED', fail_reason: 'picture_size_check_failed' }, error: { code: 'ok' } } } : /creator_info/.test(u) ? { json: { data: { privacy_level_options: ['SELF_ONLY'] }, error: { code: 'ok' } } } : { json: { data: { publish_id: 'p2' }, error: { code: 'ok' } } };
await assert.rejects(P.tiktok.publish({}, tt.token, { text: 'x' }, [{ mime: 'image/jpeg', url: 'j' }]), /picture_size_check_failed/);
reply = (u) => /status\/fetch/.test(u) ? { json: { data: { status: 'PROCESSING_DOWNLOAD' }, error: { code: 'ok' } } } : /creator_info/.test(u) ? { json: { data: { privacy_level_options: ['SELF_ONLY'] }, error: { code: 'ok' } } } : { json: { data: { publish_id: 'p3' }, error: { code: 'ok' } } };
await assert.rejects(P.tiktok.publish({}, tt.token, { text: 'x' }, [{ mime: 'image/jpeg', url: 'j' }]), (e) => e.retry === false && /hâlâ işliyor \(iş p3\)/.test(e.message), 'tamamlanmadan paylaşıldı sayılmaz');
reply = () => ({ status: 401, json: { error: { code: 'access_token_invalid', message: 'geçersiz' } } });
await assert.rejects(P.tiktok.publish({}, tt.token, { text: 'x' }, [{ mime: 'image/jpeg', url: 'j' }]), (e) => e.auth === true);
assert.equal(await P.tiktok.fresh({}, tt.token), tt.token, 'süresi dolmayan anahtar yenilenmez');
const old = JSON.stringify({ a: 'eski', r: 'tr', e: Date.now() - 1 }); reply = (u) => /oauth\/token/.test(u) ? { json: { access_token: 'yeni', expires_in: 86400 } } : {};
const nt = P.unpackToken(await P.tiktok.fresh({}, old)); assert.equal(nt.a, 'yeni'); assert.equal(nt.r, 'tr', 'yenileme anahtarı korunur');
assert.equal(calls.at(-1).body.grant_type, 'refresh_token');
reply = () => ({ json: { data: { videos: [{ id: '7001', like_count: 5, comment_count: 1, share_count: 2, view_count: 90 }] }, error: { code: 'ok' } } });
assert.deepEqual(await P.tiktok.postMetrics({}, tt.token, '7001'), { views: 90, likes: 5, comments: 1, shares: 2 }); assert.equal(await P.tiktok.postMetrics({}, tt.token, 'v_pub_x'), null);

// Pinterest: panolar hesap olur, gizli pano atlanır, tekli/çoklu görsel, metrik
assert.equal(new URL(P.pinterest.authUrl('s')).searchParams.get('redirect_uri'), 'https://social.test/kanallar/pinterest/donus');
reply = (u) => /oauth\/token/.test(u) ? { json: { access_token: 'pa', refresh_token: 'pr', expires_in: 2592000, refresh_token_expires_in: 5184000 } } : /user_account/.test(u) ? { json: { username: 'kuzey', follower_count: 40 } }
  : /boards/.test(u) ? { json: { items: [{ id: 'b1', name: 'Tarifler', privacy: 'PUBLIC' }, { id: 'b2', name: 'Gizli', privacy: 'SECRET' }] } } : {};
calls.length = 0; const boards = await P.pinterest.connect('kod'); assert.deepEqual(boards.map(x => x.external_id), ['b1']); assert.equal(boards[0].handle, '@kuzey · Tarifler');
assert.ok(calls[0].h.Authorization.startsWith('Basic ') && calls[0].body.continuous_refresh === 'true');
calls.length = 0; reply = () => ({ json: { id: '99' } });
const pr = await P.pinterest.publish({ external_id: 'b1' }, boards[0].token, { text: 'Kış harmanı\nAçıklama' }, [{ mime: 'image/png', url: 'u1' }]);
assert.deepEqual(pr, { id: '99', url: 'https://www.pinterest.com/pin/99/' }); assert.deepEqual(calls[0].body.media_source, { source_type: 'image_url', url: 'u1' }); assert.equal(calls[0].body.title, 'Kış harmanı');
calls.length = 0; await P.pinterest.publish({ external_id: 'b1' }, boards[0].token, { text: 'x' }, [1, 2, 3, 4, 5, 6].map(i => ({ mime: 'image/jpeg', url: 'u' + i })));
assert.equal(calls[0].body.media_source.source_type, 'multiple_image_urls'); assert.equal(calls[0].body.media_source.items.length, 5, 'en çok 5 görsel');
await assert.rejects(P.pinterest.publish({}, 't', { text: 'x' }, []), (e) => e.retry === false);
reply = () => ({ json: { all: { summary_metrics: { IMPRESSION: 300, SAVE: 7, PIN_CLICK: 4, OUTBOUND_CLICK: 2 } } } });
assert.deepEqual(await P.pinterest.postMetrics({}, boards[0].token, '99'), { views: 300, saved: 7, clicks: 6 });
reply = () => ({ status: 401, json: { message: 'Authentication failed' } }); await assert.rejects(P.pinterest.followers({}, 'x'), (e) => e.auth === true);
console.log('social_viz: tamam');
