// Arvela Social — "Galeri" tasarımının ortak parçaları (0.14): gönderi kutuları, aşama göstergesi, tek "sıradaki adım" düğmesi.
// Saf modül (veritabanısız). Test: tests/social_nav.test.mjs
import { esc, fmtDateTime } from './lib.mjs';
import { transition } from './plans.mjs';
import { emojiFor } from './viz.mjs';

// Beş aşama: müşteriye gösterilen tek süreç. Veritabanındaki durumlar bunlara eşlenir.
export const PHASES = [['Fikir', '💡'], ['Üretim', '✍️'], ['Onay', '👀'], ['Yayın', '🚀'], ['Ölçüm', '📈']];
const AT = { fikir: 0, taslak: 1, duzeltme: 1, onay: 2, onaylandi: 3, paylasildi: 4 };
export const phaseOf = (st) => AT[st] ?? 0;
export const stateLabel = { fikir: 'Fikir', taslak: 'Hazırlanıyor', duzeltme: 'Düzeltme istendi', onay: 'Onay bekliyor', onaylandi: 'Zamanı bekliyor', paylasildi: 'Yayında', iptal: 'İptal' };
export const stateEmoji = (st) => st === 'duzeltme' ? '✏️' : st === 'iptal' ? '🚫' : PHASES[phaseOf(st)][1];
export const titleOf = (p, n = 60) => String(p.title || p.caption || 'Başlıksız').trim().slice(0, n);

export const pic = (p, { eager = false, src = (id) => `/medya/${id}${eager ? '' : '?k=1'}`, cls = 'ph' } = {}) => p.media_ids?.length
  ? `<img class="${cls}" src="${src(p.media_ids[0])}" alt="" draggable="false"${eager ? '' : ' loading="lazy"'} decoding="async">`
  : `<span class="${cls} idea" aria-hidden="true">${emojiFor(p.pillar || p.title, '💡')}</span>`;
// Fotoğraf kutusu: tıklayınca gönderi yandan açılır (betik yoksa gönderi sayfası açılır)
export const tile = (p, { cls = '', eager = false } = {}) => { const big = cls.includes('h2');
  return `<a class="gt ${cls}" href="/gonderi/${p.id}" data-panel>${pic(p, { eager })}<span class="gt-s">${stateEmoji(p.status)} ${stateLabel[p.status] || ''}</span><span class="gt-o">${big ? `<small>${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'}</small><b>${esc(titleOf(p))}</b>${p.caption ? `<span class="gt-c">${esc(String(p.caption).slice(0, 110))}</span>` : ''}` : `<b>${esc(titleOf(p, 48))}</b><small>${p.scheduled_at ? fmtDateTime(p.scheduled_at) : 'Tarihsiz'}</small>`}</span></a>`; };
export const phases = (p) => `<ol class="phases" aria-label="Aşama: ${PHASES[phaseOf(p.status)][0]}">${PHASES.map(([t], i) => `<li class="${i <= phaseOf(p.status) ? 'd' : ''}${i === phaseOf(p.status) ? ' c' : ''}"${i === phaseOf(p.status) ? ' aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`;

// Her gönderide tek ana düğme. { label, action } durum değiştirir; { label, href } eksik olan yere götürür; null: yapılacak iş yok
export function nextStep(p, role, lim) {
  const can = (a) => !transition(a, p, role, lim).error; const edit = `/gonderi/${p.id}`;
  if (['fikir', 'taslak', 'duzeltme'].includes(p.status)) {
    if (role === 'approver') return null;
    if (!String(p.caption || '').trim()) return { label: 'Metni yaz', href: `${edit}#metin` };
    if (!p.media_ids?.length) return { label: 'Görsel ekle', href: `${edit}#gorseller` };
    if (can('onaya')) return { label: 'Onaya gönder', action: 'onaya' };
  }
  if (can('onayla')) return { label: 'Onayla', action: 'onayla' };
  if (p.status === 'onaylandi' && p.publish_mode !== 'otomatik' && can('paylasildi')) return { label: 'Paylaş', href: `${edit}/paylas` };
  return null;
}
export const nextButton = (p, ctx, csrfHtml, back, cls = '') => { const n = nextStep(p, ctx.user.role, ctx.lim); if (!n) return '';
  return n.href ? `<a class="btn gold ${cls}" href="${n.href}">${n.label}</a>`
    : `<form method="post" action="/gonderi/${p.id}/durum">${csrfHtml}<input type="hidden" name="action" value="${n.action}"><input type="hidden" name="back" value="${esc(back)}"><button class="gold ${cls}">${n.label}</button></form>`; };

// İşlemden sonra yalnız bilinen sayfalara dönülür (açık yönlendirme yok)
export const safeBack = (v, def) => /^\/(?:takvim|studyo|onaylar|gonderiler)?(?:\?[\w=&.%-]{0,200})?$/.test(String(v || '')) ? String(v) : def;
export const withDone = (url, code) => `${url}${url.includes('?') ? '&' : '?'}tamam=${code}`;
const DONE = { onaya: 'Onaya gönderildi 👀', onayla: 'Onaylandı. Zamanı gelince yayına çıkar 🚀', onaylaElle: 'Onaylandı. Paylaşım saatinde hatırlatırız ⏰', duzeltme: 'Düzeltme isteği iletildi ✏️', taslak: 'Taslağa alındı', iptal: 'İptal edildi', paylasildi: 'Paylaşıldı olarak işaretlendi 🎉', kaydet: 'Kaydedildi ✓', yeniden: 'Paylaşım yeniden denenecek 🔁',
  gorevEklendi: 'Görev eklendi 📋', gorevBitti: 'Görev tamamlandı ✅', gorevDurum: 'Görevin durumu değişti', gorevSilindi: 'Görev silindi', ertelendi: 'Ertelendi ⏰', boyut: 'Görünüm boyutu değişti' };
export const doneCode = (action, p) => action === 'onayla' && p.publish_mode !== 'otomatik' ? 'onaylaElle' : action;
export const doneToast = (ctx) => { const k = ctx.url?.searchParams.get('tamam'); const m = k && Object.hasOwn(DONE, k) && DONE[k]; return m ? `<div class="toast" role="status">${m}</div>` : ''; };

export const greeting = (h) => h < 5 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar';
