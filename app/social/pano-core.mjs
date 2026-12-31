// Arvela Social — çoklu marka panosu ve arama (0.18). Saf modül (veritabanısız). Test: tests/social_pano.test.mjs
import { menuFor } from './nav.mjs';
import { settingsFor } from './guide.mjs';

const n = (x) => Number(x || 0);
// Bir markada sırayla neye bakılmalı? İlk madde en acil olandır ve kartın tek ana düğmesini belirler.
// [anahtar, aciliyet (0 en acil), metin, düğme, yol]
const RULES = [
  ['hata', 0, (r) => `${n(r.hata)} gönderi paylaşılamadı`, 'Nedenini gör', '/'],
  ['kopuk', 0, (r) => `${n(r.kopuk)} hesabın bağlantısı koptu`, 'Yeniden bağla', '/kanallar'],
  ['geciken', 1, (r) => `${n(r.geciken)} gönderinin saati geçti`, 'Gecikenlere bak', '/'],
  ['kurulum', 1, () => 'Kurulum eksik', 'Kurulumu bitir', '/marka-kurulum'],
  ['duzeltme', 2, (r) => `${n(r.duzeltme)} düzeltme isteği`, 'Düzelt', '/studyo'],
  ['onay', 2, (r) => `${n(r.onay)} gönderi onay bekliyor`, 'Onaya bak', '/onaylar'],
  ['gorselsiz', 3, (r) => `${n(r.gorselsiz)} gönderinin görseli yok`, 'Görsel ekle', '/studyo'],
  ['bos', 3, () => 'Önümüzdeki 14 gün boş', 'Gönderi hazırla', '/studyo'],
];
export function health(r, role = 'owner') {
  const on = { hata: n(r.hata), kopuk: n(r.kopuk), geciken: n(r.geciken), kurulum: !r.hazir, duzeltme: n(r.duzeltme), onay: n(r.onay), gorselsiz: n(r.gorselsiz), bos: r.hazir && !(r.gunler || []).length };
  const issues = RULES.filter(([k]) => on[k] && (role !== 'approver' || k === 'onay')).map(([k, level, t, label, to]) => ({ k, level, t: t(r), label, to })); // onaylayıcı yalnız onay işini görür
  return { issues, level: issues.length ? issues[0].level : 9, action: issues[0] ? { label: issues[0].label, to: issues[0].to } : { label: 'Takvimi aç', to: '/takvim' } };
}
export const byUrgency = (a, b) => a.h.level - b.h.level || b.h.issues.length - a.h.issues.length || a.r.id - b.r.id;
// Marka değiştirirken gidilebilecek sayfalar (açık yönlendirme yok)
export const BRAND_TO = new Set([...RULES.map(r => r[4]), '/takvim']);

// Türkçe harf farkı aramayı bozmasın: "ISITICI", "ısıtıcı", "isitici" aynı sayılır. SQL karşılığı FOLD_SQL.
const FROM = 'ÇĞİIÖŞÜçğıöşüÂÎÛâîû', TO = 'cgiiosucgiosuaiuaiu';
export const fold = (s) => [...String(s ?? '')].map(c => { const i = FROM.indexOf(c); return i < 0 ? c : TO[i]; }).join('').toLowerCase();
export const FOLD_SQL = (col) => `lower(translate(coalesce(${col},''),'${FROM}','${TO}'))`;
export const likeOf = (s) => '%' + fold(s).replace(/[\\%_]/g, '\\$&') + '%';

// Aranabilir sayfalar: kişinin menüsü + ayarlar + sık yapılan işler
export function pagesFor({ admin = false, role = 'owner' } = {}) {
  const rows = [...(role === 'approver' ? [] : [['/gonderi/yeni', 'Yeni gönderi', 'Gönderi ekle'], ['/gorev/yeni', 'Yeni görev', 'Görev ekle']]),
    ...menuFor({ admin, role }).flatMap(s => s.tabs.map(([h, t]) => [h, t, s.t])),
    ...settingsFor({ admin, owner: role === 'owner' }).flatMap(([g, it]) => it.map(([h, , t, d]) => [h, t, `${g}. ${d}`])), ['/ayarlar', 'Ayarlar', '']];
  const seen = new Set(); return rows.filter(r => !seen.has(r[0]) && seen.add(r[0])).map(([h, t, d]) => [h, t, d === t ? '' : d]);
}
export function findPages(term, who) { const t = fold(term).trim(); if (!t) return [];
  return pagesFor(who).map(r => ({ r, at: fold(r[1]).indexOf(t), d: fold(r[2]).includes(t) })).filter(x => x.at >= 0 || x.d).sort((a, b) => (a.at < 0) - (b.at < 0) || a.at - b.at).slice(0, 6).map(x => x.r); }
