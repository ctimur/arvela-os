// Arvela OS — portalda müşterinin kendi logosu ve kapak fotoğrafı (0.44).
// Görseller veritabanında durur; yalnız o müşteri ve ajans ekibi görür. SVG kabul edilmez (içinde betik taşıyabilir).
import crypto from 'node:crypto';

const TUR = { logo: { ad: 'Logo', mb: 1, aciklama: 'Portalın üstünde, karşılama yazısının yanında, beyaz zemin üzerinde görünür. Zemini saydam bir PNG en iyi sonucu verir.' },
  kapak: { ad: 'Kapak fotoğrafı', mb: 4, aciklama: 'Portalın arka planında görünür. Yatay ve en az 1600 piksel geniş bir fotoğraf seçin; yazılar okunsun diye üzeri karartılır.' } };
export const MARKA_CSS = `
.mk-logo{display:inline-grid;place-items:center;background:#fff;border-radius:14px;padding:10px 14px;max-width:220px;margin:0 0 18px;box-shadow:0 6px 24px rgba(11,13,18,.18)}.mk-logo img{display:block;max-width:100%;max-height:52px;width:auto;height:auto;object-fit:contain}
.mk-ust{display:flex;flex-direction:column;align-items:flex-start}.mk-ust.kapakli{position:relative;isolation:isolate;overflow:hidden;border-radius:18px;padding:28px;min-height:220px;justify-content:flex-end;color:#fff;background:#0B0D12}.mk-ust.kapakli>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;filter:brightness(.45)}.mk-ust.kapakli h1,.mk-ust.kapakli .eyebrow,.mk-ust.kapakli a{color:#fff}
.mk-on{border:1px solid var(--line);border-radius:14px;overflow:hidden;background:#fff;display:grid;place-items:center;min-height:96px;padding:14px;max-width:560px}.mk-on img{display:block;max-width:100%;max-height:220px}.mk-on.kapak{padding:0}.mk-on.kapak img{width:100%;height:200px;object-fit:cover}
.u-sky.ozel img{filter:brightness(.6)}
`;

export async function migrateMarka({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS client_images (client_id INT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, tur TEXT NOT NULL CHECK (tur IN ('logo','kapak')), agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    mime TEXT NOT NULL, size INT NOT NULL, data BYTEA NOT NULL, ozet TEXT NOT NULL, user_id INT REFERENCES users(id) ON DELETE SET NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (client_id, tur))`);
}

// Dosya türü adından değil içeriğinden belirlenir.
export function gorselTuru(b) {
  if (!b || b.length < 12) return null;
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
export function gorselKontrol(tur, f) {
  if (!Object.hasOwn(TUR, String(tur))) return { error: 'Geçersiz görsel alanı.' };
  if (!f?.data?.length) return { error: 'Bir görsel seçin.' };
  const mime = gorselTuru(f.data); if (!mime) return { error: 'Yalnız PNG, JPG ya da WebP görsel yükleyebilirsiniz.' };
  if (f.data.length > TUR[tur].mb * 1024 * 1024) return { error: `Görsel çok büyük: ${TUR[tur].ad.toLocaleLowerCase('tr')} en çok ${TUR[tur].mb} MB olabilir.` };
  return { mime, data: f.data, ozet: crypto.createHash('sha256').update(f.data).digest('hex').slice(0, 12) };
}

export function registerMarka(d) {
  const { route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, STAFF, audit } = d;
  const oku = async (cid) => Object.fromEntries((await all('SELECT tur, ozet FROM client_images WHERE client_id=$1', [cid])).map(x => [x.tur, `/musteri-gorsel/${cid}/${x.tur}?v=${x.ozet}`]));
  const musteri = async (ctx, id) => { const c = await one('SELECT id, name FROM clients WHERE id=$1 AND agency_id=$2', [id, ctx.user.agency_id]); if (!c) throw new HttpError(404, 'Müşteri bulunamadı.'); return c; };

  async function sayfa(ctx, res, c, yol, crumb, aktif) {
    const g = await oku(c.id); const f = csrfField(ctx);
    const kutu = (tur) => { const x = TUR[tur]; return `<section class="card"><h2>${x.ad}</h2><p class="muted" style="margin:0">${x.aciklama}</p>${g[tur] ? `<div class="mk-on ${tur}"><img src="${g[tur]}" alt="${tur === 'logo' ? 'Yüklü logo' : 'Yüklü kapak fotoğrafı'}"></div>` : ''}
<form class="stack" method="post" action="${yol}" enctype="multipart/form-data">${f}<input type="hidden" name="tur" value="${tur}"><label>${`PNG, JPG ya da WebP (en çok ${x.mb} MB)`}<input type="file" name="gorsel" accept="image/png,image/jpeg,image/webp" required></label><div class="row"><button class="gold">${g[tur] ? 'Değiştir' : 'Yükle'}</button>${g[tur] ? '<button class="ghost" name="sil" value="1" formnovalidate>Kaldır</button>' : ''}</div></form></section>`; };
    send(res, 200, layout(ctx, 'Logo ve kapak', `${crumb}<div class="page-head"><div><h1>Logo ve kapak</h1><p class="muted lead">${ctx.user.role === 'client' ? 'Portalınız kendi markanızla açılsın.' : 'Müşterinin portalında görünür. Müşteri de kendi portalından değiştirebilir.'}</p></div></div>${kutu('logo')}${kutu('kapak')}`, aktif));
  }
  async function kaydet(ctx, c) {
    const tur = ctx.body.tur; if (!Object.hasOwn(TUR, String(tur))) throw new HttpError(400, 'Geçersiz görsel alanı.');
    if (ctx.body.sil === '1') await q('DELETE FROM client_images WHERE client_id=$1 AND tur=$2', [c.id, tur]);
    else {
      const g = gorselKontrol(tur, (ctx.files || []).find(x => x.field === 'gorsel')); if (g.error) throw new HttpError(400, g.error);
      await q(`INSERT INTO client_images (client_id, tur, agency_id, mime, size, data, ozet, user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (client_id, tur) DO UPDATE SET mime=EXCLUDED.mime, size=EXCLUDED.size, data=EXCLUDED.data, ozet=EXCLUDED.ozet, user_id=EXCLUDED.user_id, updated_at=now()`, [c.id, tur, ctx.user.agency_id, g.mime, g.data.length, g.data, g.ozet, ctx.user.id]);
    }
    await audit(ctx, 'client.image', { client: c.id, tur, sil: ctx.body.sil === '1' || undefined });
  }

  route('GET', '/portal/gorunum', async (ctx, res) => { need(ctx, 'client'); await sayfa(ctx, res, await musteri(ctx, ctx.user.client_id), '/portal/gorunum', '<nav class="crumb"><a href="/portal">Portalım</a></nav>', '/portal'); });
  route('POST', '/portal/gorunum', async (ctx, res) => { need(ctx, 'client'); await kaydet(ctx, await musteri(ctx, ctx.user.client_id)); redirect(res, '/portal/gorunum'); });
  route('GET', '/musteriler/:id/gorunum', async (ctx, res, p) => { need(ctx, ...STAFF); const c = await musteri(ctx, int(p.id)); await sayfa(ctx, res, c, `/musteriler/${c.id}/gorunum`, `<nav class="crumb"><a href="/musteriler/${c.id}">${h(c.name)}</a></nav>`, '/musteriler'); });
  route('POST', '/musteriler/:id/gorunum', async (ctx, res, p) => { need(ctx, ...STAFF); const c = await musteri(ctx, int(p.id)); await kaydet(ctx, c); redirect(res, `/musteriler/${c.id}/gorunum`); });

  for (const tur of Object.keys(TUR)) route('GET', `/musteri-gorsel/:id/${tur}`, async (ctx, res, p) => {
    need(ctx, ...STAFF, 'client'); const id = int(p.id);
    const g = ctx.user.role === 'client' && id !== ctx.user.client_id ? null : await one('SELECT mime, data FROM client_images WHERE client_id=$1 AND tur=$2 AND agency_id=$3', [id, tur, ctx.user.agency_id]);
    if (!g) throw new HttpError(404, 'Görsel bulunamadı.');
    res.writeHead(200, { 'Content-Type': g.mime, 'Content-Length': g.data.length, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Cache-Control': 'private, max-age=604800' }); res.end(g.data);
  });

  const logo = (ctx) => ctx.marka?.logo ? `<span class="mk-logo"><img src="${ctx.marka.logo}" alt="${h(ctx.markaAd || '')}"></span>` : '';
  return { oku, logo };
}
