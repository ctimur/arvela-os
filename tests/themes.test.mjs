import { THEMES, resolveTheme, themeCss, DEFAULT_THEME } from '../app/themes.js';
import { registerSettings, loadThemes, currentThemeCss, currentTheme } from '../app/ext-settings.js';
import assert from 'node:assert';

assert.ok(THEMES.klasik && THEMES.defter && THEMES.atlas, 'üç tema kayıtlı');
assert.equal(DEFAULT_THEME, 'atlas', 'Atlas varsayılan');
assert.ok(themeCss('atlas', { vurgu: 'lacivert' }).includes('#2F4A6B') && themeCss('atlas', {}).includes('--paper:#F6F5F2'), 'Atlas vurgu rengi');
assert.equal(THEMES.defter.dark, false, 'Defter yalnız açık mod'); assert.ok(THEMES.atlas.dark && THEMES.klasik.dark);
assert.equal(themeCss('klasik'), '', 'klasik temel CSS ile aynı');
assert.equal(resolveTheme('yok').id, DEFAULT_THEME, 'bilinmeyen tema varsayılana döner');
const r = resolveTheme('defter', { vurgu: 'lacivert', kenar: '<script>', yogunluk: 'sik' });
assert.deepEqual(r.opts, { kenar: 'acik', zemin: 'beyaz', vurgu: 'lacivert', kose: 'yumusak', yogunluk: 'sik', kayit: 'yan' }, 'geçersiz değer varsayılana döner');
const css = themeCss('defter', r.opts);
assert.ok(css.includes('#2F4A6B') && css.includes('padding:8px 12px') && !css.includes('<'), 'ayarlar CSS\'e yansır');
assert.ok(!themeCss('defter', { kenar: 'koyu' }).includes('.side{background'), 'koyu kenar çubuğunda kenar rengi değişmez');
// Tabler: 7 kategoride ayarlar; renkler yalnız Tasarım Kitabı'ndan
{ const T = THEMES.tabler; assert.ok(T && T.dark, 'Tabler kayıtlı, koyu mod destekli');
  const G = T.groups.map(g => g[0]); assert.deepEqual(G, ['renk', 'yerlesim', 'arayuz', 'formlar', 'ekstra', 'eklentiler', 'ikonlar']);
  for (const [k, d] of Object.entries(T.options)) { assert.ok(G.includes(d.group), 'ayarın kategorisi var: ' + k); assert.ok(Object.hasOwn(d.values, d.default), 'varsayılan geçerli: ' + k); }
  for (const g of G) assert.ok(Object.values(T.options).some(d => d.group === g), 'kategoride ayar var: ' + g);
  const BRAND = ['#B08433', '#E2BE7A', '#141A22', '#0B0D12', '#F7F4EE'];
  for (const d of Object.values(T.options)) if (d.type === 'color') for (const c of Object.values(d.colors)) assert.ok(BRAND.includes(c), 'yalnız marka rengi: ' + c);
  const t = themeCss('tabler', {});
  assert.ok(t.includes('--paper:#F7F4EE') && t.includes('--btn:#7A5A1E;--btn-t:#fff'), 'Paper zemin, ana düğme koyu altın + beyaz (AA)');
  assert.ok(t.includes('html[data-mode=koyu]:root{--paper:#0B0D12;--surf:#141A22') && t.includes('--tb-acc:#E2BE7A') && t.includes('html[data-mode=sistem]:root'), 'koyu mod Night/Ink, Champagne vurgu');
  assert.ok(themeCss('tabler', { koyuVurgu: 'altin' }).includes('--tb-acc:#B08433;--tb-acc-t:#0B0D12'), 'koyu modda Gold vurgu');
  assert.ok(themeCss('tabler', { vurgu: 'murekkep' }).includes('--btn:#141A22'), 'Ink vurgu');
  const t2 = themeCss('tabler', { menu: 'acik', yogunluk: 'sik', kart: 'golge', tablo: 'cerceve', sekme: 'alticizgi', alanStil: 'alticizgi', odak: 'cizgi', onbaslik: 'gizle', komut: 'ust', bildirim: 'serit', ilerleme: 'kalin', ikonKalinlik: 'ince', ikonBoyut: 'buyuk', menuIkon: 'gizle', genislik: 'kutulu', kose: 'keskin' });
  assert.ok(/html\[data-mode=acik\] \.side\{background:#FFFFFF/.test(t2) && !t.includes('.side{background:#FFFFFF'), 'açık menü yalnız açık modda');
  for (const x of ['.card{padding:14px 16px', 'th,td{border:1px solid var(--line)}', 'box-shadow:inset 0 -2px 0 var(--tb-acc)', 'border-width:0 0 1.5px', '.page-head .eyebrow{display:none}', '.cmdk{margin-top:10vh}', 'border-left:3px solid var(--tb-acc)', '.prog{height:8px', 'svg{stroke-width:1.5}', 'a svg{width:22px;height:22px}', '.side .side-nav a svg{display:none}', 'max-width:1180px', '--r-card:2px']) assert.ok(t2.includes(x) && !t.includes(x), 'ayar etkisi: ' + x);
  assert.ok(t.includes('svg{stroke-width:2}') && t.includes(':focus-visible{outline:2px solid var(--tb-acc)') && t2.includes(':focus-visible{outline:2px solid var(--tb-acc)'), 'odak her ayarda görünür');
  assert.ok(t.includes('.side{background:#141A22}') && !t.includes('.side{background:var(--ink)}'), 'koyu menü sabit Ink');
  for (const c of [t, t2]) assert.equal((c.match(/\{/g) || []).length, (c.match(/\}/g) || []).length, 'parantez dengesi');
  assert.ok(!themeCss('tabler', { menu: '<x>', vurgu: 'lacivert' }).includes('<') && themeCss('tabler', { vurgu: 'lacivert' }).includes('--btn:#7A5A1E'), 'geçersiz ya da marka dışı ayar varsayılana döner'); }
// Künye: editoryal tema; açık/koyu mod, numaralı menü, çizgi kalınlığı
{ assert.ok(THEMES.kunye && THEMES.kunye.dark, 'Künye kayıtlı, koyu mod destekli');
  const k = themeCss('kunye', {}); const kin = themeCss('kunye', { cizgi: 'ince', numara: 'gizle', vurgu: 'lacivert' });
  assert.ok(k.includes('border-top:2px solid var(--rule)') && kin.includes('border-top:1px solid var(--rule)') && !kin.includes('2px solid var(--rule)'), 'çizgi kalınlığı');
  assert.ok(k.includes('counter(ng,decimal-leading-zero)') && !kin.includes('counter(ng'), 'menü numaraları ayarla açılır/kapanır');
  assert.ok(kin.includes('--acc-k:#2F4A6B') && k.includes('--acc-k:#7A5A1E'), 'açık modda vurgu metin tonu (AA)');
  assert.ok(k.includes('html[data-mode=koyu]:root{--paper:#0B0D12;--rule:#E2BE7A') && k.includes('html[data-mode=sistem]:root'), 'koyu modda Night zemin, Champagne çizgi');
  assert.ok(/html\[data-mode=acik\] \.side\{background:#F2EEE5/.test(k) && !/(^|\})\.side\{background/.test(k), 'açık dizin menüsü yalnız açık modda');
  assert.equal((k.match(/\{/g) || []).length, (k.match(/\}/g) || []).length, 'parantez dengesi');
  assert.ok(!themeCss('kunye', { cizgi: '<x>' }).includes('<'), 'geçersiz ayar varsayılana döner');
  assert.ok(themeCss('kunye', { yogunluk: 'sik' }).includes('.r{padding-top:10px')); }
for (const [id, th] of Object.entries(THEMES)) { assert.ok(th.name && th.desc && th.swatch?.length, id + ' tanımı eksiksiz'); for (const d of Object.values(th.options)) assert.ok(Object.hasOwn(d.values, d.default), id + ' varsayılanı geçerli'); }

// kaydetme ve önbellek
const rows = []; const routes = {}; let to = '';
const q = async (sql, args) => { rows.push(args); };
const api = registerSettings({ route: (m, p, fn) => { routes[`${m} ${p}`] = fn; }, all: async () => [], q, need: (ctx, ...roles) => { if (!roles.includes(ctx.user.role)) throw Object.assign(new Error('yetki'), { status: 403 }); },
  layout: (c, t, b) => b, h: String, csrfField: () => '', redirect: (r, u) => { to = u; }, send: () => {}, audit: async () => {} });
await routes['POST /ayarlar/tema']({ user: { role: 'admin', agency_id: 7 }, body: { tema: 'defter', o_vurgu: 'zeytin' } }, {}, {});
assert.equal(currentTheme(7).id, 'defter'); assert.ok(currentThemeCss(7).includes('#4F6B3A'), 'etkin tema hemen uygulanır'); assert.equal(to, '/ayarlar/tema?tema=defter');
assert.deepEqual(rows.map(x => x[1]), ['theme.id', 'theme.opts']);
await routes['POST /ayarlar/tema']({ user: { role: 'admin', agency_id: 7 }, body: { tema: 'defter' } }, {}, {});
assert.equal(currentTheme(7).opts.vurgu, 'zeytin', 'yalnız tema seçilirse ayarlar korunur');
await assert.rejects(routes['POST /ayarlar/tema']({ user: { role: 'staff', agency_id: 7 }, body: { tema: 'klasik' } }, {}, {}), (e) => e.status === 403, 'yalnız Yönetici');
assert.ok(api.previewCss('defter', 7).includes('#4F6B3A')); assert.equal(api.previewCss('yok', 7), null);
await loadThemes(async () => [{ agency_id: 3, key: 'theme.id', value: 'defter' }, { agency_id: 3, key: 'theme.opts', value: 'bozuk' }]);
assert.equal(currentTheme(3).id, 'defter', 'bozuk ayar kaydı varsayılan ayarlarla açılır');
console.log('themes: ok');
import { themeOpts, splitRecord } from '../app/ext-settings.js';
{ const c = { user: { role: 'admin', agency_id: 7 }, url: new URL('http://x/') };
  assert.equal(splitRecord(c), true, 'Defter: varsayılan yan yana');
  assert.equal(splitRecord({ ...c, url: new URL('http://x/?onizle=klasik') }), false, 'önizleme ayarı uygulanır');
  assert.equal(splitRecord({ user: { role: 'staff', agency_id: 7 }, url: new URL('http://x/?onizle=klasik') }), true, 'önizleme yalnız Yönetici');
  assert.equal(themeOpts({ user: { role: 'admin', agency_id: 99 }, url: new URL('http://x/') }).id, 'atlas'); console.log('tema düzeni: ok'); }
