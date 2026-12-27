// Arvela OS — tek dokunuşla WhatsApp hatırlatması (0.45).
// Mesajı kişi kendi WhatsApp'ından gönderir; sistem kendiliğinden mesaj atmaz. Düğme hazır metinle WhatsApp'ı açar
// ve kimin ne zaman hatırlattığını yazar ki aynı kişiye üst üste gidilmesin.
import { t } from './i18n.js';
import { waNumber } from './ext-today.js';

export async function migrateHatirlat({ q }) {
  await q('ALTER TABLE users ADD COLUMN IF NOT EXISTS telefon TEXT');
  await q(`CREATE TABLE IF NOT EXISTS wa_hatirlatma (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, tur TEXT NOT NULL, kayit_id INT NOT NULL, user_id INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q('CREATE INDEX IF NOT EXISTS wa_hatirlatma_kayit ON wa_hatirlatma(tur, kayit_id)');
}

// Hazır metinler. Adres yalnız alıcının açabileceği sayfadır.
export const METIN = {
  onay: (x, kok) => `Merhaba, "${x.title}" kararınızı bekliyor. ${x.portal ? `Portalınızdan bakabilirsiniz: ${kok}/portal/onaylar` : 'Müsait olduğunuzda dönüş yapabilir misiniz?'}`,
  fatura: (x, kok) => `Merhaba, ${x.title} numaralı faturanın vadesi geçti. ${x.portal ? `Ödeme bilgileri portalınızda: ${kok}/portal/faturalar` : 'Müsait olduğunuzda bakabilir misiniz?'}`,
  gorev: (x, kok) => `Merhaba ${String(x.ad || '').split(' ')[0]}, "${x.title}" ${x.gecti ? 'görevinin teslim tarihi geçti. Bakabilir misin?' : 'görevini hatırlatmak istedim.'} ${kok}/gorev/${x.id}`,
  puan: (x, kok) => `Merhaba, "${x.title}" işinizi teslim ettik. Nasıl bulduğunuzu 1 ile 5 arasında puanlar mısınız? ${x.portal ? `${kok}/portal` : 'Puanınızı bu mesaja yanıt olarak yazabilirsiniz.'}`,
  ozet: (x, kok) => `Merhaba, aylık özetiniz hazır. Neler yaptığımızı ve sırada ne olduğunu portalınızda görebilirsiniz: ${kok}/portal/ozet/${x.id}`,
};

export function registerHatirlat(d) {
  const { route, one, q, need, h, HttpError, int, redirect, STAFF, fmtDate, APP_URL } = d;
  const kok = (APP_URL || 'https://os.arveladigital.com').replace(/\/$/, '');
  const PORTAL = `EXISTS (SELECT 1 FROM users u WHERE u.client_id=c.id AND u.role='client' AND u.active) portal`;
  const SORGU = {
    onay: `SELECT a.id, a.title, c.phone, ${PORTAL} FROM approvals a JOIN clients c ON c.id=a.client_id WHERE a.id=$1 AND a.agency_id=$2 AND a.status='bekliyor'`,
    fatura: `SELECT i.id, i.number title, c.phone, ${PORTAL} FROM invoices i JOIN clients c ON c.id=i.client_id WHERE i.id=$1 AND i.agency_id=$2 AND i.status='gonderildi'`,
    puan: `SELECT p.id, p.name title, c.phone, ${PORTAL} FROM project_ratings r JOIN projects p ON p.id=r.project_id JOIN clients c ON c.id=p.client_id WHERE p.id=$1 AND p.agency_id=$2 AND r.puan IS NULL AND r.kapandi IS NULL`,
    ozet: `SELECT r.id, c.phone FROM client_reports r JOIN clients c ON c.id=r.client_id WHERE r.id=$1 AND r.agency_id=$2 AND r.yayin_at IS NOT NULL`,
  };
  const son = async (tur, id) => (await one('SELECT max(created_at) z FROM wa_hatirlatma WHERE tur=$1 AND kayit_id=$2', [tur, id]))?.z || null;
  async function ac(ctx, res, tur, x) {
    if (!x) throw new HttpError(404, 'Hatırlatılacak kayıt bulunamadı.');
    const no = waNumber(x.phone); if (!no) throw new HttpError(400, 'Bu kişinin kayıtlı ya da geçerli bir telefonu yok.');
    await q('INSERT INTO wa_hatirlatma (agency_id, tur, kayit_id, user_id) VALUES ($1,$2,$3,$4)', [ctx.user.agency_id, tur, x.id, ctx.user.id]);
    redirect(res, `https://wa.me/${no}?text=${encodeURIComponent(METIN[tur](x, kok))}`);
  }
  for (const tur of Object.keys(SORGU)) route('GET', `/hatirlat/${tur}/:id`, async (ctx, res, p) => {
    need(ctx, ...(tur === 'fatura' ? ['admin'] : STAFF)); await ac(ctx, res, tur, await one(SORGU[tur], [int(p.id), ctx.user.agency_id]));
  });
  // Görev: yalnız o görevin sorumlusuna.
  route('GET', '/hatirlat/gorev/:id/:kisi', async (ctx, res, p) => {
    need(ctx, ...STAFF);
    await ac(ctx, res, 'gorev', await one(`SELECT t.id, t.title, u.name ad, u.telefon phone, t.due_date < (now() AT TIME ZONE 'Europe/Istanbul')::date gecti FROM tasks t JOIN users u ON u.id=$3 AND u.agency_id=t.agency_id AND u.active
      WHERE t.id=$1 AND t.agency_id=$2 AND t.status<>'bitti' AND (t.assignee_id=u.id OR EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=u.id AND x.rol='sorumlu'))`, [int(p.id), ctx.user.agency_id, int(p.kisi)]));
  });
  const baglanti = (yol, ad) => `<a class="btn ghost" href="/hatirlat/${yol}" target="_blank" rel="noopener">💬 ${ad}</a>`;
  const sonYaz = (z) => z ? `<span class="muted">${h(t`Son hatırlatma ${fmtDate(z)}`)}</span>` : '';

  // Müşteriye hatırlatma düğmesi (karar ve puan sayfaları).
  async function musteriye(ctx, tur, id, ad = "WhatsApp'tan hatırlat") {
    const x = await one(SORGU[tur], [id, ctx.user.agency_id]);
    return x && waNumber(x.phone) ? `${baglanti(`${tur}/${id}`, ad)} ${sonYaz(await son(tur, id))}` : '';
  }
  // Görev sayfasında sorumlu başına bir düğme (kendine değil).
  async function goreve(ctx, x) {
    if (x.status === 'bitti') return ''; const l = [];
    for (const k of x.kisiler.filter(k => k.id !== ctx.user.id)) { const u = await one('SELECT telefon FROM users WHERE id=$1 AND agency_id=$2', [k.id, ctx.user.agency_id]); if (waNumber(u?.telefon)) l.push(baglanti(`gorev/${x.id}/${k.id}`, h(t`${k.ad.split(' ')[0]}: WhatsApp'tan hatırlat`))); }
    return l.length ? `${l.join('')} ${sonYaz(await son('gorev', x.id))}` : '';
  }
  return { musteriye, goreve };
}
