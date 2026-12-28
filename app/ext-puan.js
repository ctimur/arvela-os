// Arvela OS — iş tesliminde memnuniyet puanı (0.44).
// Proje "Tamamlandı" olunca müşteriden bir kez 1-5 puan istenir; portalda ya da giriş yapmadan karar bağlantısında verir.
// Müşteriye kendiliğinden e-posta gitmez. Verilen puan sonradan değiştirilemez.
import { t } from './i18n.js';

export const PUANLAR = [[1, '😞', 'Kötü'], [2, '😕', 'Zayıf'], [3, '🙂', 'İyi'], [4, '😀', 'Çok iyi'], [5, '🤩', 'Harika']];
export const PUAN_CSS = `
.pn{border:0;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;min-width:0;max-width:560px}.pn legend{padding:0 0 8px}
.pn label{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:76px;padding:8px 2px;border:1px solid var(--line);border-radius:14px;cursor:pointer;text-align:center;font-size:13px;line-height:1.2;position:relative;transition:border-color .15s,transform .15s}
.pn label>span{font-size:26px;line-height:1.1}.pn input{position:absolute;inset:0;width:100%;height:100%;min-height:0;margin:0;opacity:0;cursor:pointer}
.pn label:hover{border-color:var(--champ)}.pn label:has(:checked){border-color:var(--gold);box-shadow:inset 0 0 0 1px var(--gold);font-weight:600}.pn label:has(:checked)>span{transform:scale(1.12)}.pn label:has(:focus-visible){outline:2px solid var(--gold);outline-offset:2px}
@media (prefers-reduced-motion:reduce){.pn label{transition:none}}
`;

export async function migratePuan({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS project_ratings (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, project_id INT NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,
    puan INT CHECK (puan BETWEEN 1 AND 5), yorum TEXT, yol TEXT, veren TEXT, istendi TIMESTAMPTZ NOT NULL DEFAULT now(), kapandi TIMESTAMPTZ, verildi TIMESTAMPTZ)`);
}

// Form → { gec } | { puan, yorum } | { error }
export function puanOku(b = {}) {
  if (b.gec === '1') return { gec: true };
  const puan = /^[1-5]$/.test(String(b.puan ?? '')) ? Number(b.puan) : 0;
  return puan ? { puan, yorum: String(b.yorum || '').trim().slice(0, 1000) || null } : { error: 'Bir puan seçin.' };
}
const yuz = (n) => PUANLAR[n - 1]?.[1] || '';

export function registerPuan(d) {
  const { route, one, q, need, h, csrfField, HttpError, int, redirect, STAFF, audit, fmtDate, VIA } = d;

  // Proje tamamlanınca bir kez istenir; daha önce istenmişse dokunulmaz.
  const iste = (p) => q('INSERT INTO project_ratings (agency_id, project_id) VALUES ($1,$2) ON CONFLICT (project_id) DO NOTHING', [p.agency_id, p.id]);
  // Müşteriden beklenen puan (varsa en yenisi).
  const bekleyen = (cid) => one(`SELECT r.id, p.name FROM project_ratings r JOIN projects p ON p.id=r.project_id WHERE p.client_id=$1 AND p.status='tamamlandi' AND r.puan IS NULL AND r.kapandi IS NULL ORDER BY r.istendi DESC LIMIT 1`, [cid]);

  async function form(cid, action, hidden, sec = 0) {
    const r = await bekleyen(cid); if (!r) return '';
    return `<section class="card" id="puan"><h2>İşiniz teslim edildi 🎉</h2><p class="muted" style="margin:0">${h(t`${r.name} nasıldı?`)}</p>
<form class="stack" method="post" action="${action}/${r.id}">${hidden}<fieldset class="pn"><legend>Puanınız</legend>${PUANLAR.map(([n, e, ad]) => `<label><input type="radio" name="puan" value="${n}" required${n === sec ? ' checked autofocus' : ''}><span aria-hidden="true">${e}</span><b>${n}</b>${ad}</label>`).join('')}</fieldset>
<label>Neyi iyi yaptık, neyi daha iyi yapabilirdik? (isteğe bağlı)<textarea name="yorum" rows="2" maxlength="1000"></textarea></label>
<div class="row"><button class="gold">Puanı gönder</button><button class="ghost" name="gec" value="1" formnovalidate>Şimdi değil</button></div></form></section>`;
  }

  // Yalnız açık istek puanlanır: verilmiş, geri çekilmiş ya da projesi yeniden açılmışsa 409.
  // Portal ve karar bağlantısı ortak: puanı yazar, müşteri geçmişine ve kayda işler.
  async function ver(ctx, id, cid, b, yol, veren) {
    const r = await one(`SELECT r.id, r.project_id, p.name FROM project_ratings r JOIN projects p ON p.id=r.project_id WHERE r.id=$1 AND p.client_id=$2 AND r.agency_id=$3`, [id, cid, ctx.user.agency_id]);
    if (!r) throw new HttpError(404, 'İstek bulunamadı.');
    const x = puanOku(b); if (x.error) throw new HttpError(400, x.error);
    if (x.gec) { await q('UPDATE project_ratings SET kapandi=now() WHERE id=$1 AND puan IS NULL AND kapandi IS NULL', [r.id]); return x; }
    const ok = await one(`UPDATE project_ratings SET puan=$1, yorum=$2, yol=$3, veren=$4, verildi=now() WHERE id=$5 AND puan IS NULL AND kapandi IS NULL AND EXISTS (SELECT 1 FROM projects p WHERE p.id=project_id AND p.status='tamamlandi') RETURNING id`, [x.puan, x.yorum, yol, veren || null, r.id]);
    if (!ok) throw new HttpError(409, 'Bu puan isteği artık açık değil.');
    await q('INSERT INTO client_notes (client_id, user_id, kind, body) VALUES ($1,NULL,$2,$3)', [cid, 'puan', `${r.name}: ${x.puan}/5${x.yorum ? ` · ${x.yorum}` : ''}`.slice(0, 4000)]);
    await audit(ctx, 'rating.give', { id: r.project_id, puan: x.puan, via: yol });
    return x;
  }

  route('POST', '/portal/puan/:id', async (ctx, res, p) => {
    need(ctx, 'client'); await ver(ctx, int(p.id), ctx.user.client_id, ctx.body, 'portal', ctx.user.name); redirect(res, '/portal');
  });

  // Ekip: puan iste, yeniden iste ya da isteği geri çek.
  route('POST', '/projeler/:id/puan', async (ctx, res, p) => {
    need(ctx, ...STAFF); const pr = await one('SELECT id, agency_id, status FROM projects WHERE id=$1 AND agency_id=$2', [int(p.id), ctx.user.agency_id]); if (!pr) throw new HttpError(404, 'Proje bulunamadı.');
    if (ctx.body.cek === '1') { await q('UPDATE project_ratings SET kapandi=now() WHERE project_id=$1 AND puan IS NULL', [pr.id]); await audit(ctx, 'rating.withdraw', { id: pr.id }); }
    else {
      if (pr.status !== 'tamamlandi') throw new HttpError(400, 'Puan, proje tamamlanınca istenir.');
      await q('INSERT INTO project_ratings (agency_id, project_id) VALUES ($1,$2) ON CONFLICT (project_id) DO UPDATE SET kapandi=NULL, istendi=now() WHERE project_ratings.puan IS NULL', [pr.agency_id, pr.id]); await audit(ctx, 'rating.request', { id: pr.id });
    }
    redirect(res, `/projeler/${pr.id}#memnuniyet`);
  });

  // Proje sayfasındaki kutu.
  async function projeKutusu(ctx, p) {
    const r = await one('SELECT * FROM project_ratings WHERE project_id=$1', [p.id]); if (!r && p.status !== 'tamamlandi') return '';
    const dugme = (ad, cek) => `<form method="post" action="/projeler/${p.id}/puan">${csrfField(ctx)}<button class="ghost"${cek ? ' name="cek" value="1"' : ''}>${ad}</button></form>`;
    const ic = r?.puan ? `<p style="margin:0"><span aria-hidden="true">${yuz(r.puan)}</span> <strong>${r.puan}/5</strong> <span class="muted">· ${fmtDate(r.verildi)} · ${h(VIA[r.yol] || r.yol || '')}</span></p>${r.yorum ? `<p style="white-space:pre-wrap;margin:0">${h(r.yorum)}</p>` : ''}`
      : p.status !== 'tamamlandi' ? '<p class="muted" style="margin:0">Puan, proje tamamlanınca istenir.</p>'
        : r && !r.kapandi ? `<p class="muted" style="margin:0">Puan bekleniyor. Müşteri portala girince ya da <a href="/musteriler/${p.client_id}/karar">karar bağlantısını</a> açınca görür; kendiliğinden e-posta gitmez.</p>${d.hatirlat ? `<p style="margin:0">${await d.hatirlat.musteriye(ctx, 'puan', p.id)}</p>` : ''}${dugme('İsteği geri çek', true)}`
          : `<p class="muted" style="margin:0">${r ? 'Müşteri puan vermeden geçti ya da istek geri çekildi.' : 'Bu proje için puan istenmedi.'}</p>${dugme(r ? 'Yeniden iste' : 'Müşteriden puan iste')}`;
    return `<section id="memnuniyet"><h2>Memnuniyet puanı</h2><div class="stack">${ic}</div></section>`;
  }
  const ortalama = async (cid) => { const r = await one('SELECT avg(r.puan)::float o, count(r.puan)::int n FROM project_ratings r JOIN projects p ON p.id=r.project_id WHERE p.client_id=$1', [cid]); return r?.n ? { o: Math.round(r.o * 10) / 10, n: r.n } : null; };

  return { iste, bekleyen, form, ver, projeKutusu, ortalama };
}
