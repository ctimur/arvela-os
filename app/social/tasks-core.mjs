// Arvela Social — görevler (0.15): durumlar, tarih etiketleri, sekmeler, sayfaya bağlama. Saf modül. Test: tests/social_tasks.test.mjs
// Alan adları ve etiketler Türev Hub, Türev Performans ve Arvela OS görevleriyle aynıdır.
import { clip, dayKey, fmtDate, fmtDateTime, fmtTime, nn } from './lib.mjs';
import { GUIDES, guideKey } from './guide.mjs';

export const STATUS = { yapilacak: ['Yapılacak', '📝'], yapiliyor: ['Devam ediyor', '⚙️'], bekliyor: ['Beklemede', '⏳'], bitti: ['Tamamlandı', '✅'], iptal: ['Vazgeçildi', '✖️'] };
export const OPEN = ['yapilacak', 'yapiliyor', 'bekliyor'];
export const PRIO = { dusuk: ['Düşük', '▫️'], normal: ['Normal', '🔹'], yuksek: ['Yüksek', '🔸'], acil: ['Acil', '🔥'] };
export const isOpen = (t) => OPEN.includes(t.status);
export const FILES = { count: 5, mb: 10, totalMb: 300 };

// Son tarih etiketi: [metin, ton]; ton: '' | red | gold
export function dueInfo(t, now = new Date()) {
  if (!t.due_at) return ['Tarih yok', '']; const d = new Date(t.due_at);
  if (!isOpen(t)) return [fmtDate(d), ''];
  const min = Math.floor((now - d) / 60e3);
  if (min >= 0) return [min < 60 ? `${Math.max(1, min)} dk gecikti` : min < 1440 ? `${Math.floor(min / 60)} sa gecikti` : `${Math.floor(min / 1440)} gün gecikti`, 'red'];
  const days = Math.round((Date.parse(dayKey(d)) - Date.parse(dayKey(now))) / 864e5);
  if (days === 0) return [`Bugün ${fmtTime(d)}`, 'gold']; if (days === 1) return [`Yarın ${fmtTime(d)}`, ''];
  return [days <= 7 ? `${days} gün kaldı` : fmtDateTime(d), ''];
}

// Kontrol listesi: her satır bir adım
export const parseSteps = (txt) => String(txt || '').split(/\r?\n/).map(s => nn(s)).filter(Boolean).slice(0, 40).map(t => ({ t: clip(t, 200), d: 0 }));

// Sekmeler: [ad, kime]; kime: all | team (birden çok kişi) | owner. SQL koşulu: $1 çalışma alanı, $2 kişi
export const TABS = {
  bana: ['Bana atanan', 'team', `t.status = ANY($3) AND EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$2 AND x.role='sorumlu')`, 'Sorumlusu olduğunuz açık görevler.'],
  hepsi: ['Tüm açıklar', 'all', 't.status = ANY($3)', 'Görebildiğiniz bütün açık görevler.'],
  verdigim: ['Benim verdiğim', 'team', `t.status = ANY($3) AND t.created_by=$2 AND EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id<>$2 AND x.role='sorumlu')`, 'Başkasına verdiğiniz, henüz bitmemiş görevler.'],
  geciken: ['Geciken', 'all', 't.status = ANY($3) AND t.due_at < now()', 'Son tarihi geçmiş açık görevler.'],
  bugun: ['Bugün', 'all', `t.status = ANY($3) AND (t.due_at AT TIME ZONE 'Europe/Istanbul')::date = (now() AT TIME ZONE 'Europe/Istanbul')::date`, 'Bugün bitmesi gerekenler.'],
  hafta: ['7 gün', 'all', `t.status = ANY($3) AND t.due_at >= now() AND t.due_at < now() + interval '7 days'`, 'Önümüzdeki yedi günde bitmesi gerekenler.'],
  tamam: ['Tamamlanan', 'all', 't.status <> ALL($3)', 'Bitirilen ve vazgeçilen görevler, en yenisi üstte.'],
  gecmis: ['Geçmiş', 'owner', '', 'Kim, neyi, ne zaman değiştirdi. Yalnız hesap sahibi görür.'],
};
export const tabsFor = ({ owner, team }) => Object.entries(TABS).filter(([, t]) => t[1] === 'all' || (t[1] === 'team' && team) || (t[1] === 'owner' && owner));

// Hesap sahibi hepsini, editör yalnız kendisine atanan, verdiği ya da izlediği görevi görür. $1 çalışma alanı, $2 kişi
export const scopeSql = (owner) => `t.workspace_id=$1${owner ? ' AND $2::int IS NOT NULL' : ' AND (t.created_by=$2 OR EXISTS (SELECT 1 FROM task_people s WHERE s.task_id=t.id AND s.user_id=$2))'}`;
// İzleyen yalnız yorum yazar; düzenleme sahip, oluşturan ve sorumludadır. Silme sahip ve oluşturandadır.
export const canEdit = (t, u) => u.role === 'owner' || t.created_by === u.id || (t.people || []).some(p => p.id === u.id && p.role === 'sorumlu');
export const canDelete = (t, u) => u.role === 'owner' || t.created_by === u.id;

// İşlemden sonra dönülecek sayfa: yalnız rehberi olan uygulama sayfaları (açık yönlendirme yok)
export function pageBack(v, def = '/gorevler') {
  const s = String(v || ''); if (!/^\/(?!\/)[\w/-]*(?:\?[\w=&.%+-]{0,300})?$/.test(s)) return def;
  return guideKey(s.split('?')[0]) ? s : def;
}
// Görevin eklendiği sayfa adresten sunucuda tanınır: { type, id, path }; bağlanacak bir şey yoksa null
export function refOf(back) {
  const path = pageBack(back, '').split('?')[0].replace(/\/+$/, ''); if (!path || /^\/(gorev|gorevler|ayarlar|hesabim)(\/|$)/.test(path)) return null;
  const m = /^\/(gonderi|markalar)\/(\d+)/.exec(path); if (m) return { type: m[1] === 'gonderi' ? 'gonderi' : 'marka', id: Number(m[2]), path: `/${m[1]}/${m[2]}` };
  return /\/\d+|\/yeni$/.test(path) ? null : { type: 'sayfa', id: null, path };
}
export const pageLabel = (path) => GUIDES[guideKey(path)]?.t || 'Sayfa';
export const REF_ICON = { gonderi: '🖼️', marka: '🏷️', sayfa: '📌' };

// Erteleme: gelecekteyse son tarihten, geçmişse şimdiden başlar
export const snoozed = (due, hours, now = new Date()) => new Date(Math.max(now.getTime(), due ? new Date(due).getTime() : 0) + Math.min(720, Math.max(1, Number(hours) || 24)) * 3600e3);
// Takvimde güne bırakma: saat korunur, yoksa 18:00
export const moveDay = (due, day) => /^\d{4}-\d{2}-\d{2}$/.test(String(day || '')) && !Number.isNaN(Date.parse(day)) ? new Date(`${day}T${due ? fmtTime(due) : '18:00'}:00+03:00`) : null;

const FIELD = { title: 'Başlık', notes: 'Not', priority: 'Öncelik', due_at: 'Son tarih', remind_at: 'Hatırlatma', brand_id: 'Marka' };
const val = (f, v) => v == null || v === '' ? '—' : f === 'priority' ? PRIO[v]?.[0] || v : f === 'due_at' || f === 'remind_at' ? fmtDateTime(v) : clip(v, 400);
// Değişen alanlar: [[alan adı, eski, yeni]]
export const changes = (a, b) => Object.keys(FIELD).filter(k => k in b && (k.endsWith('_at') ? (a[k] ? +new Date(a[k]) : 0) !== (b[k] ? +new Date(b[k]) : 0) : String(a[k] ?? '') !== String(b[k] ?? ''))).map(k => [FIELD[k], val(k, a[k]), val(k, b[k])]);
