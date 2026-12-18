// Arvela Social — sunucuda çizilen SVG grafikler (bağımlılıksız, saf; testli). Tüm etiketler kaçışlanır.
import { esc } from './lib.mjs';
import { engagementOf } from './agents-core.mjs';

// Marka kılavuzundan türetilmiş grafik sırası: Gold, Ink, Champagne, ardından ajan renkleri
export const VIZ = ['#B08433', '#141A22', '#E2BE7A', '#2F6B3A', '#2A4F7A', '#8C5A3C', '#5B3F8C', '#7A5A1E'];
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const r1 = (n) => Math.round(n * 10) / 10;
const fmt = (n) => Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 });

// Halka gösterge: 0–100 arası değer
export function ring(value, { size = 88, stroke = 9, label = '', color = '#B08433', track = 'rgba(176,132,51,.15)', text } = {}) {
  const v = Math.max(0, Math.min(100, num(value))); const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return `<svg class="viz-ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label || 'Değer')}: ${Math.round(v)}">
<circle cx="${size / 2}" cy="${size / 2}" r="${r1(r)}" fill="none" stroke="${track}" stroke-width="${stroke}"/>
${v > 0 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r1(r)}" fill="none" stroke="${esc(color)}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${r1(c * v / 100)} ${r1(c)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}
<text x="50%" y="50%" dy=".35em" text-anchor="middle" font-size="${Math.round(size / (text != null && !/^[\d%.,+-]+$/.test(String(text)) ? 2.4 : 4.2))}" font-weight="700" fill="currentColor">${esc(text ?? Math.round(v))}</text></svg>`;
}

// Halka dilimli pasta: [{ label, value, color? }]
export function donut(items, { size = 150, stroke = 26, center = '', sub = '' } = {}) {
  const xs = (items || []).map((x, i) => ({ label: String(x.label ?? ''), value: Math.max(0, num(x.value)), color: x.color || VIZ[i % VIZ.length] })).filter(x => x.value > 0);
  const total = xs.reduce((s, x) => s + x.value, 0); const r = (size - stroke) / 2; const c = 2 * Math.PI * r; let off = 0;
  const arcs = total ? xs.map(x => { const len = c * x.value / total; const s = `<circle cx="${size / 2}" cy="${size / 2}" r="${r1(r)}" fill="none" stroke="${esc(x.color)}" stroke-width="${stroke}" stroke-dasharray="${r1(Math.max(0, len - 1.5))} ${r1(c)}" stroke-dashoffset="${r1(-off)}" transform="rotate(-90 ${size / 2} ${size / 2})"><title>${esc(x.label)}: ${fmt(x.value)}</title></circle>`; off += len; return s; }).join('')
    : `<circle cx="${size / 2}" cy="${size / 2}" r="${r1(r)}" fill="none" stroke="rgba(20,26,34,.08)" stroke-width="${stroke}"/>`;
  const legend = xs.map(x => `<li><i style="background:${esc(x.color)}"></i><span>${esc(x.label)}</span><b>${total ? Math.round(x.value / total * 100) : 0}%</b></li>`).join('');
  return `<div class="viz-donut"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(xs.map(x => `${x.label} ${fmt(x.value)}`).join(', ') || 'Veri yok')}">${arcs}
${center !== '' ? `<text x="50%" y="${sub ? '46%' : '50%'}" dy=".35em" text-anchor="middle" font-size="${Math.round(size / 6)}" font-weight="700" fill="currentColor">${esc(center)}</text>` : ''}${sub ? `<text x="50%" y="62%" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">${esc(sub)}</text>` : ''}</svg><ul>${legend}</ul></div>`;
}

// Dikey çubuklar: [{ label, value }]; vurgulanacak indeks `hi`
export function bars(items, { h = 140, color = '#B08433', hi = -1, unit = '' } = {}) {
  const xs = (items || []).map(x => ({ label: String(x.label ?? ''), value: Math.max(0, num(x.value)) })); const n = xs.length || 1;
  const max = Math.max(1, ...xs.map(x => x.value)); const W = 100 / n; const top = 16, base = h - 22;
  const lim = n <= 3 ? 16 : n <= 5 ? 11 : 7; const short = (l) => l.length > lim ? l.slice(0, lim - 1).trimEnd() + '…' : l;
  const g = xs.map((x, i) => { const bh = (base - top) * x.value / max; const w = r1(Math.min(W * .64, 16)); const xx = r1(i * W + (W - w) / 2);
    return `<g><rect x="${xx}%" y="${r1(base - bh)}" width="${w}%" height="${r1(Math.max(bh, x.value ? 2 : 0))}" rx="3" fill="${i === hi ? '#141A22' : esc(color)}" opacity="${i === hi || hi < 0 ? 1 : .75}"><title>${esc(x.label)}: ${fmt(x.value)}${esc(unit)}</title></rect>
${x.value ? `<text x="${r1(i * W + W / 2)}%" y="${r1(base - bh - 4)}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".75">${fmt(x.value)}</text>` : ''}<text x="${r1(i * W + W / 2)}%" y="${h - 6}" text-anchor="middle" font-size="10" fill="currentColor" opacity=".6">${esc(short(x.label))}</text></g>`; }).join('');
  return `<svg class="viz-bars" width="100%" height="${h}" role="img" aria-label="${esc(xs.map(x => `${x.label} ${fmt(x.value)}`).join(', '))}"><line x1="0" x2="100%" y1="${base}" y2="${base}" stroke="currentColor" opacity=".12"/>${g}</svg>`;
}

// Alan + çizgi (kıvılcım) grafiği: sayılar dizisi
export function spark(values, { w = 300, h = 64, color = '#B08433', label = 'Eğilim' } = {}) {
  const v = (values || []).map(num); if (v.length < 2) return '';
  const max = Math.max(...v), min = Math.min(0, ...v); const span = max - min || 1; const pad = 4;
  const pts = v.map((y, i) => [r1(i / (v.length - 1) * w), r1(h - pad - (y - min) / span * (h - pad * 2))]);
  const line = pts.map(p => p.join(',')).join(' ');
  return `<svg class="viz-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" width="100%" height="${h}" role="img" aria-label="${esc(label)}: ${v.map(fmt).join(', ')}">
<polygon points="0,${h} ${line} ${w},${h}" fill="${esc(color)}" opacity=".14"/><polyline points="${line}" fill="none" stroke="${esc(color)}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
<circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="3" fill="${esc(color)}"/></svg>`;
}

// Örümcek ağı: [{ label, value: 0–100 }], en az 3 eksen
export function radar(axes, { size = 240, color = '#B08433' } = {}) {
  const xs = (axes || []).map(a => ({ label: String(a.label ?? ''), value: Math.max(0, Math.min(100, num(a.value))) })); if (xs.length < 3) return '';
  const cx = size / 2, cy = size / 2, R = size / 2 - 42; const ang = (i) => -Math.PI / 2 + i * 2 * Math.PI / xs.length;
  const pt = (i, f) => [r1(cx + Math.cos(ang(i)) * R * f), r1(cy + Math.sin(ang(i)) * R * f)];
  const rings = [.25, .5, .75, 1].map(f => `<polygon points="${xs.map((_, i) => pt(i, f).join(',')).join(' ')}" fill="none" stroke="currentColor" opacity=".1"/>`).join('');
  const spokes = xs.map((_, i) => `<line x1="${cx}" y1="${cy}" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}" stroke="currentColor" opacity=".1"/>`).join('');
  const shape = xs.map((x, i) => pt(i, x.value / 100).join(',')).join(' ');
  const labels = xs.map((x, i) => { const [lx, ly] = pt(i, 1.2); const a = Math.cos(ang(i)); return `<text x="${lx}" y="${ly}" dy=".35em" text-anchor="${a > .3 ? 'start' : a < -.3 ? 'end' : 'middle'}" font-size="10.5" fill="currentColor" opacity=".75">${esc(x.label.length > 16 ? x.label.slice(0, 15) + '…' : x.label)}</text>`; }).join('');
  return `<svg class="viz-radar" viewBox="-56 0 ${size + 112} ${size}" width="100%" style="max-width:${size + 112}px" role="img" aria-label="${esc(xs.map(x => `${x.label} ${Math.round(x.value)}`).join(', '))}">${rings}${spokes}
<polygon points="${shape}" fill="${esc(color)}" fill-opacity=".22" stroke="${esc(color)}" stroke-width="2" stroke-linejoin="round"/>${xs.map((x, i) => `<circle cx="${pt(i, x.value / 100)[0]}" cy="${pt(i, x.value / 100)[1]}" r="3" fill="${esc(color)}"/>`).join('')}${labels}</svg>`;
}

// Yatay ilerleme çubukları (HTML): [{ label, value, max?, note? }]
export function meters(items, { color = '#B08433', unit = '%' } = {}) {
  const xs = (items || []).map(x => ({ ...x, value: num(x.value) })); const max = Math.max(1, ...xs.map(x => num(x.max) || x.value));
  return `<div class="viz-meters">${xs.map((x, i) => `<div class="vm"><span class="vm-l">${esc(x.label)}</span><span class="vm-t"><i style="width:${Math.min(100, r1(x.value / (num(x.max) || max) * 100))}%;background:${esc(x.color || (Array.isArray(color) ? color[i % color.length] : color))}"></i></span><b>${fmt(x.value)}${esc(unit)}</b></div>`).join('')}</div>`;
}

// Gün × saat ısı haritası: cells [{ d: 0..6 (Pzt=0), h: 0..23, v }]
const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
export function heat(cells, { hours = [8, 10, 12, 14, 16, 18, 20, 22] } = {}) {
  const m = new Map(); for (const c of cells || []) { const hb = hours.reduce((b, x) => (num(c.h) >= x ? x : b), hours[0]); const k = `${c.d}-${hb}`; m.set(k, (m.get(k) || 0) + num(c.v)); }
  const max = Math.max(1, ...m.values());
  return `<div class="viz-heat" role="table" aria-label="Gün ve saate göre etkileşim"><span></span>${hours.map(x => `<span class="vh-h">${String(x).padStart(2, '0')}</span>`).join('')}
${DAYS.map((d, di) => `<span class="vh-d">${d}</span>${hours.map(x => { const v = m.get(`${di}-${x}`) || 0; return `<i title="${d} ${String(x).padStart(2, '0')}:00 · ${fmt(v)}" style="background:rgba(176,132,51,${v ? r1(.15 + .85 * v / max) : .05})"></i>`; }).join('')}`).join('')}</div>`;
}

// Basit emoji eşlemesi: içerik sütunu / konu adından uygun simge
const EMO = [[/ürün|menü|koleksiyon|katalog/i, '🛍️'], [/ekip|kadro|çalışan|perde arkası|kulis/i, '👥'], [/ipucu|rehber|eğitim|bilgi|nasıl/i, '💡'], [/topluluk|müşteri|yorum|ugc|hikaye|hikâye/i, '💬'],
  [/kampanya|indirim|fırsat|satış/i, '🏷️'], [/etkinlik|davet|lansman/i, '🎉'], [/video|reels|reel/i, '🎬'], [/kahve|yemek|tarif|lezzet/i, '☕'], [/marka|değer|hikâyemiz|biz/i, '✨'], [/sezon|kış|yaz|bahar|bayram/i, '🗓️']];
export const emojiFor = (s, d = '📌') => (EMO.find(([re]) => re.test(String(s || ''))) || [, d])[1];
// Platform simgesi ve tanıma rengi (yalnız küçük vurgu olarak)
export const PLAT = { instagram: ['📸', '#C13584'], facebook: ['👍', '#1877F2'], tiktok: ['🎵', '#141A22'], linkedin: ['💼', '#0A66C2'], x: ['✖️', '#141A22'], youtube: ['▶️', '#C4302B'], gbp: ['📍', '#2F6B3A'], pinterest: ['📌', '#BD081C'] };
export const platEmo = (k) => (PLAT[k] || ['📱'])[0];
export const platColor = (k, i = 0) => (PLAT[k] || [, VIZ[i % VIZ.length]])[1];

// Saf (testli): paylaşım satırlarından günlük seri, platform dağılımı ve gün×saat hücreleri (İstanbul saati)
export function chartData(rows, days, now = Date.now()) {
  const step = days > 30 ? 7 : 1; const n = Math.ceil(days / step); const start = now - days * 86400e3;
  const series = Array.from({ length: n }, (_, i) => { const d = new Date(start + (i + 1) * step * 86400e3 + 3 * 3600e3); return { label: step === 1 ? String(d.getUTCDate()) : `${d.getUTCDate()}.${d.getUTCMonth() + 1}`, value: 0 }; });
  const plat = {}; const cells = [];
  for (const r of rows) { const t = new Date(r.published_at).getTime(); const e = engagementOf(r.metrics || {}).e; const i = Math.min(n - 1, Math.max(0, Math.floor((t - start) / (step * 86400e3))));
    series[i].value += e; plat[r.platform] = (plat[r.platform] || 0) + e; const l = new Date(t + 3 * 3600e3); cells.push({ d: (l.getUTCDay() + 6) % 7, h: l.getUTCHours(), v: e }); }
  return { series, plat, cells };
}
