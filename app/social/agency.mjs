// Arvela Social — Ajans katmanı ekranları (yalnız Arvela yöneticileri): Ajans merkezi, Marka DNA görüşmesi (müşteri bağlantısıyla),
// rapor/strateji/içgörü, moodboard ve tasarım temaları, istem stüdyosu + zip yükleme, yapay zekâ ajanları ve otomatik pilot.
import { route, send, redirect, audit, need } from './server.mjs';
import { one, all, q } from './db.mjs';
import { layout, csrf, badge, publicPage } from './ui.mjs';
import { esc, nn, int, clip, sha, token, HttpError, fmtDateTime, fmtDate, imageType } from './lib.mjs';
import { PLATFORMS } from './plans.mjs';
import { imageReady } from './ai.mjs';
import { qcLabel, qcTone } from './image-core.mjs';
const FORMAT_TR = { kare: 'Kare', dikey: 'Dikey 4:5', hikaye: 'Hikâye 9:16' };
import { saveImage, MAX_IMAGE } from './media.mjs';
import { AGENTS, TASKS, DOC_KIND, DOC_ST, DOC_TONE, DNA_TOPICS, DNA_MIN, DNA_MAX, QTYPES, ENGINES, STAGES, pipeline, scorecard, readZip, postIdFromName,
  dnaQuestionPrompt, normalizeQuestion, dnaCoverage, DNA_EMOJI, PERSONA_AXES, PERSONA_KEYS, REPORT_SCORES } from './agents-core.mjs';
import { ring, donut, bars, spark, radar, meters, emojiFor, VIZ, platEmo, platColor } from './viz.mjs';
import { dnaOf, latestDoc, brandState, addLesson } from './agency-data.mjs';
import { PROVIDERS } from './providers.mjs';
import { PROV as CONNECT, configured as connectReady } from './connect.mjs';
import { vaultReady } from './vault.mjs';
import { startRun, callAgent, agencyReady, applyDnaToBrand, applyTheme, themeImages, autopilotTick } from './agency-run.mjs';
import { GUIDE_MAX } from './ai-core.mjs';
import { requireSetup } from './setup.mjs';
import { saveLogo } from './brands.mjs';
import { MIN_VISUALS } from './setup-core.mjs';
import { mediaChanged, byUser } from './approval.mjs';

export const needAgency = (ctx) => { need(ctx); if (!ctx.admin) throw new HttpError(403, 'Ajans paneli yalnız Arvela yöneticilerine açık.'); if (ctx.user.role === 'approver') throw new HttpError(403, 'Bu işlem için yetkiniz yok.'); };
const brandOrGo = (ctx, res) => { if (!ctx.brand) { redirect(res, '/markalar'); return null; } return ctx.brand; };
const ST_DOT = { tamam: 'ok', bekliyor: 'warn', devam: 'warn', duzeltme: 'bad', yok: '' };
const ST_TXT = { tamam: 'Tamam', bekliyor: 'Onay bekliyor', devam: 'Sürüyor', duzeltme: 'Düzeltme', yok: 'Başlamadı' };
const RUN_ST = { calisiyor: ['Çalışıyor', 'warn'], bitti: ['Bitti', 'ok'], hata: ['Hata', 'bad'] };
const initials = (n) => String(n).split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
export const agentAv = (k, size = 36) => { const a = AGENTS[k] || AGENTS.direktor; return `<span class="ag-av" style="width:${size}px;height:${size}px;background:${a.color};font-size:${Math.round(size * .5)}px" title="${esc(a.name)}" aria-label="${esc(a.name)}">${a.emoji || esc(initials(a.name))}</span>`; };
const DNA_SHORT = { kimlik: 'Hikâye', urun: 'Ürün', kitle: 'Kitle', rakip: 'Rakip', fark: 'Fark', kisilik: 'Kişilik', gorsel: 'Görsel', hedef: 'Hedef', kanal: 'Kanal', sinir: 'Sınır' };
const STAGE_EMOJI = { dna: '🧬', rapor: '📊', strateji: '🎯', moodboard: '🎨', plan: '🗓️', uretim: '🖼️', yayin: '📣', olcum: '📈' };
const POST_ST = { fikir: ['💡', 'Fikir'], taslak: ['📝', 'Taslak'], onay: ['⏳', 'Onayda'], duzeltme: ['🔁', 'Düzeltme'], onaylandi: ['✅', 'Onaylı'], paylasildi: ['📣', 'Paylaşıldı'] };
const PERSONA_EMO = ['👩‍💼', '🧑‍🎓', '👨‍👩‍👧', '🧔', '👵', '🧑‍🍳'];
const chips = (xs, emo = '', cls = 'tagp') => (xs || []).length ? `<div class="chips">${xs.map(x => `<span class="${cls}">${emo ? emo + ' ' : ''}${esc(typeof x === 'string' ? x : JSON.stringify(x))}</span>`).join('')}</div>` : '<p class="muted">—</p>';
// Kişilik ekseni: iki uç arasında konum
const pslider = (k, v) => `<div class="pslider"><span>${esc(PERSONA_AXES[k][0])}</span><span class="ps-t"><i style="left:${Math.max(0, Math.min(100, Number(v) || 0))}%"></i></span><span>${esc(PERSONA_AXES[k][1])}</span></div>`;
const li = (xs) => (xs || []).length ? `<ul>${xs.map(x => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>` : '<p class="muted">—</p>';
const pageHead = (title, sub, right = '') => `<div class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right ? `<div class="row" style="align-items:center">${right}</div>` : ''}</div>`;
const noAi = () => agencyReady() ? '' : '<div class="note">Yapay zekâ bu sunucuda etkin değil (ANTHROPIC_API_KEY). Ajanlar çalışmaz; DNA görüşmesi sabit soru bankasıyla sürer.</div>';
const runButton = (ctx, task, label, { cls = 'gold', note = false, extra = '' } = {}) => `<form method="post" action="/ajans/calistir" class="stack" data-busy="Ajan çalışıyor…">${csrf(ctx)}<input type="hidden" name="task" value="${task}">${extra}
${note ? `<details class="note-d"><summary>Ajana not ekle</summary><textarea name="note" rows="2" maxlength="800" aria-label="Ajana not" placeholder="Örn. Kış kampanyasını öne çıkar; reklam bütçesi yok"></textarea></details>` : ''}<div><button class="${cls}">${esc(label)}</button></div></form>`;

// ---------- Belge görünümleri ----------
const sec = (t, html, emo = '') => `<section class="doc-sec"><h3>${emo ? `<span class="h-emo">${emo}</span>` : ''}${esc(t)}</h3>${html}</section>`;
const tbl = (head, rows) => `<div class="tbl"><table class="rs"><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(head[i])}">${c}</td>`).join('')}</tr>`).join('')}</table></div>`;
const t = (v) => esc(v == null ? '' : typeof v === 'object' ? (Array.isArray(v) ? v.join(', ') : JSON.stringify(v)) : v);
function renderDoc(kind, b, { ctx, doc, answers } = {}) {
  if (!b) return '<p class="muted">Boş belge.</p>';
  if (kind === 'dna') { const ks = b.kisilik_olcek || {}; const keys = PERSONA_KEYS.filter(k => ks[k] != null);
    const cnt = {}; for (const a of answers || []) if (String(a.cevap || '').trim()) cnt[a.konu] = (cnt[a.konu] || 0) + 1;
    return `<section class="dna-hero"><div class="dna-emo" aria-hidden="true">${esc(b.emoji || '🧬')}</div><div class="dna-hero-b"><p class="eyebrow">Marka vaadi</p><h2>${t(b.vaat || b.misyon)}</h2><p>${t(b.ozet)}</p>
<div class="chips">${b.arketip ? `<span class="tagp tag-d">🧭 ${t(String(b.arketip).split(/[:—–(-]/)[0].trim())}</span>` : ''}${(b.degerler || []).map(v => `<span class="tagp tag-d">✦ ${esc(v)}</span>`).join('')}</div></div></section>
<div class="grid2">${sec('Marka kişiliği', keys.length ? keys.map(k => pslider(k, ks[k])).join('') : `<p><strong>${t(b.ses?.ton)}</strong></p><div class="empty-v"><span>🎚️</span><p>Bu profil kişilik ölçeği eklenmeden önce çıkarıldı. Profili aynı cevaplarla yeniden çıkarınca beş eksenli kişilik grafiği ve marka emojisi eklenir.</p>
${ctx && agencyReady() ? `<form method="post" action="/dna/bitir" data-busy="Profil yeniden çıkarılıyor…">${csrf(ctx)}<button class="ghost">✨ Profili yeniden çıkar</button></form>` : ''}</div>`, '🎭')}
${sec('DNA kapsamı', (answers || []).length ? `<div class="center">${radar(Object.keys(DNA_TOPICS).map(k => ({ label: `${DNA_EMOJI[k]} ${DNA_SHORT[k]}`, value: Math.min(100, (cnt[k] || 0) * 50) })), { size: 230 })}</div><p class="muted center" style="font-size:12px">Her konuya verilen cevap sayısı · ${(answers || []).length} cevap</p>` : '<p class="muted">Cevaplar bulunamadı.</p>', '🧩')}</div>
<div class="grid2">${sec('Misyon', `<p class="big-q">“${t(b.misyon)}”</p>${b.arketip ? `<p class="muted">Arketip: ${t(b.arketip)}</p>` : ''}`, '🚀')}
${sec('Ses tonu', `<p><strong>${t(b.ses?.ton)}</strong></p><div class="grid2 dos"><div class="do">${(b.ses?.yap || []).map(x => `<p>✅ ${esc(x)}</p>`).join('') || '—'}</div><div class="dont">${(b.ses?.yapma || []).map(x => `<p>⛔ ${esc(x)}</p>`).join('') || '—'}</div></div>
${(b.ses?.ornek_cumleler || []).length ? `<div class="bubbles">${b.ses.ornek_cumleler.map(x => `<span class="bubble">💬 ${esc(x)}</span>`).join('')}</div>` : ''}`, '🗣️')}</div>
${sec('Personalar', `<div class="grid3">${(b.personalar || []).map((p, i) => `<div class="mini persona"><div class="row" style="align-items:center;gap:10px"><span class="p-emo" aria-hidden="true">${PERSONA_EMO[i % PERSONA_EMO.length]}</span><div><strong>${t(p.ad)}</strong><p class="muted" style="font-size:13px">${t(p.profil)}</p></div></div>
<p>🎯 <b>İhtiyaç:</b> ${t(p.ihtiyac)}</p><p>🤔 <b>İtiraz:</b> ${t(p.itiraz)}</p><p>📱 <b>Kanal:</b> ${t(p.kanal)}</p></div>`).join('')}</div>`, '👥')}
${sec('İçerik sütunları', `<div class="pillars">${(b.icerik_sutunlari || []).map((x, i) => `<div class="pillar" style="--c:${VIZ[i % VIZ.length]}"><span aria-hidden="true">${emojiFor(x)}</span><b>${esc(x)}</b></div>`).join('')}</div>`, '🧱')}
<div class="grid2">${sec('Farklılaştırıcılar', chips(b.farklilastiricilar, '💎'), '🏆')}${sec('Rakipler', `<div class="stack">${(b.rakipler || []).map(r => `<div class="vs"><b>⚔️ ${t(r.ad)}</b><span class="muted">${t(r.not)}</span></div>`).join('') || '—'}</div>`, '🥊')}
${sec('Görsel dünya', `<p><strong>${t(b.gorsel?.his)}</strong></p><p class="muted">📷 ${t(b.gorsel?.fotograf)}</p>${chips(b.gorsel?.renk_ipuclari, '🎨')}`, '🖼️')}${sec('Yasaklar', chips(b.yasaklar, '🚫', 'tagp tag-bad'), '🚧')}</div>
${sec('Hedefler', `<div class="goals">${(b.hedefler || []).map(h => `<div class="goal"><span aria-hidden="true">🎯</span><div><b>${t(h.hedef)}</b><small>${t(h.olcut)}</small></div></div>`).join('')}</div>`, '🏁')}${(b.varsayimlar || []).length ? sec('Varsayımlar (doğrulanmalı)', chips(b.varsayimlar, '⚠️', 'tagp tag-warn'), '🔍') : ''}`; }
  if (kind === 'rapor') { const ps = Object.entries(b.puanlar || {}).filter(([k]) => REPORT_SCORES[k]); const avg = ps.length ? Math.round(ps.reduce((x, [, v]) => x + v, 0) / ps.length) : null;
    return `${avg == null ? '<div class="note">📊 Bu rapor puan grafikleri eklenmeden önce yazıldı. Yeni sürüm hazırlandığında dijital sağlık skoru ve radar grafiği de gelir.</div>' : ''}${avg != null ? `<section class="score-hero"><div class="sh-ring">${ring(avg, { size: 120, stroke: 12, label: 'Dijital sağlık skoru' })}<b>Dijital sağlık skoru</b><small>${avg >= 70 ? '💪 Güçlü' : avg >= 45 ? '🌱 Gelişiyor' : '🛠️ Temelden kurulmalı'}</small></div>
<div class="sh-radar">${radar(ps.map(([k, v]) => ({ label: REPORT_SCORES[k], value: v })), { size: 250 })}</div><div class="sh-list">${meters(ps.map(([k, v]) => ({ label: REPORT_SCORES[k], value: v, max: 100, color: v >= 70 ? '#2F6B3A' : v >= 45 ? '#B08433' : '#B4532A' })), { unit: '' })}</div></section>` : ''}
<p class="lead">${t(b.yonetici_ozeti)}</p>${b.konumlandirma ? `<div class="note">📍 <strong>Konumlandırma:</strong> ${t(b.konumlandirma)}</div>` : ''}
${sec('Durum analizi (SWOT)', `<div class="swot"><div><strong>💪 Güçlü</strong>${li(b.durum?.guclu)}</div><div><strong>⚠️ Zayıf</strong>${li(b.durum?.zayif)}</div><div><strong>🚀 Fırsat</strong>${li(b.durum?.firsat)}</div><div><strong>🛡️ Tehdit</strong>${li(b.durum?.tehdit)}</div></div>`, '🧭')}
${sec('Hedef kitle', `<div class="grid3">${(b.hedef_kitle || []).map((x, i) => `<div class="mini persona"><div class="row" style="align-items:center;gap:10px"><span class="p-emo" aria-hidden="true">${PERSONA_EMO[i % PERSONA_EMO.length]}</span><strong>${t(x.segment)}</strong></div><p>🔎 ${t(x.icgoru)}</p><p>💬 <b>${t(x.mesaj)}</b></p></div>`).join('')}</div>`, '👥')}
${sec('Rakip analizi', tbl(['Rakip', 'Yaklaşım', 'Bizim fırsatımız'], (b.rakip_analizi || []).map(x => [`⚔️ ${t(x.rakip)}`, t(x.yaklasim), `🚀 ${t(x.bosluk)}`])), '🥊')}
${sec('Kanal stratejisi', `<div class="chan-cards">${(b.kanal_stratejisi || []).map(x => `<div class="mini chan-c" style="--c:${platColor(x.kanal)}"><strong>${platEmo(x.kanal)} ${t(PLATFORMS[x.kanal]?.name || x.kanal)}</strong><p>${t(x.rol)}</p><p class="muted">⏱️ ${t(x.siklik)} · 🎞️ ${t(x.formatlar)}</p><p class="muted">📏 ${t(x.kpi)}</p></div>`).join('')}</div>`, '📱')}
${sec('İçerik sütunları', `<div class="split">${donut((b.icerik_sutunlari || []).map(x => ({ label: x.ad, value: x.oran })), { center: (b.icerik_sutunlari || []).length, sub: 'sütun' })}<div class="grid2">${(b.icerik_sutunlari || []).map(x => `<div class="mini"><strong>${emojiFor(x.ad)} ${t(x.ad)}</strong> <span class="badge gold">%${t(x.oran)}</span><p>${t(x.amac)}</p>${li(x.ornekler)}</div>`).join('')}</div></div>`, '🧱')}
${sec('Dijital pazarlama', tbl(['Alan', 'Öneri', 'Öncelik'], (b.dijital_pazarlama || []).map(x => [t(x.alan), t(x.oneri), badge(x.oncelik === 'yuksek' ? '🔥 Yüksek' : x.oncelik === 'orta' ? '⚡ Orta' : x.oncelik === 'dusuk' ? '🌿 Düşük' : x.oncelik || '-', x.oncelik === 'yuksek' ? 'bad' : x.oncelik === 'orta' ? 'warn' : '')])), '💡')}
${sec('Ölçütler (KPI)', `<div class="kpi-cards">${(b.kpi || []).map(x => `<div class="kpi-c"><small>📏 ${t(x.metrik)}</small><div class="kpi-ft"><span>${t(x.baslangic)}</span><i aria-hidden="true">→</i><b>${t(x.hedef)}</b></div><small class="muted">⏳ ${t(x.sure)}</small></div>`).join('')}</div>`, '🎯')}
${sec('90 günlük yol haritası', `<ol class="timeline">${(b.yol_haritasi || []).map((x, i) => `<li><span class="tl-dot" aria-hidden="true">${['🌱', '🚀', '🏆', '⭐', '🔭', '🎉'][i] || '⭐'}</span><div><b>${t(x.donem)}</b><span class="tl-f">${t(x.odak)}</span>${li(x.isler)}</div></li>`).join('')}</ol>`, '🗺️')}${(b.riskler || []).length ? sec('Riskler', chips(b.riskler, '⚠️', 'tagp tag-warn'), '🛡️') : ''}`; }
  if (kind === 'strateji') return `<section class="dna-hero"><div class="dna-emo" aria-hidden="true">🎯</div><div class="dna-hero-b"><p class="eyebrow" title="${t(b.donem)}">${t(b.donem && String(b.donem).length > 70 ? String(b.donem).slice(0, 68).trimEnd() + '…' : b.donem) || 'Dönem'}</p><h2>${t(b.amac)}</h2></div></section>
${sec('Hedefler', `<div class="goals">${(b.hedefler || []).map(x => `<div class="goal"><span aria-hidden="true">🎯</span><div><b>${t(x.hedef)}</b><small>${t(x.metrik)}</small></div><strong class="goal-v">${t(x.deger)}</strong></div>`).join('')}</div>`, '🏁')}
<div class="grid2">${sec('İçerik karışımı', donut((b.icerik_karisimi || []).map(x => ({ label: `${x.sutun}${x.format ? ' · ' + x.format : ''}`, value: x.oran })), { center: (b.icerik_karisimi || []).length, sub: 'içerik türü' }), '🍩')}
${sec('Yayın ritmi', `${bars((b.yayin_ritmi || []).map(x => ({ label: ritmLabel(x.kanal, (b.yayin_ritmi || []).map(y => y.kanal)), value: x.haftalik })), { h: 150, unit: ' / hafta' })}<div class="chips">${(b.yayin_ritmi || []).map(x => `<span class="tagp">${platEmo(x.kanal)} ${t(x.saatler)}</span>`).join('')}</div>`, '⏱️')}</div>
${sec('Taktikler', `<div class="grid2">${(b.taktikler || []).map(x => `<div class="mini"><strong>⚡ ${t(x.ad)}</strong><p>${t(x.aciklama)}</p><p class="muted">${platEmo(x.kanal)} ${t(x.kanal)} · 🔁 ${t(x.siklik)}</p></div>`).join('')}</div>`, '♟️')}
${sec('Deneyler (A/B)', `<div class="grid2">${(b.deneyler || []).map(x => `<div class="mini exp"><strong>🧪 ${t(x.hipotez)}</strong><p>🅰️🅱️ ${t(x.test)}</p><p class="muted">📏 ${t(x.metrik)} · ⏳ ${t(x.sure)}</p></div>`).join('')}</div>`, '🔬')}
${(b.kampanyalar || []).length ? sec('Kampanya fikirleri', `<div class="grid3">${b.kampanyalar.map(x => `<div class="mini"><strong>🎉 ${t(x.ad)}</strong><small class="muted">🗓️ ${t(x.zaman)}</small><p>${t(x.fikir)}</p></div>`).join('')}</div>`, '📣') : ''}${(b.riskler || []).length ? sec('Riskler', chips(b.riskler, '⚠️', 'tagp tag-warn'), '🛡️') : ''}`;
  if (kind === 'moodboard') return `<div class="boards">${(b.temalar || []).map((th, i) => `<article class="board"><div class="board-pal">${th.palet.map(c => `<div style="background:${esc(c.hex)}"><span style="color:${onHex(c.hex)}">${esc(c.ad)}<br><b>${esc(c.hex)}</b><br><small>${esc(c.rol)}</small></span></div>`).join('')}</div>
<div class="board-b"><h3>${esc(th.ad)}</h3><p>${t(th.konsept)}</p>
<div class="type-spec" style="background:${esc(th.palet.find(c => /zemin/i.test(c.rol))?.hex || '#F7F4EE')};color:${esc(th.palet.find(c => /metin|ana/i.test(c.rol))?.hex || '#141A22')}"><span class="ts-h">Aa ${esc(th.ad)}</span><span>${t(th.tipografi?.baslik)} / ${t(th.tipografi?.metin)}</span></div>
<p><strong>Fotoğraf:</strong> ${t(th.fotograf)}</p><p><strong>Kompozisyon:</strong> ${t(th.kompozisyon)} · <strong>Doku:</strong> ${t(th.doku)}</p>
<div class="chips">${(th.anahtar_kelimeler || []).map(k => `<span class="tagp">${esc(k)}</span>`).join('')}</div>
<div class="grid2"><div><strong>Yap</strong>${li(th.yap)}</div><div><strong>Yapma</strong>${li(th.yapma)}</div></div>
${(th.gorseller || []).length ? `<div class="thumbs">${th.gorseller.map(id => `<img src="/medya/${int(id)}?k=1" alt="">`).join('')}</div>` : ''}
${(th.istemler || []).length ? `<details><summary>Görsel istemleri (${th.istemler.length})</summary>${th.istemler.map((p, j) => `<div class="prompt"><code id="mp-${i}-${j}">${esc(p)}</code><button class="ghost" data-copy="#mp-${i}-${j}">Kopyala</button></div>`).join('')}</details>` : ''}
${ctx && doc && doc.status !== 'arsiv' ? `<div class="row"><form method="post" action="/belge/${doc.id}/tema">${csrf(ctx)}<input type="hidden" name="i" value="${i}"><button class="${ctx.themeName === th.ad ? 'ghost' : 'gold'}">${ctx.themeName === th.ad ? '✓ Seçili tema' : 'Bu temayı seç'}</button></form>
${imageReady() && (th.istemler || []).length ? `<form method="post" action="/belge/${doc.id}/tema-gorsel" data-busy="Görseller üretiliyor…">${csrf(ctx)}<input type="hidden" name="i" value="${i}"><button class="ghost">Moodboard görselleri üret</button></form>` : ''}</div>` : ''}</div></article>`).join('')}</div>`;
  if (kind === 'istem') return `<p class="muted">Her istemi motoruna yapıştırın; üretilen dosyaları <strong>tablodaki dosya adıyla</strong> kaydedip tek zip halinde aşağıdan yükleyin. Dosyalar ilgili gönderilere otomatik eklenir.</p>
${(b.ogeler || []).map((o, i) => `<div class="prompt-card"><div class="row" style="justify-content:space-between;align-items:center"><strong><a href="/gonderi/${o.post_id}">P${o.post_id}</a> · <code>${esc(o.dosya)}</code></strong><span class="badge">${esc(o.oran || '')}</span></div>
<code class="prompt-t" id="pp-${i}">${esc(o.istem)}</code>${o.negatif ? `<p class="muted" style="margin:0">Negatif: ${esc(o.negatif)}</p>` : ''}${o.referans ? `<p class="muted" style="margin:0;overflow-wrap:anywhere">🖼️ Referans ürün fotoğrafı: <a href="${esc(o.referans)}" target="_blank" rel="noopener noreferrer">${esc(o.referans)}</a></p>` : ''}${o.not ? `<p class="muted" style="margin:0">Not: ${esc(o.not)}</p>` : ''}<div><button class="ghost" data-copy="#pp-${i}">İstemi kopyala</button></div></div>`).join('')}`;
  if (kind === 'icgoru') { const a = b.analiz || {}; const grp = (title, rows) => (rows || []).length ? sec(title, tbl(['', 'Paylaşım', 'Ort. etkileşim', 'Ort. oran %'], rows.slice(0, 8).map(r => [t(r.ad), t(r.n), t(r.ort_etkilesim), t(r.ort_oran ?? '—')]))) : '';
    return `<p class="lead">${t(b.ozet)}</p>${a.ornek ? `<div class="kpi"><div><b>${a.ornek}</b><span>ölçülen paylaşım</span></div><div><b>${Number(a.toplam_etkilesim || 0).toLocaleString('tr-TR')}</b><span>ağırlıklı etkileşim</span></div><div><b>${Number(a.toplam_erisim || 0).toLocaleString('tr-TR')}</b><span>erişim / görüntülenme</span></div></div>` : ''}
${sec('Bulgular', tbl(['Bulgu', 'Kanıt'], (b.bulgular || []).map(x => [`🔎 ${t(x.bulgu)}`, t(x.kanit)])), '💡')}${sec('Öneriler', `<div class="stack">${(b.oneriler || []).map(x => `<p class="rec">👉 ${t(x)}</p>`).join('')}</div>`, '🧭')}${b.strateji_guncellemesi ? `<div class="note"><strong>Stratejiye geri bildirim:</strong> ${t(b.strateji_guncellemesi)}</div>` : ''}
${(a.platform || []).length || (a.gun || []).length ? `<div class="grid2">${(a.platform || []).length ? sec('Platforma göre etkileşim', donut(a.platform.map(r => ({ label: PLATFORMS[r.ad]?.name || r.ad, value: r.ort_etkilesim * r.n, color: platColor(r.ad) }))), '🍩') : ''}${(a.gun || []).length ? sec('Güne göre ort. etkileşim', bars(a.gun.slice(0, 7).map(r => ({ label: String(r.ad).slice(0, 3), value: r.ort_etkilesim })), { hi: 0 }), '📅') : ''}</div>` : ''}
${sec('Ekibe dersler', `<div class="stack">${(b.dersler || []).map(d => `<div class="lesson-c">${agentAv(d.ajan, 28)}<span><b>${esc(AGENTS[d.ajan]?.name || d.ajan)}</b> ${esc(d.ders)}</span></div>`).join('') || '—'}</div>`, '🎓')}<div class="grid2">${grp('İçerik sütunu', a.sutun)}${grp('Platform', a.platform)}${grp('Gün', a.gun)}${grp('Saat', a.saat)}${grp('Biçim', a.format)}${grp('Metin uzunluğu', a.uzunluk)}</div>`; }
  return `<pre>${esc(JSON.stringify(b, null, 2))}</pre>`;
}
const onHex = (h) => { const n = parseInt(String(h).slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) > 150 ? '#141A22' : '#FFFFFF'; };
const ritmLabel = (k, all = []) => { const base = (v) => String(v || '').split(/[\s(]/)[0].toLowerCase(); const n = PLATFORMS[base(k)]?.name; if (!n) return String(k || ''); const m = String(k).match(/\(([^\s/,)]+)/); return m && all.filter(v => base(v) === base(k)).length > 1 ? `${n} ${m[1]}` : n; };
const shortTitle = (v, n = 90) => { const x = String(v || ''); return x.length > n ? x.slice(0, n - 1).trimEnd() + '…' : x; };
const docCard = (d, kind) => d ? `<a class="doc-link" href="/belge/${d.id}"><strong>${esc(shortTitle(d.title || DOC_KIND[kind]))}</strong><span>${badge(DOC_ST[d.status], DOC_TONE[d.status])} · v${d.version} · ${fmtDateTime(d.created_at)}</span></a>` : '<p class="muted">Henüz yok.</p>';

// ---------- DNA görüşmesi (yönetici ve müşteri bağlantısı ortak) ----------
async function nextQuestion(wsId, brand, answers) {
  if (!agencyReady()) return normalizeQuestion(null, answers);
  try { const { json } = await callAgent(wsId, 'analist', 'dna_soru', dnaQuestionPrompt(brand, answers), { brandId: brand.id, maxTokens: 1500, mockCtx: { n: answers.length } }); return normalizeQuestion(json, answers); }
  catch (e) { console.error('DNA sorusu', e.message); return normalizeQuestion(null, answers); }
}
function answerFrom(body, qn) {
  if (body.atla === '1') return '(atlandı)';
  const sel = [].concat(body.secim || []).map(s => clip(String(s), 60)).filter(s => (qn.secenekler || []).includes(s));
  const txt = clip(nn(body.cevap), 2000) || '';
  if (qn.tur === 'olcek') return /^[1-5]$/.test(String(body.olcek || '')) ? `${body.olcek}/5${txt ? ' — ' + txt : ''}` : txt;
  return [sel.join(', '), txt].filter(Boolean).join(' — ');
}
async function answerDna(dna, brand, body, wsId) {
  const qn = dna.pending; if (!qn || qn.bitti) return dna;
  const cevap = answerFrom(body, qn); if (!cevap) throw new HttpError(400, 'Bir cevap yazın ya da seçin (istemezseniz "Atla").');
  const answers = [...(dna.answers || []), { soru: qn.soru, konu: qn.konu, tur: qn.tur, secenekler: qn.secenekler, cevap, at: new Date().toISOString() }];
  const next = await nextQuestion(wsId, brand, answers);
  return one(`UPDATE brand_dna SET answers=$1, pending=$2, updated_at=now() WHERE id=$3 RETURNING *`, [JSON.stringify(answers), JSON.stringify(next), dna.id]);
}
function dnaForm(dna, action, csrfField, { pub = false } = {}) {
  const answers = dna.answers || []; const qn = dna.pending; const cov = dnaCoverage(answers);
  const pct = Math.min(100, Math.round(answers.length / Math.max(DNA_MIN, Math.min(DNA_MAX, answers.length + cov.left.length)) * 100));
  const prog = `<div class="prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><p class="muted" style="margin:0;font-size:13px">${answers.length} cevap · ${cov.left.length ? `${cov.left.length} konu kaldı` : 'tüm konular kapsandı 🎉'}</p>
<div class="topics" aria-label="Görüşme konuları">${Object.keys(DNA_TOPICS).map(k => `<span class="topic${cov.done.includes(k) ? ' done' : ''}${qn?.konu === k && !qn?.bitti ? ' cur' : ''}" title="${esc(DNA_TOPICS[k])}">${DNA_EMOJI[k]}<small>${DNA_SHORT[k]}</small></span>`).join('')}</div>`;
  if (!qn || qn.bitti) return `${prog}<div class="flash">Görüşme tamamlandı. ${pub ? 'Teşekkürler! Ajansınız cevaplarınızdan marka DNA raporunu hazırlıyor.' : 'Marka Analisti profili çıkarıyor.'}</div>`;
  const opts = (qn.secenekler || []).map(s => `<label class="opt"><input type="${qn.tur === 'coklu' ? 'checkbox' : 'radio'}" name="secim" value="${esc(s)}"><span>${esc(s)}</span></label>`).join('');
  return `${prog}<form method="post" action="${action}" class="dna-q" data-busy="Sıradaki soru hazırlanıyor…">${csrfField}
<p class="dna-topic">${DNA_EMOJI[qn.konu] || '💬'} ${esc(DNA_TOPICS[qn.konu] || '')} · ${esc(QTYPES[qn.tur] || '')}</p><h2>${esc(qn.soru)}</h2>${qn.aciklama ? `<p class="muted" style="margin:0">${esc(qn.aciklama)}</p>` : ''}
${opts ? `<div class="opts">${opts}</div>` : ''}${qn.tur === 'olcek' ? `<div class="opts scale">${[1, 2, 3, 4, 5].map(n => `<label class="opt"><input type="radio" name="olcek" value="${n}"><span>${n}</span></label>`).join('')}</div>` : ''}
<label>${opts || qn.tur === 'olcek' ? 'Eklemek istediğiniz (isteğe bağlı)' : 'Cevabınız'}<textarea name="cevap" rows="${opts ? 2 : 4}" maxlength="2000" ${opts || qn.tur === 'olcek' ? '' : 'required'} placeholder="Kısa ve içten yazmanız yeterli"></textarea></label>
<div class="sticky-act"><button class="gold">Cevapla ve devam et</button><button class="ghost" name="atla" value="1" formnovalidate>Atla</button></div></form>`;
}
const transcript = (answers) => (answers || []).length ? `<details class="card"><summary><strong>Verilen cevaplar (${answers.length})</strong></summary><ol class="qa">${answers.map(a => `<li><span class="muted">${DNA_EMOJI[a.konu] || ''} ${esc(DNA_TOPICS[a.konu] || '')}</span><strong>${esc(a.soru)}</strong><p>${esc(a.cevap)}</p></li>`).join('')}</ol></details>` : '';
// Müşteri bağlantısında logo ve marka fotoğrafları kutusu
async function pubVisuals(dna, tok, ok) {
  const b = await one(`SELECT logo_id, (SELECT count(*) FROM media WHERE brand_id=$1 AND kind='upload')::int n FROM brands WHERE id=$1`, [dna.brand_id]);
  return `<section class="card" id="gorseller"><h2>🔰 Logo ve marka fotoğrafları</h2><p class="muted" style="margin:0">Paylaşımlarınızı hazırlamak için logonuz ve en az ${MIN_VISUALS} fotoğraf gerekli: ürünleriniz, mekânınız, ekibiniz. Telefonla çekilmiş olması yeterli.</p>
${ok ? '<div class="flash">Teşekkürler, dosyalarınız ajansınıza ulaştı.</div>' : ''}<p style="margin:0">${b.logo_id ? '✅ Logo alındı' : '⛔ Logo bekleniyor'} · ${b.n >= MIN_VISUALS ? '✅' : '⛔'} ${b.n} / ${MIN_VISUALS} fotoğraf</p>
<form method="post" action="/d/${esc(tok)}/gorsel" enctype="multipart/form-data" class="stack" data-busy="Yükleniyor…"><label>Logo${b.logo_id ? ' (değiştirmek için)' : ''}<input type="file" name="logo" accept="image/png,image/jpeg,image/webp"></label>
<label>Fotoğraflar (birden çok seçebilirsiniz)<input type="file" name="files" accept="image/*" multiple></label><div><button class="gold">Gönder</button></div></form></section>`;
}
const linkShown = new Map(); // DNA bağlantısı bir kez gösterilir
const hits = new Map(); const rate = (k, max = 40) => { const n = Date.now(); const h = (hits.get(k) || []).filter(x => x > n - 60_000); h.push(n); hits.set(k, h); if (hits.size > 5000) hits.clear(); return h.length <= max; };

export function register() {
  // ---------- Ajans merkezi ----------
  route('GET', '/ajans', async (ctx, res) => {
    needAgency(ctx); const b = brandOrGo(ctx, res); if (!b) return; const f = csrf(ctx);
    const s = await brandState(b.id); const { st, next } = pipeline(s);
    const pilot = await one('SELECT * FROM autopilot WHERE brand_id=$1', [b.id]);
    const runs = await all(`SELECT r.*, br.name brand FROM agent_runs r LEFT JOIN brands br ON br.id=r.brand_id WHERE r.workspace_id=$1 ORDER BY r.id DESC LIMIT 12`, [ctx.ws.id]);
    const agentRuns = await all(`SELECT agent, status, score, human_score, outcome FROM agent_runs WHERE workspace_id=$1 AND created_at > now() - interval '60 days'`, [ctx.ws.id]);
    const eng = await one(`SELECT COALESCE(sum(COALESCE((t.metrics->>'likes')::int,0)+COALESCE((t.metrics->>'comments')::int,0)+COALESCE((t.metrics->>'shares')::int,0)+COALESCE((t.metrics->>'saved')::int,0)),0)::int e,
      COALESCE(sum(COALESCE((t.metrics->>'reach')::int,(t.metrics->>'views')::int,0)),0)::int r FROM post_targets t JOIN posts p ON p.id=t.post_id WHERE p.brand_id=$1 AND t.published_at > now() - interval '30 days'`, [b.id]);
    const act = await all(`SELECT to_char(created_at AT TIME ZONE 'Europe/Istanbul','YYYY-MM-DD') d, count(*)::int n FROM agent_runs WHERE workspace_id=$1 AND created_at > now() - interval '14 days' GROUP BY 1`, [ctx.ws.id]);
    const days14 = Array.from({ length: 14 }, (_, i) => { const d = new Date(Date.now() + 3 * 3600e3 - (13 - i) * 86400e3); const k = d.toISOString().slice(0, 10); return { label: i % 2 ? '' : String(d.getUTCDate()), value: act.find(x => x.d === k)?.n || 0 }; });
    const mix = await all(`SELECT COALESCE(NULLIF(pillar,''),'Diğer') p, count(*)::int n FROM posts WHERE brand_id=$1 AND status<>'iptal' AND date_trunc('month', scheduled_at AT TIME ZONE 'Europe/Istanbul') = date_trunc('month', now() AT TIME ZONE 'Europe/Istanbul') GROUP BY 1 ORDER BY 2 DESC LIMIT 7`, [b.id]);
    const upcoming = await all(`SELECT id, title, caption, pillar, status, scheduled_at, media_ids, platforms FROM posts WHERE brand_id=$1 AND status NOT IN ('iptal','paylasildi') AND scheduled_at >= now() - interval '1 day' ORDER BY scheduled_at LIMIT 10`, [b.id]);
    const teamHealth = Math.round(Object.keys(AGENTS).reduce((x, k) => x + scorecard(agentRuns.filter(r => r.agent === k)).health, 0) / Object.keys(AGENTS).length);
    const stageDone = Math.round(STAGES.filter(([k]) => st[k] === 'tamam').length / STAGES.length * 100);
    const all_brands = ctx.brands.length > 1 ? await Promise.all(ctx.brands.map(async x => ({ x, p: pipeline(await brandState(x.id)) }))) : [];
    const nextBtn = next.who === 'insan' ? ({ dna: '<a class="btn gold" href="/dna">DNA görüşmesine git</a>', rapor: `<a class="btn gold" href="${s.rapor ? `/belge/${s.rapor.id}` : '/strateji'}">Raporu incele</a>`, strateji: `<a class="btn gold" href="${s.strateji ? `/belge/${s.strateji.id}` : '/strateji'}">Stratejiyi incele</a>`, moodboard: `<a class="btn gold" href="${s.moodboard ? `/belge/${s.moodboard.id}` : '/moodboard'}">Tema seç</a>`, uretim: '<a class="btn gold" href="/istem">Görsel stüdyosu</a>', yayin: s.drafts > 0 ? '<a class="btn gold" href="/studyo">Taslakları aç</a>' : '<a class="btn gold" href="/onaylar">Onay bekleyenler</a>' }[next.stage] || '')
      : agencyReady() ? runButton(ctx, next.who === 'icerik' ? 'plan' : next.who === 'performans' ? 'icgoru' : next.stage, `${AGENTS[next.who].name}: şimdi başlat`) : '';
    send(res, 200, layout(ctx, 'Ajans merkezi', `${noAi()}
<section class="hero"><div class="hero-top"><div><p class="eyebrow">🏢 Ajans merkezi</p><h1>${esc(b.name)}</h1><p class="sub">${esc(b.sector || 'Sektör belirtilmedi')} · Otomatik pilot ${pilot?.active ? '<b class="on">açık</b>' : 'kapalı'}${pilot?.last_tick ? ` · son tur ${fmtDateTime(pilot.last_tick)}` : ''}</p></div>
<div class="hero-side"><div class="hero-rings"><div>${ring(stageDone, { size: 74, stroke: 8, label: 'Süreç', color: '#E2BE7A', track: 'rgba(255,255,255,.12)', text: stageDone + '%' })}<small>Süreç</small></div><div>${ring(teamHealth, { size: 74, stroke: 8, label: 'Ekip sağlığı', color: '#9BD3A6', track: 'rgba(255,255,255,.12)' })}<small>Ekip sağlığı</small></div></div>
<div class="stack"><form method="post" action="/ajans/otopilot" class="pilot">${f}<input type="hidden" name="active" value="${pilot?.active ? '0' : '1'}"><button class="${pilot?.active ? 'ghost-d' : 'gold'}">${pilot?.active ? '⏸ Otomatik pilotu durdur' : '▶ Otomatik pilotu aç'}</button></form><a class="setup-l" href="/ajans/kurulum">🛠️ Kurulum durumu</a></div></div></div>
<div class="hero-kpi"><div><i aria-hidden="true">📝</i><b>${s.monthPosts}</b><span>bu ay gönderi</span></div><div><i aria-hidden="true">⏳</i><b>${s.approvedWaiting}</b><span>onay bekliyor</span></div><div><i aria-hidden="true">🖼️</i><b>${s.needMedia}</b><span>görsel bekliyor</span></div><div><i aria-hidden="true">📣</i><b>${s.published30}</b><span>30 günde paylaşım</span></div><div><i aria-hidden="true">💬</i><b>${eng.r ? (eng.e / eng.r * 100).toFixed(1) + '%' : eng.e.toLocaleString('tr-TR')}</b><span>${eng.r ? 'etkileşim oranı' : 'etkileşim'}</span></div></div></section>
<section class="card"><h2>🛤️ Süreç hattı</h2><ol class="pipe">${STAGES.map(([k, n, d], i) => `<li class="${ST_DOT[st[k]]}${next.stage === k ? ' cur' : ''}"><span class="pn" aria-hidden="true">${STAGE_EMOJI[k] || i + 1}</span><span class="pst" aria-hidden="true">${st[k] === 'tamam' ? '✓' : ''}</span><div><strong>${n}</strong><small>${ST_TXT[st[k]]}</small><small class="muted">${d}</small></div></li>`).join('')}</ol>
<div class="next">${next.who === 'insan' ? '<span class="ag-av" style="width:40px;height:40px;background:#B08433;font-size:20px" title="Siz">🙋</span>' : agentAv(next.who)}<div style="flex:1;min-width:200px"><strong>Sıradaki adım · ${next.who === 'insan' ? 'sizde' : esc(AGENTS[next.who].name)}</strong><p style="margin:2px 0 0">${esc(next.text)}</p></div>${nextBtn}</div></section>
<div class="grid3 viz-row"><section class="card"><h2>⚡ Ajan aktivitesi</h2><p class="muted" style="margin:0;font-size:12px">Son 14 gün · ${days14.reduce((x, d) => x + d.value, 0)} iş</p>${days14.some(d => d.value) ? bars(days14, { h: 130, hi: 13, unit: ' iş' }) : '<div class="empty-v"><span>😴</span><p>Ajanlar henüz çalışmadı. İlk iş DNA görüşmesiyle başlar.</p></div>'}</section>
<section class="card"><h2>🍩 Bu ayın içerik karışımı</h2>${mix.length ? donut(mix.map(m => ({ label: `${emojiFor(m.p)} ${m.p}`, value: m.n })), { size: 130, stroke: 22, center: mix.reduce((x, m) => x + m.n, 0), sub: 'gönderi' }) : '<div class="empty-v"><span>🗓️</span><p>Bu ay için plan yok. İçerik Stratejisti planı hazırlayınca burada görünür.</p></div>'}</section>
<section class="card"><h2>🩺 Ekip sağlığı</h2><div class="agents mini-ag">${Object.entries(AGENTS).map(([k, a]) => { const sc = scorecard(agentRuns.filter(r => r.agent === k)); return `<a class="agent" href="/ajanlar?a=${k}" title="${esc(a.name)} · sağlık ${sc.health}">${ring(sc.health, { size: 40, stroke: 5, label: a.name, color: a.color === '#0B0D12' ? '#141A22' : a.color, text: a.emoji })}<div><strong>${esc(a.name)}</strong><small>${sc.runs} iş${sc.human != null ? ` · ⭐ ${sc.human}/5` : sc.self != null ? ` · öz ${sc.self}/10` : ''}</small></div></a>`; }).join('')}</div><a href="/ajanlar">Ajan performansı ve gelişim →</a></section></div>
${upcoming.length ? `<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><h2>🗓️ Yaklaşan gönderiler</h2><a href="/takvim">Takvim →</a></div><div class="strip">${upcoming.map((p2, i) => `<a class="pcard" href="/gonderi/${p2.id}">${(p2.media_ids || []).length ? `<img src="/medya/${int(p2.media_ids[0])}?k=1" alt="" loading="lazy">` : `<span class="pc-ph" style="--c:${VIZ[i % VIZ.length]}">${emojiFor(p2.pillar || p2.title, '✨')}</span>`}
<span class="pc-b"><small>${fmtDateTime(p2.scheduled_at)}</small><strong>${esc(String(p2.title || p2.caption || 'Başlıksız').slice(0, 60))}</strong><span class="pc-m">${(POST_ST[p2.status] || ['📝', p2.status])[0]} ${esc((POST_ST[p2.status] || ['', p2.status])[1])} · ${(p2.platforms || []).map(platEmo).join(' ')}</span></span></a>`).join('')}</div></section>` : ''}
<section class="card"><h2>📰 Son ajan işleri</h2><div class="feed feed2">${runs.map(r => `<a href="/ajans/is/${r.id}" class="feed-i">${agentAv(r.agent, 28)}<div><strong>${esc(TASKS[r.task]?.name || r.task)}</strong> ${badge(...RUN_ST[r.status])}${r.trigger === 'otopilot' ? ' <span class="badge gold">oto</span>' : ''}<small>${esc(r.brand || 'Ajans')} · ${fmtDateTime(r.created_at)}${r.score ? ` · öz ${r.score}/10` : ''}</small></div></a>`).join('') || '<p class="muted">Henüz iş yok. Sıradaki adımdan başlayın.</p>'}</div></section>
<section class="card" id="isler"><h2>🧑‍💼 Ajanlara iş ver</h2><div class="grid3 tasks">${[['rapor', 'Rapor ve yol haritası', 'stratejist'], ['strateji', 'Dijital strateji', 'stratejist'], ['moodboard', 'Moodboard ve temalar', 'sanat'], ['plan', 'Aylık içerik planı', 'icerik'], ['icgoru', 'Etkileşim içgörüsü', 'performans']].map(([k, n, a]) => `<div class="mini">${agentAv(a, 28)} <strong>${n}</strong><p class="muted">${esc(AGENTS[a].name)}</p>${agencyReady() ? runButton(ctx, k, 'Başlat', { cls: 'ghost', note: true, extra: k === 'plan' ? `<label>Hangi ay<select name="month"><option value="bu">Bu ay</option><option value="gelecek"${ctx.url.searchParams.get('ay') === 'gelecek' || (s.monthPosts > 0 && !s.nextMonthPosts) ? ' selected' : ''}>Gelecek ay</option></select></label>` : '' }) : ''}</div>`).join('')}</div></section>
${`<section class="card"><h2>🤖 Otomatik pilot ayarları</h2><p class="muted">Açıkken ajanlar ${esc(process.env.SOCIAL_AUTOPILOT_MIN || '30')} dakikada bir sırayı kontrol eder: onaylı rapordan strateji, stratejiden tema ve aylık plan, ölçülen paylaşımlardan haftalık içgörü üretir ve haftada bir kendilerini geliştirir. İnsan onayı gereken yerde durur.</p>
<form method="post" action="/ajans/otopilot" class="row">${f}<input type="hidden" name="active" value="${pilot?.active ? '1' : '0'}"><input type="hidden" name="ayar" value="1"><label>Gelecek ayın planı ayın kaçında hazırlansın<input type="number" name="planDay" min="1" max="28" value="${int(pilot?.settings?.planDay) || 20}"></label><label class="chk"><input type="checkbox" name="plan" value="1"${pilot?.settings?.plan === false ? '' : ' checked'}> Aylık planı otomatik hazırla</label><button class="ghost">Kaydet</button>
<button class="ghost" name="simdi" value="1">Şimdi bir tur çalıştır</button></form>${pilot?.last_note ? `<p class="muted" style="margin:0">Son tur: ${esc(pilot.last_note)}</p>` : ''}</section>`}
${all_brands.length ? `<section class="card"><h2>🏷️ Tüm markalar</h2>${tbl(['Marka', 'Aşama', 'Sıradaki'], all_brands.map(({ x, p }) => [`<form method="post" action="/marka-sec" style="display:inline">${f}<input type="hidden" name="brand_id" value="${x.id}"><button class="linkbtn">${esc(x.name)}</button></form>`, esc(STAGES.find(s2 => s2[0] === p.next.stage)?.[1] || ''), `${p.next.who === 'insan' ? '<span class="badge warn">Sizde</span>' : esc(AGENTS[p.next.who].name)} · ${esc(p.next.text)}`]))}</section>` : ''}`, '/ajans'));
  });
  // ---------- Kurulum durumu: hangi entegrasyon etkin, eksik olan için ne gerekli ----------
  route('GET', '/ajans/kurulum', async (ctx, res) => {
    needAgency(ctx); const base = String(process.env.SOCIAL_URL || 'https://social.arveladigital.com').replace(/\/$/, ''); const on = (k) => !!process.env[k];
    const CH = { meta: ['📸', 'https://developers.facebook.com/apps', ['META_APP_ID', 'META_APP_SECRET', 'META_CONFIG_ID'], 'Instagram işletme + Facebook sayfası. İşletme uygulamasında Facebook Login for Business → Configurations altında izinli bir yapılandırma açın; kimliği META_CONFIG_ID olur. Uygulama İncelemesi ile izinler canlıya alınır.'],
      linkedin: ['💼', 'https://www.linkedin.com/developers/apps', ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'], 'Kişisel profil; şirket sayfası için Community Management onayı ve LINKEDIN_ORG=1.'],
      tiktok: ['🎵', 'https://developers.tiktok.com/apps', ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'], `Content Posting API (Direct Post) ve Login Kit ekleyin; ${new URL(base).host} alan adını "URL properties" bölümünde doğrulayın. Denetimden önce gönderiler yalnız size görünür.`],
      pinterest: ['📌', 'https://developers.pinterest.com/apps/', ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET'], 'Standart erişim onayı gerekir; her herkese açık pano ayrı kanal olarak bağlanır.'] };
    const row = (emo, name, ok, what, secrets = [], extra = '') => `<div class="setup${ok ? ' ok' : ''}"><span class="su-e" aria-hidden="true">${emo}</span><div class="su-b"><strong>${esc(name)}</strong> ${ok ? badge('✅ Etkin', 'ok') : badge('⚠️ Kurulum gerekli', 'warn')}<p class="muted">${what}</p>
${!ok && secrets.length ? `<p class="su-k">GitHub sırları: ${secrets.map(k => `<code>${esc(k)}</code>${on(k) ? ' ✓' : ''}`).join(' ')}</p>` : ''}${extra}</div></div>`;
    const cb = (path) => `<p class="su-k">Dönüş adresi: <code>${esc(base + path)}</code></p>`;
    const core = [row('🧠', 'Yapay zekâ ajanları', agencyReady(), 'DNA görüşmesi, rapor, strateji, moodboard, plan ve içgörüleri yazan ajanlar.', ['ANTHROPIC_API_KEY']),
      row('🖼️', 'Görsel üretimi', imageReady(), 'Dahili yapay zekâ ile gönderi ve moodboard görselleri.', ['OPENAI_API_KEY']),
      row('🔐', 'Anahtar kasası', vaultReady(), 'Kanal bağlantı anahtarlarını şifreli saklar; tüm kanal ve eklentiler için gerekli.', ['SOCIAL_TOKEN_KEY']),
      row('✉️', 'E-posta bildirimleri', on('SOCIAL_BRIDGE_URL') && on('SOCIAL_BRIDGE_KEY'), 'Onay, hata ve hatırlatma e-postaları Arvela OS üzerinden gider.', ['SOCIAL_BRIDGE_URL', 'SOCIAL_BRIDGE_KEY']),
      row('🤖', 'Otomatik pilot', process.env.SOCIAL_AUTOPILOT !== '0', `Ajanlar ${esc(process.env.SOCIAL_AUTOPILOT_MIN || '30')} dakikada bir sırayı ilerletir.`),
      row('📣', 'Otomatik paylaşım', process.env.SOCIAL_PUBLISHER !== '0', 'Onaylı gönderiler zamanı gelince bağlı kanallara gider; metrikler 6 saatte bir okunur.')];
    const chans = Object.entries(CH).map(([k, [emo, url, keys, what]]) => row(emo, PROVIDERS[k].name, PROVIDERS[k].ready() && vaultReady(), `${esc(what)} <a href="${url}" target="_blank" rel="noopener">Geliştirici paneli ↗</a>`, keys, cb(`/kanallar/${k}/donus`)));
    const plugins = Object.entries(CONNECT).map(([k, c]) => row(k === 'canva' ? '🎨' : '☁️', c.name, connectReady(k), `${k === 'canva' ? 'Gönderiyi Canva’da aç, düzenle, görseli geri al.' : 'Klasörden görsel al, aylık içerikleri Drive’a gönder.'} <a href="${c.console}" target="_blank" rel="noopener">Geliştirici paneli ↗</a>`, [c.id, c.secret], cb(`/baglantilar/${k}/donus`)));
    const all3 = [agencyReady(), imageReady(), vaultReady(), ...Object.keys(CH).map(k => PROVIDERS[k].ready()), ...Object.keys(CONNECT).map(connectReady)]; const pct = Math.round(all3.filter(Boolean).length / all3.length * 100);
    send(res, 200, layout(ctx, 'Kurulum durumu', `<p><a href="/ajans">← Ajans merkezi</a></p><section class="hero"><div class="hero-top"><div><p class="eyebrow">🛠️ Hazırlık</p><h1>Sistem %${pct} hazır</h1><p class="sub">Sırlar GitHub’da <a href="https://github.com/ctimur/arvela-os/settings/secrets/actions" target="_blank" rel="noopener">Settings → Secrets → Actions</a> altına eklenir; bir sonraki yayında devreye girer. Değerler burada gösterilmez.</p></div>
<div class="hero-rings"><div>${ring(pct, { size: 84, stroke: 9, label: 'Hazırlık', color: '#E2BE7A', track: 'rgba(255,255,255,.12)', text: pct + '%' })}</div></div></div></section>
<section class="card"><h2>⚙️ Çekirdek</h2><div class="setups">${core.join('')}</div></section>
<section class="card"><h2>📱 Sosyal kanallar</h2><div class="setups">${chans.join('')}</div></section>
<section class="card"><h2>🧩 Eklentiler</h2><div class="setups">${plugins.join('')}</div></section>`, '/ajans'));
  });

  route('POST', '/ajans/calistir', async (ctx, res) => {
    needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.'); if (!agencyReady()) throw new HttpError(503, 'Yapay zekâ henüz etkin değil.');
    const task = String(ctx.body.task || ''); if (!['rapor', 'strateji', 'moodboard', 'plan', 'icgoru', 'dna_profil'].includes(task)) throw new HttpError(400, 'Geçersiz iş.');
    if (task !== 'dna_profil' && !(await requireSetup(ctx, res))) return; // logo ve marka görselleri olmadan rapor, tema ve plan hazırlanmaz
    const id = await startRun({ wsId: ctx.ws.id, brandId: ctx.brand.id, task, input: { note: clip(nn(ctx.body.note), 800), month: ctx.body.month }, userId: ctx.user.id });
    await audit(ctx, 'agency.run', { id, task }); redirect(res, `/ajans/is/${id}`);
  });
  route('POST', '/ajans/otopilot', async (ctx, res) => {
    needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.');
    const cur = await one('SELECT settings FROM autopilot WHERE brand_id=$1', [ctx.brand.id]);
    const settings = ctx.body.ayar === '1' ? { ...(cur?.settings || {}), planDay: Math.min(28, Math.max(1, int(ctx.body.planDay) || 20)), plan: ctx.body.plan === '1' } : (cur?.settings || {});
    await q(`INSERT INTO autopilot (brand_id, workspace_id, active, settings) VALUES ($1,$2,$3,$4) ON CONFLICT (brand_id) DO UPDATE SET active=$3, settings=$4`, [ctx.brand.id, ctx.ws.id, ctx.body.active === '1', JSON.stringify(settings)]);
    await audit(ctx, 'agency.autopilot', { brand: ctx.brand.id, active: ctx.body.active === '1' });
    if (ctx.body.simdi === '1' || (ctx.body.active === '1' && ctx.body.ayar !== '1')) await autopilotTick({ only: ctx.brand.id });
    redirect(res, '/ajans');
  });
  route('GET', '/ajans/is/:id', async (ctx, res, p) => {
    needAgency(ctx); const r = await one('SELECT r.*, b.name brand FROM agent_runs r LEFT JOIN brands b ON b.id=r.brand_id WHERE r.id=$1 AND r.workspace_id=$2', [int(p.id), ctx.ws.id]); if (!r) throw new HttpError(404, 'İş bulunamadı.');
    if (r.status === 'bitti' && r.doc_id && ctx.url.searchParams.get('detay') !== '1') return redirect(res, `/belge/${r.doc_id}`);
    const posts = r.task === 'plan' && r.output?.posts?.length ? await all('SELECT id, title, caption, scheduled_at FROM posts WHERE id = ANY($1::int[]) ORDER BY scheduled_at', [r.output.posts]) : [];
    const f = csrf(ctx); const sr = r.self_review || {};
    send(res, 200, layout(ctx, TASKS[r.task]?.name || 'İş', `${pageHead(`${TASKS[r.task]?.name || r.task} · #${r.id}`, `${esc(AGENTS[r.agent]?.name || r.agent)} · ${esc(r.brand || 'Ajans')} · ${fmtDateTime(r.created_at)}${r.trigger === 'otopilot' ? ' · otomatik pilot' : ''}`, badge(...RUN_ST[r.status]))}
${r.status === 'calisiyor' ? `<section class="card working" data-reload="5">${agentAv(r.agent, 48)}<div><h2>${esc(AGENTS[r.agent]?.name)} çalışıyor…</h2><p class="muted">Bu 1–4 dakika sürebilir; sayfa kendiliğinden yenilenir. Ayrılabilirsiniz, iş arka planda sürer.</p></div></section>` : ''}
${r.status === 'hata' ? `<div class="err">${esc(r.error || 'Bir sorun oluştu.')}</div>${['rapor', 'strateji', 'moodboard', 'plan', 'icgoru', 'dna_profil'].includes(r.task) ? runButton(ctx, r.task, 'Tekrar dene') : ''}` : ''}
${posts.length ? `<section class="card"><h2>Plan hazır: ${posts.length} taslak gönderi</h2>${tbl(['Tarih', 'Gönderi'], posts.map(x => [fmtDateTime(x.scheduled_at), `<a href="/gonderi/${x.id}">${esc(x.title || String(x.caption || '').slice(0, 60))}</a>`]))}<div class="row"><a class="btn gold" href="/takvim">Takvimde gör</a><a class="btn ghost" href="/istem">Görseller için istem hazırla</a></div></section>` : ''}
${r.task === 'gelistir' && r.status === 'bitti' ? `<div class="flash">Yeni çalışma notu sürüm ${esc(r.output?.version)} etkin. <a href="/ajanlar?a=${esc(r.input?.agent)}">Ajanı gör</a></div>` : ''}
${r.status === 'bitti' && (sr.guclu || sr.eksik) ? `<section class="card"><h2>Öz değerlendirme ${r.score ? `· ${r.score}/10` : ''}</h2><p><strong>Güçlü:</strong> ${esc(sr.guclu)}</p><p><strong>Eksik:</strong> ${esc(sr.eksik)}</p>${sr.ders ? `<p class="muted">Ders: ${esc(sr.ders)}</p>` : ''}</section>` : ''}
${r.status === 'bitti' ? rateForm(f, r) : ''}`, '/ajans'));
  });
  route('POST', '/ajans/is/:id/puan', async (ctx, res, p) => {
    needAgency(ctx); const r = await one('SELECT * FROM agent_runs WHERE id=$1 AND workspace_id=$2', [int(p.id), ctx.ws.id]); if (!r) throw new HttpError(404, 'İş bulunamadı.');
    const s = int(ctx.body.puan); const fb = clip(nn(ctx.body.geri), 600);
    await q('UPDATE agent_runs SET human_score=$1, feedback=COALESCE($2, feedback) WHERE id=$3', [s >= 1 && s <= 5 ? s : null, fb, r.id]);
    if (fb && ctx.body.ders === '1') await addLesson(ctx.ws.id, r.agent, fb, { brandId: ctx.body.genel === '1' ? null : r.brand_id, source: 'insan', runId: r.id });
    redirect(res, String(ctx.body.back || '').startsWith('/belge/') ? ctx.body.back : `/ajans/is/${r.id}?detay=1`);
  });

  // ---------- Marka DNA ----------
  route('GET', '/dna', async (ctx, res) => {
    needAgency(ctx); const b = brandOrGo(ctx, res); if (!b) return; const f = csrf(ctx);
    const dna = await dnaOf(b.id); const run = await one(`SELECT * FROM agent_runs WHERE brand_id=$1 AND task='dna_profil' ORDER BY id DESC LIMIT 1`, [b.id]);
    const k = ctx.url.searchParams.get('baglanti'); const shown = k && linkShown.get(k); if (shown) linkShown.delete(k);
    const head = pageHead('Marka DNA', `${esc(b.name)} · yapay zekâ destekli dinamik görüşme: her soru önceki cevaplara göre şekillenir`, dna ? `<form method="post" action="/dna/sifirla">${f}<button class="ghost" data-confirm="Görüşme ve DNA profili silinip baştan başlansın mı?">Baştan başla</button></form>` : '');
    const linkBox = `<section class="card" id="baglanti"><h2>Müşteriye gönder</h2><p class="muted">Müşteri hesap açmadan, telefonundan aynı görüşmeyi cevaplar. Bağlantının yalnız özeti saklanır; yeni bağlantı eskisini geçersiz kılar.</p>
${shown ? `<div class="flash"><strong>Bağlantı hazır.</strong> Şimdi kopyalayın; bir daha gösterilmez.<input id="dna-link" readonly value="${esc(shown)}" style="margin-top:8px"><button class="ghost" data-copy="#dna-link" style="margin-top:8px">Kopyala</button></div>` : ''}
${dna?.link_hash ? `<p style="margin:0">Etkin bağlantı: <strong>${esc(dna.link_label || 'Müşteri')}</strong>${dna.link_used_at ? ` · son kullanım ${fmtDateTime(dna.link_used_at)}` : ' · henüz açılmadı'}</p>` : ''}
<form method="post" action="/dna/baglanti" class="row">${f}<label>Kimin için<input name="label" maxlength="80" placeholder="Kurucu · Deniz Hanım" required></label><button class="ghost">${dna?.link_hash ? 'Yeni bağlantı oluştur' : 'Bağlantı oluştur'}</button></form>
${dna?.link_hash ? `<form method="post" action="/dna/baglanti">${f}<input type="hidden" name="kaldir" value="1"><button class="danger">Bağlantıyı kaldır</button></form>` : ''}</section>`;
    const gb = await one('SELECT guide, guide_at FROM brands WHERE id=$1', [b.id]); const g = gb?.guide || '';
    const guideBox = `<section class="card guide-box" id="kilavuz"><h2>📘 Hazır marka kılavuzu</h2>
<p class="muted">Markanın daha önce yazılmış DNA, kimlik ve strateji metnini buraya yapıştırın. Ajanlar bu metni bağlayıcı kaynak sayar; tüm rapor, strateji, plan, metin ve görsel istemlerine girer.${g ? ` Kayıtlı: ${g.length.toLocaleString('tr-TR')} karakter${gb?.guide_at ? ` · ${fmtDateTime(gb.guide_at)}` : ''}.` : ''}</p>
<form method="post" action="/dna/kilavuz" data-busy="Kaydediliyor…">${f}<textarea name="guide" maxlength="60000" placeholder="Örn. marka DNA'sı, renk paleti ve hex kodları, logo kuralları, tasarım çizgileri, içerik karışımı, başlık ve metin kuralları, kalite kontrol puanlaması…">${esc(g)}</textarea>
<p class="muted" style="font-size:12px;margin:6px 0 10px">${g.length > GUIDE_MAX ? `⚠️ Metnin ilk ${GUIDE_MAX.toLocaleString('tr-TR')} karakteri ajanlara gider; gerisini kısaltın. ` : ''}Kişisel veri (telefon, e-posta) yazmayın; istemlerde maskelenir.</p>
<div class="row" style="gap:8px;flex-wrap:wrap"><button class="gold" formaction="/dna/kilavuz?yeniden=1" ${agencyReady() ? '' : 'disabled'}>💾 Kaydet ve DNA → Rapor → Strateji'yi yeniden oluştur</button><button class="ghost">Yalnız kaydet</button></div>
<p class="muted" style="font-size:12px;margin:6px 0 0">Yeniden oluşturma 5–8 dakika sürer; DNA profili ve marka kartı kılavuza göre güncellenir, rapor ve strateji onayınıza düşer.</p></form></section>`;
    if (!dna) return send(res, 200, layout(ctx, 'Marka DNA', `${head}${noAi()}<section class="hero"><p class="eyebrow">Yeni müşteri</p><h1>Markanın DNA'sını birlikte çıkaralım</h1><p class="sub">Marka Analisti ${DNA_MIN}–${DNA_MAX} soruluk, cevaplara göre derinleşen bir görüşme yapar; sonunda ses tonu, personalar, farklılaştırıcılar ve içerik sütunlarıyla DNA profilini çıkarır. Rapor, strateji ve tüm içerikler bu profile dayanır.</p>
<form method="post" action="/dna/basla" data-busy="İlk soru hazırlanıyor…">${f}<button class="gold">Görüşmeyi şimdi başlat</button></form></section>${guideBox}${linkBox}`, '/dna'));
    const running = run?.status === 'calisiyor';
    const body = dna.status === 'tamam' && dna.profile ? `<section class="card"><div class="row" style="justify-content:space-between;align-items:center"><h2>DNA profili</h2><span class="row">
<form method="post" action="/dna/uygula">${f}<button class="ghost" data-confirm="Marka kartındaki hedef kitle, ses notları, yasaklar ve içerik sütunları DNA'dan yeniden yazılsın mı?">Marka kartına uygula</button></form><button class="ghost" data-print>Yazdır / PDF</button></span></div>${renderDoc('dna', dna.profile, { answers: dna.answers, ctx })}</section>
${run ? rateForm(f, run, '/dna') : ''}<section class="card"><h2>Görüşmeyi sürdür</h2><p class="muted">Yeni bilgi geldiyse birkaç soru daha cevaplayıp profili yeniden çıkarabilirsiniz.</p><form method="post" action="/dna/devam" data-busy="Soru hazırlanıyor…">${f}<button class="ghost">Ek sorular sor</button></form></section>`
      : `<section class="card dna">${running ? `<div class="working" data-reload="5">${agentAv('analist', 44)}<div><h2>Marka Analisti profili çıkarıyor…</h2><p class="muted">1–3 dakika sürebilir; sayfa kendiliğinden yenilenir.</p></div></div>` : dnaForm(dna, '/dna/cevap', f)}
${run?.status === 'hata' ? `<div class="err">${esc(run.error)}</div>` : ''}
${!running && (dna.answers || []).length >= 3 ? `<form method="post" action="/dna/bitir" style="margin-top:8px" data-busy="Profil çıkarılıyor…">${f}<button class="${dna.pending?.bitti ? 'gold' : 'ghost'}">Görüşmeyi bitir ve DNA profilini çıkar</button>${(dna.answers || []).length < DNA_MIN && !dna.pending?.bitti ? `<p class="muted" style="font-size:12px;margin:4px 0 0">En az ${DNA_MIN} cevap önerilir; şu an ${dna.answers.length}.</p>` : ''}</form>` : ''}
${(dna.answers || []).length && !running && !dna.pending?.bitti ? `<form method="post" action="/dna/geri">${f}<button class="linkbtn">Son cevabı geri al</button></form>` : ''}</section>`;
    send(res, 200, layout(ctx, 'Marka DNA', `${head}${noAi()}${body}${guideBox}${transcript(dna.answers)}${linkBox}`, '/dna'));
  });
  const myDna = async (ctx) => { needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.'); return dnaOf(ctx.brand.id); };
  // Hazır marka kılavuzu: kaydeder; istenirse DNA → rapor → strateji zincirini başlatır
  route('POST', '/dna/kilavuz', async (ctx, res) => {
    await myDna(ctx); const guide = String(ctx.body.guide || '').replace(/\r\n/g, '\n').trim().slice(0, 60000) || null;
    await q('UPDATE brands SET guide=$1, guide_at=$2 WHERE id=$3 AND workspace_id=$4', [guide, guide ? new Date() : null, ctx.brand.id, ctx.ws.id]);
    await audit(ctx, 'dna.kilavuz', { brand: ctx.brand.id, len: guide?.length || 0 });
    if (guide && ctx.url.searchParams.get('yeniden') === '1' && agencyReady()) {
      await q(`INSERT INTO brand_dna (workspace_id, brand_id) VALUES ($1,$2) ON CONFLICT (brand_id) DO NOTHING`, [ctx.ws.id, ctx.brand.id]);
      await startRun({ wsId: ctx.ws.id, brandId: ctx.brand.id, task: 'dna_profil', userId: ctx.user.id, input: { chain: ['rapor', 'strateji'], fromGuide: true } });
    }
    redirect(res, '/dna');
  });
  route('POST', '/dna/basla', async (ctx, res) => {
    let dna = await myDna(ctx); if (dna) return redirect(res, '/dna');
    const first = await nextQuestion(ctx.ws.id, ctx.brand, []);
    await q(`INSERT INTO brand_dna (workspace_id, brand_id, pending) VALUES ($1,$2,$3) ON CONFLICT (brand_id) DO NOTHING`, [ctx.ws.id, ctx.brand.id, JSON.stringify(first)]);
    await audit(ctx, 'dna.start', { brand: ctx.brand.id }); redirect(res, '/dna');
  });
  route('POST', '/dna/cevap', async (ctx, res) => {
    const dna = await myDna(ctx); if (!dna) return redirect(res, '/dna');
    const d = await answerDna(dna, ctx.brand, ctx.body, ctx.ws.id);
    if (!dna.pending?.bitti && d.pending?.bitti && agencyReady()) await startRun({ wsId: ctx.ws.id, brandId: ctx.brand.id, task: 'dna_profil', userId: ctx.user.id }); // yalnız görüşmeyi bitiren cevapta
    redirect(res, '/dna');
  });
  route('POST', '/dna/geri', async (ctx, res) => {
    const dna = await myDna(ctx); if (!dna || !(dna.answers || []).length) return redirect(res, '/dna');
    const answers = dna.answers.slice(0, -1); const last = dna.answers.at(-1);
    await q('UPDATE brand_dna SET answers=$1, pending=$2, updated_at=now() WHERE id=$3', [JSON.stringify(answers), JSON.stringify({ soru: last.soru, konu: last.konu, tur: last.tur, secenekler: last.secenekler || [], aciklama: '', bitti: false }), dna.id]);
    redirect(res, '/dna');
  });
  route('POST', '/dna/bitir', async (ctx, res) => {
    const dna = await myDna(ctx); if (!dna || (dna.answers || []).length < 3) throw new HttpError(400, 'Profil için en az 3 cevap gerekli.');
    if (!agencyReady()) throw new HttpError(503, 'Yapay zekâ henüz etkin değil.');
    await q(`UPDATE brand_dna SET pending='{"bitti":true}' WHERE id=$1`, [dna.id]);
    await startRun({ wsId: ctx.ws.id, brandId: ctx.brand.id, task: 'dna_profil', userId: ctx.user.id }); redirect(res, '/dna');
  });
  route('POST', '/dna/devam', async (ctx, res) => {
    const dna = await myDna(ctx); if (!dna) return redirect(res, '/dna');
    const n = await nextQuestion(ctx.ws.id, ctx.brand, (dna.answers || []).length >= DNA_MAX ? dna.answers.slice(-DNA_MAX + 3) : dna.answers || []);
    await q(`UPDATE brand_dna SET status='devam', pending=$1 WHERE id=$2`, [JSON.stringify(n.bitti ? { soru: 'Son görüşmemizden bu yana markada ne değişti? Yeni ürün, hedef, kampanya ya da öğrendiğiniz bir şey var mı?', konu: 'kimlik', tur: 'metin', secenekler: [], aciklama: '', bitti: false } : n), dna.id]);
    redirect(res, '/dna');
  });
  route('POST', '/dna/sifirla', async (ctx, res) => { await myDna(ctx); await q('DELETE FROM brand_dna WHERE brand_id=$1', [ctx.brand.id]); await audit(ctx, 'dna.reset', { brand: ctx.brand.id }); redirect(res, '/dna'); });
  route('POST', '/dna/uygula', async (ctx, res) => {
    const dna = await myDna(ctx); if (!dna?.profile) throw new HttpError(400, 'Önce DNA profilini çıkarın.');
    await applyDnaToBrand(await one('SELECT * FROM brands WHERE id=$1', [ctx.brand.id]), dna.profile, true); await audit(ctx, 'dna.apply', { brand: ctx.brand.id }); redirect(res, `/markalar/${ctx.brand.id}`);
  });
  route('POST', '/dna/baglanti', async (ctx, res) => {
    let dna = await myDna(ctx);
    if (ctx.body.kaldir === '1') { if (dna) await q('UPDATE brand_dna SET link_hash=NULL WHERE id=$1', [dna.id]); return redirect(res, '/dna#baglanti'); }
    if (!dna) dna = await one(`INSERT INTO brand_dna (workspace_id, brand_id, pending) VALUES ($1,$2,$3) RETURNING *`, [ctx.ws.id, ctx.brand.id, JSON.stringify(await nextQuestion(ctx.ws.id, ctx.brand, []))]);
    const tok = token(24); await q('UPDATE brand_dna SET link_hash=$1, link_label=$2, link_used_at=NULL WHERE id=$3', [sha(tok), clip(nn(ctx.body.label), 80) || 'Müşteri', dna.id]);
    const base = process.env.SOCIAL_URL || `https://${ctx.req.headers.host}`; const key = token(9); linkShown.set(key, `${base}/d/${tok}`); for (const [kk] of linkShown) if (linkShown.size > 200) linkShown.delete(kk);
    await audit(ctx, 'dna.link', { brand: ctx.brand.id }); redirect(res, `/dna?baglanti=${key}#baglanti`);
  });
  // Müşteri bağlantısı (oturumsuz)
  const dnaByToken = async (tok) => { const d = await one(`SELECT d.*, b.name brand_name FROM brand_dna d JOIN brands b ON b.id=d.brand_id WHERE d.link_hash=$1`, [sha(tok)]); if (!d) throw new HttpError(404, 'Bu bağlantı geçersiz ya da kaldırılmış.'); return d; };
  route('GET', '/d/:token', async (ctx, res, p) => {
    if (!rate('g' + p.token)) throw new HttpError(429, 'Çok fazla istek; biraz sonra tekrar deneyin.');
    const dna = await dnaByToken(p.token); await q('UPDATE brand_dna SET link_used_at=now() WHERE id=$1', [dna.id]);
    const intro = !(dna.answers || []).length ? `<div class="note">Merhaba! Bu kısa görüşme markanızı tanımamız için. Sorular cevaplarınıza göre değişir; ${DNA_MIN}–${DNA_MAX} soru sürer. Dilediğiniz zaman ara verip aynı bağlantıdan devam edebilirsiniz.</div>` : '';
    send(res, 200, publicPage(`${dna.brand_name} · Marka DNA`, `<p class="muted" style="margin:0">Arvela Digital &amp; AI · ${esc(dna.link_label || '')}</p><h1>${esc(dna.brand_name)} · Marka DNA</h1>${intro}
<section class="card dna">${dna.status === 'tamam' ? '<div class="flash">Görüşme tamamlandı. Teşekkür ederiz! Ajansınız sizinle iletişime geçecek.</div>' : dnaForm(dna, `/d/${p.token}`, '', { pub: true })}</section>
${await pubVisuals(dna, p.token, ctx.url.searchParams.get('yuklendi'))}
<p class="muted" style="font-size:12px">Cevaplarınız marka çalışması için Arvela'da saklanır ve yapay zekâ ile (Anthropic, ABD) işlenir. Telefon, e-posta gibi kişisel veri yazmayın; yazılırsa gönderilmeden gizlenir.</p>`), 'text/html; charset=utf-8', { 'Cache-Control': 'no-store' });
  }, { open: true });
  // Müşteri logo ve marka fotoğraflarını da aynı bağlantıdan yükler (kurulumun zorunlu adımları; hesap gerekmez)
  route('POST', '/d/:token/gorsel', async (ctx, res, p) => {
    if (!rate('u' + p.token, 10)) throw new HttpError(429, 'Çok fazla istek; biraz sonra tekrar deneyin.');
    const dna = await dnaByToken(p.token);
    const logo = ctx.files.find(x => x.field === 'logo' && x.data?.length); const files = ctx.files.filter(x => x.field === 'files' && x.data?.length).slice(0, 10);
    if (!logo && !files.length) throw new HttpError(400, 'Dosya seçin.');
    const used = Number((await one('SELECT COALESCE(sum(size),0)::bigint n FROM media WHERE workspace_id=$1', [dna.workspace_id])).n);
    if (used + [logo, ...files].filter(Boolean).reduce((n, x) => n + x.data.length, 0) > 2 * 1024 ** 3) throw new HttpError(402, 'Ajansın medya alanı dolu; lütfen ajansınıza haber verin.');
    if (logo) await saveLogo(dna.workspace_id, dna.brand_id, logo);
    for (const x of files) {
      const mime = imageType(x.data); if (!mime || mime === 'image/gif') throw new HttpError(400, 'Yalnız PNG, JPG ya da WEBP yüklenebilir.');
      if (x.data.length > MAX_IMAGE) throw new HttpError(400, 'Her fotoğraf en çok 8 MB olabilir.');
      await q(`INSERT INTO media (workspace_id, brand_id, kind, mime, bytes, name, size) VALUES ($1,$2,'upload',$3,$4,$5,$6)`, [dna.workspace_id, dna.brand_id, mime, x.data, clip(x.name, 120), x.data.length]);
    }
    await q(`INSERT INTO audit (workspace_id, action, detail) VALUES ($1,'dna.musteri_gorsel',$2)`, [dna.workspace_id, { brand: dna.brand_id, logo: !!logo, n: files.length }]);
    redirect(res, `/d/${p.token}?yuklendi=1#gorseller`);
  }, { open: true });
  route('POST', '/d/:token', async (ctx, res, p) => {
    if (!rate('p' + p.token, 20)) throw new HttpError(429, 'Çok fazla istek; biraz sonra tekrar deneyin.');
    const dna = await dnaByToken(p.token); if (dna.status === 'tamam') return redirect(res, `/d/${p.token}`);
    const brand = await one('SELECT * FROM brands WHERE id=$1', [dna.brand_id]);
    const d = await answerDna(dna, brand, ctx.body, dna.workspace_id);
    if (!dna.pending?.bitti && d.pending?.bitti && agencyReady()) await startRun({ wsId: dna.workspace_id, brandId: dna.brand_id, task: 'dna_profil', trigger: 'musteri' }); // tekrar gönderim ücretli çağrıyı yinelemez
    redirect(res, `/d/${p.token}`);
  }, { open: true });

  // ---------- Strateji merkezi ----------
  route('GET', '/strateji', async (ctx, res) => {
    needAgency(ctx); const b = brandOrGo(ctx, res); if (!b) return;
    const docs = await all(`SELECT id, kind, version, status, title, created_at FROM agency_docs WHERE brand_id=$1 AND kind IN ('rapor','strateji','icgoru') ORDER BY id DESC`, [b.id]);
    const dna = await dnaOf(b.id); const running = await all(`SELECT id, task FROM agent_runs WHERE brand_id=$1 AND status='calisiyor'`, [b.id]);
    const box = (kind, title, desc, agent, can) => { const cur = docs.find(d => d.kind === kind && d.status === 'onaylandi') || docs.find(d => d.kind === kind && d.status !== 'arsiv'); const hist = docs.filter(d => d.kind === kind);
      const r = running.find(x => x.task === kind);
      return `<section class="card">${agentAv(agent, 32)}<h2>${title}</h2><p class="muted" style="margin:0">${desc}</p>${docCard(cur, kind)}
${r ? `<a class="btn ghost" href="/ajans/is/${r.id}">Hazırlanıyor… izle</a>` : can === true && agencyReady() ? runButton(ctx, kind, cur ? 'Yeni sürüm hazırla' : 'Hazırla', { cls: cur ? 'ghost' : 'gold', note: true }) : can && can !== true ? `<p class="muted">${can}</p>` : ''}
${hist.length > 1 ? `<details><summary>Sürümler (${hist.length})</summary>${hist.map(d => `<a class="doc-link" href="/belge/${d.id}">v${d.version} · ${badge(DOC_ST[d.status], DOC_TONE[d.status])} · ${fmtDate(d.created_at)}</a>`).join('')}</details>` : ''}</section>`; };
    const repOk = docs.some(d => d.kind === 'rapor' && d.status === 'onaylandi');
    send(res, 200, layout(ctx, 'Strateji', `${pageHead('Rapor ve strateji', `${esc(b.name)} · Strateji Direktörü raporu yazar, siz onaylarsınız; strateji onaylı rapordan ve son içgörülerden doğar`)}${noAi()}
${dna?.status !== 'tamam' ? '<div class="note">Marka DNA henüz tamamlanmadı. Rapor yine hazırlanabilir ama DNA ile çok daha isabetli olur. <a href="/dna">DNA görüşmesine git</a></div>' : ''}
<div class="grid3">${box('rapor', 'Rapor ve yol haritası', 'SWOT, hedef kitle, rakip boşlukları, kanal stratejisi, KPI ve 90 günlük yol haritası.', 'stratejist', true)}
${box('strateji', 'Dijital strateji', 'Hedefler, taktikler, içerik karışımı, yayın ritmi ve test edilecek deneyler.', 'stratejist', repOk ? true : 'Önce raporu onaylayın.')}
${box('icgoru', 'Etkileşim içgörüsü', 'Paylaşımların etkileşiminden çıkan bulgular; stratejiye ve ajanlara geri beslenir.', 'performans', true)}</div>`, '/strateji'));
  });

  // ---------- Belge ----------
  route('GET', '/belge/:id', async (ctx, res, p) => {
    needAgency(ctx); const d = await one('SELECT d.*, b.name brand FROM agency_docs d JOIN brands b ON b.id=d.brand_id WHERE d.id=$1 AND d.workspace_id=$2', [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    const f = csrf(ctx); const run = d.run_id ? await one('SELECT * FROM agent_runs WHERE id=$1', [d.run_id]) : null; const dna = await dnaOf(d.brand_id);
    const flash = ctx.url.searchParams.get('yuklendi');
    const decide = ['onay', 'duzeltme', 'taslak'].includes(d.status) && d.kind !== 'moodboard' ? `<section class="card no-print" id="karar"><h2>Karar</h2><div class="row"><form method="post" action="/belge/${d.id}/karar">${f}<input type="hidden" name="karar" value="onayla"><button class="gold">Onayla</button></form></div>
<form method="post" action="/belge/${d.id}/karar" class="stack" data-busy="Ajan düzeltiyor…">${f}<input type="hidden" name="karar" value="duzeltme"><label>Düzeltme isteği (ajan yeni sürüm hazırlar)<textarea name="note" rows="2" maxlength="800" required placeholder="Örn. rakip analizinde yerel rakipleri de ele al; KPI hedefleri daha temkinli olsun"></textarea></label><label class="chk"><input type="checkbox" name="ders" value="1" checked> Bunu ajan için kalıcı ders olarak kaydet</label><div><button class="ghost">Düzeltme iste</button></div></form></section>` : '';
    const istemTools = d.kind === 'istem' && d.status !== 'arsiv' ? `<section class="card no-print" id="zip"><h2>Üretilen dosyaları yükle</h2><p class="muted">Harici motorda ürettiğiniz görselleri/videoları <code>P&lt;id&gt;-1.png</code> adlarıyla tek zip'te toplayın. Görseller ilgili gönderiye eklenir; <code>P&lt;id&gt;.txt</code> dosyası boş gönderinin metni olur; eşleşmeyen dosyalar medya kütüphanesine gider.</p>
<form method="post" action="/istem/zip" enctype="multipart/form-data" class="row" data-busy="Yükleniyor…">${f}<input type="hidden" name="doc" value="${d.id}"><label style="flex:1">Zip dosyası (en çok 40 MB)<input type="file" name="zip" accept=".zip,application/zip" required></label><button class="gold">Yükle ve eşleştir</button></form>
<div class="row"><a class="btn ghost" href="/belge/${d.id}/indir?b=txt">İstemleri indir (.txt)</a><a class="btn ghost" href="/belge/${d.id}/indir?b=json">JSON indir</a>
${imageReady() ? `<form method="post" action="/belge/${d.id}/dahili" data-busy="Dahili yapay zekâ görselleri üretiyor…">${f}<button class="ghost" data-confirm="İstemler dahili görsel motoruyla (OpenAI) üretilip gönderilere eklensin mi? En çok 8 görsel.">Dahili AI ile üret</button></form>` : ''}</div></section>` : '';
    send(res, 200, layout(ctx, d.title || DOC_KIND[d.kind], `${pageHead(shortTitle(d.title || DOC_KIND[d.kind]), `${esc(d.brand)} · ${esc(DOC_KIND[d.kind])} v${d.version} · ${esc(AGENTS[d.agent]?.name || '')} · ${fmtDateTime(d.created_at)}`, `${badge(DOC_ST[d.status], DOC_TONE[d.status])}<button class="ghost no-print" data-print>Yazdır / PDF</button>`)}
${flash ? `<div class="flash">${esc(flash)}</div>` : ''}${d.note ? `<div class="note">Yönetici notu: ${esc(d.note)}</div>` : ''}
${d.kind === 'moodboard' && d.status !== 'arsiv' ? '<div class="note no-print">Bir temayı seçtiğinizde markanın renkleri güncellenir; Sanat Yönetmeni ve İçerik Stratejisti sonraki işlerde bu temayı kullanır.</div>' : ''}
${decide ? `<div class="next no-print"><span class="ag-av" style="width:40px;height:40px;background:#B08433;font-size:20px" aria-hidden="true">🙋</span><div style="flex:1;min-width:200px"><strong>Karar sizde</strong><p style="margin:2px 0 0">Belgeyi okuyun; uygunsa onaylayın, değilse en alttan düzeltme isteyin.</p></div><form method="post" action="/belge/${d.id}/karar">${f}<input type="hidden" name="karar" value="onayla"><button class="gold">Onayla</button></form><a class="btn ghost" href="#karar">Düzeltme iste ↓</a></div>` : ''}
${d.kind === 'moodboard' && d.status !== 'arsiv' && !dna?.theme ? '<div class="next no-print"><span class="ag-av" style="width:40px;height:40px;background:#B08433;font-size:20px" aria-hidden="true">🎨</span><div style="flex:1;min-width:200px"><strong>Karar sizde</strong><p style="margin:2px 0 0">Temaları karşılaştırın ve beğendiğinizin altındaki "Bu temayı seç" düğmesine basın.</p></div></div>' : ''}
<article class="card doc">${renderDoc(d.kind, d.body, { ctx: { ...ctx, csrf: f, themeName: dna?.theme?.ad }, doc: d })}</article>${istemTools}${decide}${run ? rateForm(f, run, `/belge/${d.id}`) : ''}`, d.kind === 'moodboard' ? '/moodboard' : d.kind === 'istem' ? '/istem' : '/strateji'));
  });
  route('POST', '/belge/:id/karar', async (ctx, res, p) => {
    needAgency(ctx); const d = await one('SELECT * FROM agency_docs WHERE id=$1 AND workspace_id=$2', [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    if (ctx.body.karar === 'onayla') {
      await q(`UPDATE agency_docs SET status='arsiv' WHERE brand_id=$1 AND kind=$2 AND status='onaylandi' AND id<>$3`, [d.brand_id, d.kind, d.id]);
      await q(`UPDATE agency_docs SET status='onaylandi', decided_by=$1, decided_at=now() WHERE id=$2`, [ctx.user.id, d.id]);
      if (d.run_id) await q(`UPDATE agent_runs SET outcome='onaylandi' WHERE id=$1`, [d.run_id]);
      await audit(ctx, 'doc.approve', { id: d.id, kind: d.kind }); return redirect(res, d.kind === 'rapor' || d.kind === 'strateji' ? '/strateji' : `/belge/${d.id}`);
    }
    const note = clip(nn(ctx.body.note), 800); if (!note) throw new HttpError(400, 'Düzeltme isteğini yazın.');
    await q(`UPDATE agency_docs SET status='duzeltme', note=$1, decided_by=$2, decided_at=now() WHERE id=$3`, [note, ctx.user.id, d.id]);
    if (d.run_id) await q(`UPDATE agent_runs SET outcome='duzeltme', feedback=$1 WHERE id=$2`, [note, d.run_id]);
    if (ctx.body.ders === '1' && d.agent) await addLesson(ctx.ws.id, d.agent, note, { brandId: d.brand_id, source: 'insan', runId: d.run_id });
    await audit(ctx, 'doc.revise', { id: d.id });
    if (!agencyReady() || !['rapor', 'strateji', 'moodboard', 'icgoru'].includes(d.kind)) return redirect(res, `/belge/${d.id}`);
    const id = await startRun({ wsId: ctx.ws.id, brandId: d.brand_id, task: d.kind, input: { note }, userId: ctx.user.id }); redirect(res, `/ajans/is/${id}`);
  });
  route('POST', '/belge/:id/tema', async (ctx, res, p) => {
    needAgency(ctx); const d = await one(`SELECT * FROM agency_docs WHERE id=$1 AND workspace_id=$2 AND kind='moodboard'`, [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    const th = d.body.temalar?.[int(ctx.body.i)]; if (!th) throw new HttpError(400, 'Tema bulunamadı.');
    await q(`INSERT INTO brand_dna (workspace_id, brand_id, theme, status) VALUES ($1,$2,$3,'devam') ON CONFLICT (brand_id) DO UPDATE SET theme=$3, updated_at=now()`, [ctx.ws.id, d.brand_id, JSON.stringify(th)]);
    await applyTheme(d.brand_id, th);
    await q(`UPDATE agency_docs SET status='arsiv' WHERE brand_id=$1 AND kind='moodboard' AND status='onaylandi' AND id<>$2`, [d.brand_id, d.id]);
    await q(`UPDATE agency_docs SET status='onaylandi', decided_by=$1, decided_at=now() WHERE id=$2`, [ctx.user.id, d.id]);
    if (d.run_id) await q(`UPDATE agent_runs SET outcome='onaylandi' WHERE id=$1`, [d.run_id]);
    await audit(ctx, 'theme.select', { doc: d.id, theme: th.ad }); redirect(res, `/belge/${d.id}`);
  });
  route('POST', '/belge/:id/tema-gorsel', async (ctx, res, p) => {
    needAgency(ctx); const d = await one(`SELECT * FROM agency_docs WHERE id=$1 AND workspace_id=$2 AND kind='moodboard'`, [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    const i = int(ctx.body.i); const th = d.body.temalar?.[i]; if (!th) throw new HttpError(400, 'Tema bulunamadı.');
    const ids = await themeImages(ctx, d.brand_id, th, 3).catch(e => { throw new HttpError(502, e.message); });
    d.body.temalar[i].gorseller = [...(th.gorseller || []), ...ids].slice(-6);
    await q('UPDATE agency_docs SET body=$1 WHERE id=$2', [JSON.stringify(d.body), d.id]); redirect(res, `/belge/${d.id}`);
  });
  route('GET', '/belge/:id/indir', async (ctx, res, p) => {
    needAgency(ctx); const d = await one('SELECT d.*, b.name brand FROM agency_docs d JOIN brands b ON b.id=d.brand_id WHERE d.id=$1 AND d.workspace_id=$2', [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    const name = `${String(d.brand).replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}-${d.kind}-v${d.version}`;
    if (ctx.url.searchParams.get('b') === 'txt' && d.kind === 'istem') {
      const txt = (d.body.ogeler || []).map(o => `### ${o.dosya}  (gönderi P${o.post_id}, oran ${o.oran || '-'})\n${o.istem}${o.negatif ? `\n\nNegatif: ${o.negatif}` : ''}${o.referans ? `\nReferans ürün fotoğrafı: ${o.referans}` : ''}${o.not ? `\nNot: ${o.not}` : ''}\n`).join('\n');
      return send(res, 200, `${d.brand} · İstem paketi v${d.version}\nÜretilen dosyaları başlıktaki adlarla kaydedip tek zip olarak Arvela Social'a yükleyin.\n\n${txt}`, 'text/plain; charset=utf-8', { 'Content-Disposition': `attachment; filename="${encodeURIComponent(name)}.txt"` });
    }
    send(res, 200, JSON.stringify(d.body, null, 2), 'application/json; charset=utf-8', { 'Content-Disposition': `attachment; filename="${encodeURIComponent(name)}.json"` });
  });
  route('POST', '/belge/:id/dahili', async (ctx, res, p) => {
    needAgency(ctx); const d = await one(`SELECT * FROM agency_docs WHERE id=$1 AND workspace_id=$2 AND kind='istem'`, [int(p.id), ctx.ws.id]); if (!d) throw new HttpError(404, 'Belge bulunamadı.');
    // 0.13: görseller arka planda sırayla üretilir, kalite kontrolünden geçer (önceden istek içinde bekleniyordu, zaman aşımına düşüyordu)
    const { queueImages } = await import('./ai.mjs'); const items = []; const seen = new Set();
    for (const o of (d.body.ogeler || []).filter(o => !/\.mp4$/i.test(o.dosya))) {
      if (seen.has(o.post_id) || items.length >= 12) continue;
      const post = await one('SELECT id, brand_id, format, media_ids FROM posts WHERE id=$1 AND brand_id=$2', [o.post_id, d.brand_id]); if (!post) continue;
      seen.add(post.id); items.push({ post, prompt: o.istem, negatif: o.negatif });
    }
    if (!items.length) throw new HttpError(400, 'Paketteki gönderiler bulunamadı.');
    await queueImages(ctx, items); redirect(res, '/istem#uretim');
  });

  // ---------- Tasarım (moodboard) ----------
  route('GET', '/moodboard', async (ctx, res) => {
    needAgency(ctx); const b = brandOrGo(ctx, res); if (!b) return;
    const d = await one(`SELECT * FROM agency_docs WHERE brand_id=$1 AND kind='moodboard' AND status<>'arsiv' ORDER BY (status='onaylandi') DESC, id DESC LIMIT 1`, [b.id]);
    if (d) return redirect(res, `/belge/${d.id}`);
    const r = await one(`SELECT id FROM agent_runs WHERE brand_id=$1 AND task='moodboard' AND status='calisiyor'`, [b.id]);
    send(res, 200, layout(ctx, 'Tasarım', `${pageHead('Moodboard ve tasarım temaları', `${esc(b.name)} · Sanat Yönetmeni DNA ve stratejiye göre 3 tasarım çizgisi önerir`)}${noAi()}
<section class="hero">${agentAv('sanat', 48)}<h1>Markanın görsel dili</h1><p class="sub">Palet, tipografi, fotoğraf stili, kompozisyon, yap/yapma listesi ve görsel üretim istemleri. Seçtiğiniz tema şablon renklerine ve tüm istemlere işlenir.</p>
${r ? `<a class="btn gold" href="/ajans/is/${r.id}">Hazırlanıyor… izle</a>` : agencyReady() ? runButton(ctx, 'moodboard', 'Temaları hazırla', { note: true }) : ''}</section>`, '/moodboard'));
  });

  // ---------- Görsel stüdyosu (0.13; eski adı İstem stüdyosu) ----------
  // Önce dahili gerçekçi üretim + otomatik kalite kontrolü; harici motor istem paketi ve zip yükleme ikinci planda
  route('GET', '/istem', async (ctx, res) => {
    needAgency(ctx); const b = brandOrGo(ctx, res); if (!b) return; const f = csrf(ctx);
    const posts = await all(`SELECT id, title, caption, visual_brief, scheduled_at, format, cardinality(media_ids)::int m, status FROM posts WHERE brand_id=$1 AND status IN ('fikir','taslak','onay','duzeltme','onaylandi') AND scheduled_at >= now() - interval '1 day' ORDER BY scheduled_at LIMIT 60`, [b.id]);
    const packs = await all(`SELECT id, title, version, status, created_at FROM agency_docs WHERE brand_id=$1 AND kind='istem' ORDER BY id DESC LIMIT 10`, [b.id]);
    const jobs = await all(`SELECT j.id, j.post_id, j.status, j.error, j.output, j.created_at, p.title, p.caption FROM ai_jobs j LEFT JOIN posts p ON p.id=j.post_id WHERE j.brand_id=$1 AND j.workspace_id=$2 AND j.kind='gorsel' ORDER BY j.id DESC LIMIT 16`, [b.id, ctx.ws.id]);
    const running = jobs.filter(j => j.status === 'calisiyor').length;
    const dna = await dnaOf(b.id); const flash = ctx.url.searchParams.get('yuklendi'); const ready = imageReady() && ctx.ws.ai_consent_at;
    const missing = posts.filter(p => !p.m).length;
    const pick = posts.map(p => `<label class="chk pick-i"><input type="checkbox" name="posts" value="${p.id}"${p.m ? '' : ' checked'}><span><strong>${esc(p.title || String(p.caption || 'Başlıksız').slice(0, 50))}</strong><small>${fmtDateTime(p.scheduled_at)} · ${esc(FORMAT_TR[p.format] || p.format)} · ${p.m ? `${p.m} görsel var` : 'görsel yok'}${p.visual_brief ? ` · 📷 ${esc(String(p.visual_brief).slice(0, 70))}` : ''}</small></span></label>`).join('');
    const card = (j) => { const qc = j.output?.qc; const mid = j.output?.media; const name = esc(j.title || String(j.caption || 'Gönderi').slice(0, 40));
      return `<figure class="qc-card">${mid ? `<a href="/medya/${int(mid)}" target="_blank"><img src="/medya/${int(mid)}?k=1" alt="${name}" loading="lazy"></a>` : `<div class="qc-ph" aria-hidden="true">${j.status === 'calisiyor' ? '⏳' : '⚠️'}</div>`}
<figcaption><b>${name}</b>${j.status === 'calisiyor' ? badge('Üretiliyor / sırada', 'warn') : j.status === 'hata' ? `${badge('Olmadı', 'bad')}<small>${esc(j.error || '')}</small>` : badge(qcLabel(qc), qcTone(qc))}
${qc?.sorunlar?.length ? `<small>${qc.sorunlar.slice(0, 2).map(esc).join(' · ')}</small>` : ''}${qc?.deneme > 1 ? '<small>🔁 Kontrolden sonra düzeltilerek yeniden üretildi</small>' : ''}${j.post_id ? `<a class="btn ghost sm" href="/gonderi/${int(j.post_id)}#yz">Gönderiyi aç</a>` : ''}</figcaption></figure>`; };
    send(res, 200, layout(ctx, 'Görsel stüdyosu', `${running ? '<meta http-equiv="refresh" content="6">' : ''}${pageHead('Görsel stüdyosu', `${esc(b.name)} · gerçek fotoğraf gibi paylaşım görselleri; her görsel yayından önce yapay zekâ editörü tarafından kontrol edilir`)}${noAi()}
${flash ? `<div class="flash">${esc(flash)}</div>` : ''}
<section class="card"><h2>🪄 Görselsiz gönderilere görsel üret</h2>
<ol class="steps3"><li><b>📦 Gerçek ürün ve fotoğraflarınız</b><small>Görsel notundaki ürünler ve gönderideki fotoğraflar referans alınır; ürün değiştirilmez.</small></li><li><b>📷 Fotoğraf gerçekliği</b><small>Doğal ışık, gerçek doku, ${dna?.theme ? `seçili tema “${esc(dna.theme.ad)}”` : 'markanın görsel dili'} ve doğru kadraj (1:1, 4:5, 9:16).</small></li><li><b>🔍 Otomatik kontrol</b><small>Yapay zekâ editörü görseli puanlar; bozuk el, uydurma yazı, değişmiş ürün varsa düzeltip bir kez daha üretir.</small></li></ol>
${dna?.theme ? '' : '<p class="muted" style="margin:0">💡 <a href="/moodboard">Görsel tarz</a> seçilirse fotoğraf dili ona göre ayarlanır.</p>'}
${posts.length ? `<form method="post" action="/istem/uret" class="stack" data-busy="Görseller sıraya alınıyor…">${f}<div class="pick">${pick}</div>
<div class="sticky-act">${ready ? `<button class="gold"${running ? ' disabled' : ''}>Seçilenlere gerçekçi görsel üret</button>` : `<span class="muted">${imageReady() ? 'Önce <a href="/yapay-zeka">Yapay zekâ</a> sayfasında onay verin.' : 'Görsel üretimi bu sunucuda etkin değil.'}</span>`}<span class="muted" style="align-self:center">${missing} gönderi görsel bekliyor · görsel başına yaklaşık 1 dakika</span></div></form>`
  : '<p class="muted">Yaklaşan gönderi yok. Önce <a href="/ajans#isler">içerik planı</a> hazırlayın.</p>'}</section>
<section class="card" id="uretim"><h2>🔍 Son üretilenler ve kalite kontrolü</h2>${jobs.length ? `<div class="qc-grid">${jobs.map(card).join('')}</div>` : '<p class="muted">Henüz üretilen görsel yok.</p>'}
${running ? `<p class="muted" style="margin:8px 0 0">${running} görsel sırada; sayfa kendiliğinden yenilenir. Ayrılabilirsiniz, iş arka planda sürer.</p>` : ''}</section>
<details class="card"><summary><b>🧰 Harici araçla üret (Midjourney, ChatGPT, Gemini, Canva…)</b> <span class="muted">· istem paketi ve zip yükleme</span></summary>
<form method="post" action="/istem" class="stack" data-busy="Sanat Yönetmeni istemleri yazıyor…" style="margin-top:12px">${f}
<p class="muted" style="margin:0">Yukarıdaki listede işaretli gönderiler için seçtiğiniz araca uygun ayrıntılı istemler yazılır.</p>${posts.length ? `<div class="pick">${pick}</div>` : ''}
<div class="opts">${Object.entries(ENGINES).map(([k, e], i) => `<label class="opt"><input type="radio" name="engine" value="${k}"${i === 1 ? ' checked' : ''}><span>${esc(e.name)}</span></label>`).join('')}</div>
<label>Ek istek (isteğe bağlı)<input name="note" maxlength="400" placeholder="Ürün fotoğraflarında ahşap masa ve doğal ışık olsun"></label>
${posts.length && agencyReady() ? '<div><button class="ghost">İstem paketini hazırla</button></div>' : ''}</form>
${packs.length ? `<h3 style="margin-top:14px">Hazır paketler</h3>${packs.map(x => `<a class="doc-link" href="/belge/${x.id}"><strong>${esc(x.title)}</strong><span>${badge(DOC_ST[x.status], DOC_TONE[x.status])} · ${fmtDateTime(x.created_at)}</span></a>`).join('')}` : ''}
<h3 style="margin-top:14px">Zip yükle</h3><p class="muted">Dosya adı <code>P123-1.png</code> gibi gönderi numarasıyla başlıyorsa o gönderiye eklenir; diğerleri kütüphaneye gider. Gönderi numaraları: ${posts.slice(0, 6).map(p => `P${p.id}`).join(', ') || '-'}</p>
<form method="post" action="/istem/zip" enctype="multipart/form-data" class="row" data-busy="Yükleniyor…">${f}<label style="flex:1">Zip dosyası<input type="file" name="zip" accept=".zip,application/zip" required></label><button class="ghost">Yükle</button></form></details>`, '/istem'));
  });
  route('POST', '/istem/uret', async (ctx, res) => {
    needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.');
    const ids = [...new Set([].concat(ctx.body.posts || []).map(int).filter(Boolean))].slice(0, 20); if (!ids.length) throw new HttpError(400, 'En az bir gönderi seçin.');
    const posts = await all(`SELECT id, brand_id, title, caption, visual_brief, format, media_ids FROM posts WHERE id = ANY($1::int[]) AND brand_id=$2 AND workspace_id=$3 AND status<>'paylasildi'`, [ids, ctx.brand.id, ctx.ws.id]);
    if (!posts.length) throw new HttpError(404, 'Gönderiler bulunamadı.');
    const { queueImages } = await import('./ai.mjs');
    // İstem: gönderinin görsel notu; yoksa başlık ve metnin başı (planlayıcı her gönderiye görsel notu yazar)
    await queueImages(ctx, posts.map(p => ({ post: p, prompt: nn(p.visual_brief) || `${p.title || ''}. ${String(p.caption || '').slice(0, 400)}`.trim() })));
    redirect(res, '/istem#uretim');
  });
  route('POST', '/istem', async (ctx, res) => {
    needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.'); if (!agencyReady()) throw new HttpError(503, 'Yapay zekâ henüz etkin değil.');
    const ids = [].concat(ctx.body.posts || []).map(int).filter(Boolean).slice(0, 30); if (!ids.length) throw new HttpError(400, 'En az bir gönderi seçin.');
    const id = await startRun({ wsId: ctx.ws.id, brandId: ctx.brand.id, task: 'istem', input: { posts: ids, engine: ENGINES[ctx.body.engine] ? ctx.body.engine : 'chatgpt', note: clip(nn(ctx.body.note), 400) }, userId: ctx.user.id });
    redirect(res, `/ajans/is/${id}`);
  });
  route('POST', '/istem/zip', async (ctx, res) => {
    needAgency(ctx); if (!ctx.brand) throw new HttpError(400, 'Önce bir marka seçin.');
    const file = ctx.files.find(x => x.field === 'zip'); if (!file) throw new HttpError(400, 'Zip dosyası seçin.');
    let entries; try { entries = readZip(file.data); } catch (e) { throw new HttpError(400, e.message); }
    const docId = int(ctx.body.doc); const doc = docId ? await one(`SELECT * FROM agency_docs WHERE id=$1 AND workspace_id=$2 AND kind='istem'`, [docId, ctx.ws.id]) : null;
    const brandId = doc?.brand_id || ctx.brand.id; let attached = 0, library = 0, captions = 0, skipped = 0;
    for (const e of entries) {
      const pid = postIdFromName(e.name); const post = pid ? await one('SELECT id, caption FROM posts WHERE id=$1 AND brand_id=$2 AND workspace_id=$3', [pid, brandId, ctx.ws.id]) : null;
      if (/\.(txt|md)$/i.test(e.name)) { if (post && !String(post.caption || '').trim()) { await q('UPDATE posts SET caption=$1, updated_at=now() WHERE id=$2', [e.data.toString('utf8').slice(0, 5000), post.id]); captions++; } else skipped++; continue; }
      try { const m = await saveImage(ctx, e.data, e.name, 'upload', brandId);
        if (post) { await q('UPDATE posts SET media_ids = array_append(media_ids, $1::int), updated_at=now() WHERE id=$2', [m.id, post.id]); await mediaChanged(post.id, byUser(ctx)); attached++; } else library++; }
      catch { skipped++; }
    }
    await audit(ctx, 'zip.import', { attached, library, captions, skipped });
    const msg = `${attached} dosya gönderilere eklendi, ${library} dosya medya kütüphanesine gitti${captions ? `, ${captions} metin yazıldı` : ''}${skipped ? `, ${skipped} dosya atlandı (desteklenmeyen tür, 8 MB üstü ya da eşleşmeyen metin; video henüz desteklenmiyor)` : ''}.`;
    redirect(res, doc ? `/belge/${doc.id}?yuklendi=${encodeURIComponent(msg)}` : `/istem?yuklendi=${encodeURIComponent(msg)}`);
  });

  // ---------- Ajanlar ----------
  route('GET', '/ajanlar', async (ctx, res) => {
    needAgency(ctx); const f = csrf(ctx); const k = AGENTS[ctx.url.searchParams.get('a')] ? ctx.url.searchParams.get('a') : null;
    const runs = await all(`SELECT r.*, b.name brand FROM agent_runs r LEFT JOIN brands b ON b.id=r.brand_id WHERE r.workspace_id=$1 AND r.created_at > now() - interval '90 days' ORDER BY r.id DESC`, [ctx.ws.id]);
    if (!k) return send(res, 200, layout(ctx, 'Ajanlar', `${pageHead('Yapay zekâ ajanları', 'Her ajan işinin sonunda kendini puanlar; yönetici puanı, onay oranı ve etkileşim sonuçlarıyla haftalık olarak çalışma notunu yeniden yazar')}
<div class="agent-grid">${await Promise.all(Object.entries(AGENTS).map(async ([key, a]) => { const sc = scorecard(runs.filter(r => r.agent === key)); const pb = await one('SELECT version, created_at FROM agent_playbooks WHERE workspace_id=$1 AND agent=$2 AND active ORDER BY version DESC LIMIT 1', [ctx.ws.id, key]);
      const nl = (await one('SELECT count(*)::int n FROM agent_lessons WHERE workspace_id=$1 AND agent=$2 AND active', [ctx.ws.id, key])).n;
      return `<a class="card agent-card" href="/ajanlar?a=${key}"><div class="row" style="align-items:center">${agentAv(key, 44)}<div style="flex:1"><h2>${esc(a.name)}</h2><small class="muted">${esc(a.role)}</small></div></div>
<div class="ag-health">${ring(sc.health, { size: 64, stroke: 7, label: 'Sağlık', color: a.color === '#0B0D12' ? '#B08433' : a.color })}<div class="kv"><span>Sağlık <b>${sc.health}</b></span><span>İş <b>${sc.runs}</b></span><span>Öz puan <b>${sc.self ?? '—'}</b></span><span>Yönetici <b>${sc.human ?? '—'}</b></span><span>Onay <b>${sc.approval != null ? '%' + sc.approval : '—'}</b></span><span>Ders <b>${nl}</b></span></div></div>
<small class="muted">${pb ? `Çalışma notu v${pb.version} · ${fmtDate(pb.created_at)}` : 'Henüz çalışma notu yok'}</small></a>`; })).then(x => x.join(''))}</div>`, '/ajanlar'));
    const a = AGENTS[k]; const mine = runs.filter(r => r.agent === k); const sc = scorecard(mine);
    const pbs = await all('SELECT * FROM agent_playbooks WHERE workspace_id=$1 AND agent=$2 ORDER BY version DESC LIMIT 10', [ctx.ws.id, k]);
    const lessons = await all('SELECT l.*, b.name brand FROM agent_lessons l LEFT JOIN brands b ON b.id=l.brand_id WHERE l.workspace_id=$1 AND l.agent=$2 ORDER BY l.active DESC, l.id DESC LIMIT 60', [ctx.ws.id, k]);
    const SRC = { oz: 'Öz', insan: 'Yönetici', performans: 'Performans' };
    send(res, 200, layout(ctx, a.name, `<p><a href="/ajanlar">← Ajanlar</a></p><section class="hero"><div class="hero-top"><div class="row" style="align-items:center">${agentAv(k, 56)}<div><h1>${esc(a.name)}</h1><p class="sub">${esc(a.role)}</p></div></div>
${agencyReady() ? `<form method="post" action="/ajanlar/gelistir" data-busy="Kendini değerlendiriyor…">${f}<input type="hidden" name="agent" value="${k}"><button class="gold">Şimdi kendini geliştir</button></form>` : ''}</div>
<div class="hero-kpi"><div><b>${sc.health}</b><span>sağlık</span></div><div><b>${sc.done}/${sc.runs}</b><span>tamamlanan iş</span></div><div><b>${sc.self ?? '—'}</b><span>öz puan /10</span></div><div><b>${sc.human ?? '—'}</b><span>yönetici /5</span></div><div><b>${sc.approval != null ? '%' + sc.approval : '—'}</b><span>onay oranı</span></div><div><b>${sc.gap != null ? (sc.gap > 0 ? '+' : '') + sc.gap : '—'}</b><span>öz puan sapması</span></div></div></section>
${sc.gap != null && Math.abs(sc.gap) >= 2 ? `<div class="note">Öz puanları yönetici değerlendirmesinden ${sc.gap > 0 ? 'yüksek' : 'düşük'} (${sc.gap > 0 ? '+' : ''}${sc.gap}). Bir sonraki gelişim turunda kalibrasyon dersi olarak ele alınır.</div>` : ''}
${(() => { const sv = mine.filter(r => r.score != null).slice(0, 30).reverse(); const hv = mine.filter(r => r.human_score != null).slice(0, 30).reverse();
  return sv.length >= 2 || hv.length >= 2 ? `<div class="grid2">${sv.length >= 2 ? `<section class="card"><h2>📈 Öz puan eğilimi</h2><p class="muted" style="margin:0;font-size:12px">Son ${sv.length} iş · /10</p>${spark(sv.map(r => r.score), { label: 'Öz puan', color: a.color === '#0B0D12' ? '#B08433' : a.color })}</section>` : ''}${hv.length >= 2 ? `<section class="card"><h2>⭐ Yönetici puanı eğilimi</h2><p class="muted" style="margin:0;font-size:12px">Son ${hv.length} değerlendirme · /5</p>${spark(hv.map(r => r.human_score), { label: 'Yönetici puanı', color: '#B08433' })}</section>` : ''}</div>` : ''; })()}
<div class="grid2"><section class="card"><h2>📘 Çalışma notu</h2>${pbs[0] ? `<p class="muted">v${pbs.find(x => x.active)?.version || pbs[0].version} · ${fmtDateTime((pbs.find(x => x.active) || pbs[0]).created_at)}${(pbs.find(x => x.active) || pbs[0]).assessment ? ` · ${esc((pbs.find(x => x.active) || pbs[0]).assessment)}` : ''}</p><pre class="pb">${esc((pbs.find(x => x.active) || pbs[0]).notes)}</pre>` : '<p class="muted">Henüz yok. En az 2 tamamlanmış işten sonra ajan kendi yöntemini yazar; otomatik pilot haftada bir yeniler.</p>'}
${pbs.length > 1 ? `<details><summary>Önceki sürümler</summary>${pbs.map(x => `<div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:6px"><span>v${x.version} · ${fmtDate(x.created_at)}${x.active ? ' · <b>etkin</b>' : ''}</span>${x.active ? '' : `<form method="post" action="/ajanlar/not/${x.id}">${f}<button class="ghost">Bu sürüme dön</button></form>`}</div>`).join('')}</details>` : ''}</section>
<section class="card"><h2>🎓 Dersler</h2><form method="post" action="/ajanlar/ders" class="row">${f}<input type="hidden" name="agent" value="${k}"><label style="flex:1">Yeni ders (yönetici)<input name="lesson" maxlength="300" required placeholder="Rapor KPI'larında başlangıç değeri yoksa ölçüm planı yaz"></label><button class="ghost">Ekle</button></form>
<div class="lessons">${lessons.map(l => `<div class="lesson${l.active ? '' : ' off'}"><span>${badge(SRC[l.source] || l.source, l.source === 'insan' ? 'gold' : l.source === 'performans' ? 'ok' : '')} ${esc(l.lesson)}${l.brand ? ` <small class="muted">· ${esc(l.brand)}</small>` : ''}</span><form method="post" action="/ajanlar/ders/${l.id}">${f}<button class="linkbtn">${l.active ? 'Kapat' : 'Aç'}</button></form></div>`).join('') || '<p class="muted">Henüz ders yok.</p>'}</div></section></div>
<section class="card"><h2>İşler</h2>${tbl(['İş', 'Marka', 'Durum', 'Öz', 'Yönetici', 'Sonuç', 'Zaman'], mine.slice(0, 40).map(r => [`<a href="/ajans/is/${r.id}?detay=1">${esc(TASKS[r.task]?.name || r.task)} #${r.id}</a>`, esc(r.brand || '—'), badge(...RUN_ST[r.status]), r.score ?? '—', r.human_score ?? '—', esc({ onaylandi: 'Onaylandı', duzeltme: 'Düzeltme' }[r.outcome] || '—'), fmtDateTime(r.created_at)]))}</section>`, '/ajanlar'));
  });
  route('POST', '/ajanlar/gelistir', async (ctx, res) => {
    needAgency(ctx); if (!agencyReady()) throw new HttpError(503, 'Yapay zekâ henüz etkin değil.'); const k = AGENTS[ctx.body.agent] ? ctx.body.agent : null; if (!k) throw new HttpError(400, 'Ajan bulunamadı.');
    const id = await startRun({ wsId: ctx.ws.id, brandId: null, task: 'gelistir', agent: k, input: { agent: k }, userId: ctx.user.id }); redirect(res, `/ajans/is/${id}?detay=1`);
  });
  route('POST', '/ajanlar/ders', async (ctx, res) => {
    needAgency(ctx); const k = AGENTS[ctx.body.agent] ? ctx.body.agent : null; if (!k) throw new HttpError(400, 'Ajan bulunamadı.');
    await addLesson(ctx.ws.id, k, clip(nn(ctx.body.lesson), 300), { source: 'insan' }); redirect(res, `/ajanlar?a=${k}`);
  });
  route('POST', '/ajanlar/ders/:id', async (ctx, res, p) => {
    needAgency(ctx); const l = await one('UPDATE agent_lessons SET active = NOT active WHERE id=$1 AND workspace_id=$2 RETURNING agent', [int(p.id), ctx.ws.id]); redirect(res, `/ajanlar?a=${l?.agent || ''}`);
  });
  route('POST', '/ajanlar/not/:id', async (ctx, res, p) => {
    needAgency(ctx); const x = await one('SELECT * FROM agent_playbooks WHERE id=$1 AND workspace_id=$2', [int(p.id), ctx.ws.id]); if (!x) throw new HttpError(404, 'Sürüm bulunamadı.');
    await q('UPDATE agent_playbooks SET active=(id=$1) WHERE workspace_id=$2 AND agent=$3', [x.id, ctx.ws.id, x.agent]); redirect(res, `/ajanlar?a=${x.agent}`);
  });
}

function rateForm(f, r, back = '') {
  return `<section class="card no-print"><h2>Ajanı değerlendir</h2><p class="muted" style="margin:0">Puanınız ve geri bildiriminiz ajanın haftalık gelişim turunda kullanılır.</p><form method="post" action="/ajans/is/${r.id}/puan" class="stack">${f}<input type="hidden" name="back" value="${esc(back)}">
<div class="stars">${[5, 4, 3, 2, 1].map(n => `<input type="radio" id="s${r.id}-${n}" name="puan" value="${n}"${r.human_score === n ? ' checked' : ''}><label for="s${r.id}-${n}" title="${n}/5">★</label>`).join('')}</div>
<label>Geri bildirim<textarea name="geri" rows="2" maxlength="600" placeholder="Neyi iyi yaptı, neyi farklı yapmalı?">${esc(r.feedback || '')}</textarea></label>
<label class="chk"><input type="checkbox" name="ders" value="1"> Geri bildirimi ajana ders olarak ekle</label><label class="chk"><input type="checkbox" name="genel" value="1"> Tüm markalarda geçerli olsun</label><div><button class="ghost">Kaydet</button></div></form></section>`;
}
