// Arvela Social — menü yapısı (0.14 "Galeri"). Saf modül. Ana menü en çok 7 başlık; alt sayfalar başlığın içinde sekme olur.
// Hiçbir sayfa kaldırılmadı ve adresler değişmedi. Test: tests/social_nav.test.mjs
// Sekme: [yol, etiket, kim]; kim: all | agency (Arvela yöneticisi) | client (yönetici olmayan) | edit (onaylayıcı dışında herkes)
export const SECTIONS = [
  { k: 'bugun', t: 'Bugün', tabs: [['/', 'Bugün', 'all'], ['/baslangic', 'Yol haritası', 'all'], ['/ajans', 'Ajans merkezi', 'agency']] },
  { k: 'gorev', t: 'Görevler', tabs: [['/gorevler', 'Görevler', 'edit']] },
  { k: 'takvim', t: 'Takvim', tabs: [['/takvim', 'Takvim', 'all'], ['/gonderiler', 'Liste', 'all']] },
  { k: 'studyo', t: 'Stüdyo', tabs: [['/studyo', 'Taslaklar', 'edit'], ['/istem', 'Görsel üret', 'agency'], ['/planla', 'Aylık plan', 'client'], ['/medya', 'Fotoğraflar', 'all']] },
  { k: 'onay', t: 'Onay', tabs: [['/onaylar', 'Onay', 'all']] },
  { k: 'sonuc', t: 'Sonuçlar', tabs: [['/analitik', 'Sonuçlar', 'all'], ['/rapor', 'Aylık rapor', 'all']] },
  { k: 'marka', t: 'Marka', tabs: [['/markam', 'Marka duvarı', 'all'], ['/marka-kurulum', 'Kurulum', 'edit'], ['/dna', 'Marka DNA', 'agency'], ['/strateji', 'Strateji', 'agency'], ['/moodboard', 'Görsel tarz', 'agency'], ['/urunler', 'Ürünler', 'agency'], ['/kanallar', 'Sosyal hesaplar', 'all'], ['/markalar', 'Tüm markalar', 'all']] },
];
const can = (who, { admin, role }) => { const ap = role === 'approver'; return who === 'all' || (who === 'edit' && !ap) || (who === 'agency' && admin && !ap) || (who === 'client' && !admin && !ap); };
// Kişinin gördüğü menü: yetkisi olmayan sekmeler düşer, başlık ilk görünen sekmeye gider
export function menuFor(who) {
  return SECTIONS.map(s => ({ ...s, tabs: s.tabs.filter(t => can(t[2], who)) })).filter(s => s.tabs.length).map(s => ({ ...s, href: s.tabs[0][0] }));
}
// Etkin sayfanın başlığı; menüde olmayan sayfalar (ekip, paket, entegrasyon…) Ayarlar altındadır
export const sectionOf = (path) => path === '/ara' ? 'ara' : SECTIONS.find(s => s.tabs.some(t => t[0] === path))?.k || 'ayar';
