// Arvela OS — görev kuralları (0.42). Saf hesap: veritabanı ve HTML bilmez, tests/gorev.test.mjs ile denenir.
// Saatler İstanbul'a göredir (sabit UTC+3). Tarihler 'YYYY-MM-DD', saatler 'HH:MM' metnidir.
import { t, lang } from './i18n.js';

export const ONCELIK = { acil: ['🔥', 'Acil'], yuksek: ['🔸', 'Yüksek'], normal: ['🔹', 'Normal'], dusuk: ['▫️', 'Düşük'] };
export const DURUM = { yapilacak: '📝', yapiliyor: '⚙️', incelemede: '👀', bitti: '✅' };
export const HATIRLAT = { '': 'Hatırlatma yok', 0: 'Tam zamanında', 15: '15 dakika önce', 60: '1 saat önce', 180: '3 saat önce', 1440: '1 gün önce', 2880: '2 gün önce' };
export const ERTELE = { '1s': '1 saat', '3s': '3 saat', '1g': 'Yarına', '3g': '3 gün', '1h': '1 hafta' };
const SAAT = 3600e3, GUN = 24 * SAAT;

export const istanbul = (now = Date.now()) => { const s = new Date(+new Date(now) + 3 * SAAT).toISOString(); return { d: s.slice(0, 10), h: s.slice(11, 16) }; };
export const gunEkle = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * GUN).toISOString().slice(0, 10);
export const gunFark = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / GUN);
export const tarihMi = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && gunEkle(v, 0) === v ? v : null;
export const saatMi = (v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : null;
// Görevin bitmesi gereken an; saat girilmediyse günün sonu.
export const an = (d, h) => d ? Date.parse(`${d}T${h || '23:59'}:00+03:00`) : null;

// Vade etiketi: { yaz, ton, grup }. grup listede hangi başlığın altına gireceğini söyler.
export function vade({ due_d, due_h, status }, now = Date.now()) {
  if (!due_d) return { yaz: 'Tarihsiz', ton: '', grup: 'tarihsiz' };
  const bugun = istanbul(now).d; const fark = gunFark(bugun, due_d); const sa = due_h ? ' ' + due_h : '';
  const tarih = new Date(due_d + 'T12:00:00Z').toLocaleDateString(lang() === 'en' ? 'en-GB' : 'tr-TR', { day: 'numeric', month: 'short', ...(due_d.slice(0, 4) === bugun.slice(0, 4) ? {} : { year: 'numeric' }), timeZone: 'UTC' });
  if (status === 'bitti') return { yaz: tarih + sa, ton: '', grup: 'bitti' };
  const gec = +new Date(now) - an(due_d, due_h);
  if (gec > 0) return { yaz: fark < 0 ? t`${-fark} gün gecikti` : gec < SAAT ? t`${Math.max(1, Math.round(gec / 60e3))} dk gecikti` : t`${Math.floor(gec / SAAT)} sa gecikti`, ton: 'bad', grup: 'gecikti' };
  if (fark === 0) return { yaz: t`Bugün${sa}`, ton: 'warn', grup: 'bugun' };
  if (fark === 1) return { yaz: t`Yarın${sa}`, ton: '', grup: 'yarin' };
  return { yaz: tarih + sa, ton: '', grup: fark <= 7 ? 'hafta' : 'sonra' };
}
export const GRUP = { gecikti: ['🚨', 'Gecikenler'], bugun: ['☀️', 'Bugün'], yarin: ['🌙', 'Yarın'], hafta: ['📅', 'Bu hafta'], sonra: ['🗓️', 'Sonra'], tarihsiz: ['📌', 'Tarihsiz'], bekler: ['🔒', 'Sırası gelmeyenler'], bitti: ['✅', 'Bitenler'] };
// Akış aşaması henüz açılmadıysa iş kişiyi beklemiyor demektir.
export const sirasiYok = (x) => x.stage_no != null && !x.ready_at && x.status !== 'bitti';
export const grupla = (rows, now = Date.now()) => { const g = {}; for (const x of rows) (g[sirasiYok(x) ? 'bekler' : vade(x, now).grup] ||= []).push(x); return Object.keys(GRUP).filter(k => g[k]).map(k => [k, g[k]]); };

export function hizliTarih(now = Date.now()) {
  const { d } = istanbul(now); const iki = istanbul(+new Date(now) + 2 * SAAT);
  return [['2 saat sonra', iki.d, iki.h], ['Gün sonu', d, '18:00'], ['Yarın 10:00', gunEkle(d, 1), '10:00'], ['3 gün sonra', gunEkle(d, 3), ''], ['Gelecek hafta', gunEkle(d, 7), '']];
}
// Erteleme: geciken iş geçmişten değil şimdiden ileri taşınır.
export function ertele({ due_d, due_h }, adim, now = Date.now()) {
  if (!ERTELE[adim]) return null;
  if (adim.endsWith('s')) { const x = istanbul(Math.max(+new Date(now), due_d && due_h ? an(due_d, due_h) : 0) + parseInt(adim, 10) * SAAT); return { d: x.d, h: x.h }; }
  const bugun = istanbul(now).d; const bas = due_d && due_d > bugun ? due_d : bugun;
  return { d: gunEkle(bas, { '1g': 1, '3g': 3, '1h': 7 }[adim]), h: due_h || null };
}
// Hatırlatma anı; vade yoksa ya da an geçtiyse kurulmaz.
export function hatirlatAn(d, h, dk, now = Date.now()) {
  if (dk === '' || dk == null || !Object.hasOwn(HATIRLAT, String(dk)) || !d) return null;
  const x = Date.parse(`${d}T${h || '09:00'}:00+03:00`) - Number(dk) * 60e3; return x > +new Date(now) ? new Date(x) : null;
}

// Görevin açıldığı sayfadan bağlanacağı kayıt. Yalnız bilinen adresler; ad ve yetki sunucuda çözülür.
const YOL = [[/^\/musteriler\/(\d+)(?:\/[a-z]+)?$/, 'musteri'], [/^\/satis\/(\d+)$/, 'aday'], [/^\/projeler\/(\d+)(?:\/[a-z]+)?$/, 'proje'], [/^\/teklifler\/(\d+)$/, 'teklif'], [/^\/faturalar\/(\d+)$/, 'fatura'], [/^\/paketler\/(\d+)$/, 'paket'], [/^\/onaylar\/(\d+)$/, 'karar'], [/^\/katalog\/(\d+)$/, 'katalog']];
export const SAYFA = { '/panel': 'Bugün', '/satis': 'Satış hattı', '/randevular': 'Görüşmeler', '/musteriler': 'Müşteriler', '/teklifler': 'Teklifler', '/projeler': 'Projeler', '/paketler': 'İş paketleri', '/siteler': 'Siteler', '/faturalar': 'Faturalar', '/odemeler': 'Freelancer ödemeleri', '/katalog': 'Katalog', '/otomasyonlar': 'Otomasyonlar', '/onaylar': 'Müşteri kararları', '/ekip': 'Ekip', '/ayarlar': 'Ayarlar' };
export function yoldanRef(yol) {
  const y = String(yol || '').split(/[?#]/)[0];
  for (const [re, tur] of YOL) { const m = re.exec(y); if (m) return { tur, id: Number(m[1]), url: y }; }
  return Object.hasOwn(SAYFA, y) ? { tur: 'sayfa', id: null, url: y } : null;
}
export const REF_AD = { musteri: ['👤', 'Müşteri'], aday: ['🔥', 'Aday'], proje: ['📁', 'Proje'], teklif: ['📄', 'Teklif'], fatura: ['💸', 'Fatura'], paket: ['📦', 'İş paketi'], karar: ['⏳', 'Karar'], katalog: ['📚', 'Katalog'], sayfa: ['🔗', 'Sayfa'] };
// Yalnız site içi adrese dönülür.
export const guvenliYol = (y, varsayilan = '/gorevler') => /^\/(?![/\\])[^\s\\]*$/.test(String(y || '')) ? String(y) : varsayilan;
export const etiketler = (v) => [...new Set(String(v || '').split(',').map(x => x.replace(/^#/, '').trim().slice(0, 24)).filter(Boolean))].slice(0, 8).join(', ');
export const maddeler = (v) => String(v || '').split(/\r?\n/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim().slice(0, 200)).filter(Boolean).slice(0, 40);

// Yetki: ekip bütün işleri düzenler; silme yönetici ile görevi açandadır. Freelancer yalnız sorumlu olduğu görevi görür.
export function yetki(u, x) {
  const ekip = u.role === 'admin' || u.role === 'staff'; const benim = x.assignee_id === u.id || !!x.ortak;
  return { gor: ekip || (u.role === 'freelancer' && benim), duzenle: ekip, sil: u.role === 'admin' || (ekip && (x.creator_id == null || x.creator_id === u.id)), gecmis: u.role === 'admin' };
}
// Ay takvimi: pazartesiden başlayan haftalar.
export function ayGunleri(ay) {
  const bas = ay + '-01'; const bosluk = (new Date(bas + 'T00:00:00Z').getUTCDay() + 6) % 7; const ilk = gunEkle(bas, -bosluk); const out = [];
  for (let i = 0; i < 42; i++) { const d = gunEkle(ilk, i); if (i && i % 7 === 0 && d.slice(0, 7) !== ay) break; out.push({ d, bu: d.slice(0, 7) === ay }); }
  return out;
}
export const ayKaydir = (ay, n) => { const [y, m] = ay.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
