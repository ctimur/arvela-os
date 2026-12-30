// Arvela OS — proje gelişmeleri (0.55): projede yapılan her iş için tek satırlık güncelleme.
// Projeye GitHub deposu bağlanırsa ana dala birleşen her değişiklik kendiliğinden bir satır olur; elle de eklenir. Yalnız ekip görür, bildirim ve e-posta gitmez.
import { locale } from './i18n.js';

export const GELISME_CSS = `
.gl{list-style:none;margin:0;padding:0;display:grid;gap:12px}.gl li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;overflow-wrap:anywhere}.gl li>*{grid-column:1}.gl form{grid-column:2;grid-row:1/span 2}.gl button{padding:2px 9px;min-height:28px}`;

// "sahip/depo" ya da "sahip/depo#kelime,kelime": kelime verilirse yalnız başlığında geçen değişiklikler alınır.
export function depoOku(v) {
  const m = /^(?:https:\/\/github\.com\/)?([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?(?:#(.{1,120}))?$/.exec(String(v || '').trim());
  if (!m || /^\.+$/.test(m[2])) return null;
  return { depo: `${m[1]}/${m[2]}`, kelimeler: (m[3] || '').split(',').map(sade).filter(Boolean) };
}
const sade = (s) => String(s).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const uyar = (baslik, kelimeler) => !kelimeler.length || kelimeler.some(k => ` ${sade(baslik)} `.includes(` ${k} `));
// "feat(gorev): kişiye özel bağlantı (0.53.1) (#113)" → "Kişiye özel bağlantı (0.53.1)"
export function basligiSadelestir(mesaj) {
  const s = String(mesaj || '').split('\n')[0].trim(); if (/^Merge /.test(s)) return null;
  const x = s.replace(/^[a-z]+(\([^)]*\))?!?:\s*/, '').replace(/\s*\(#\d+\)\s*$/, '').trim();
  return x ? (x[0].toLocaleUpperCase('tr') + x.slice(1)).slice(0, 500) : null;
}
export const prBaglantisi = (depo, mesaj, sha) => { const n = /\(#(\d+)\)\s*$/.exec(String(mesaj || '').split('\n')[0]); return n ? `https://github.com/${depo}/pull/${n[1]}` : `https://github.com/${depo}/commit/${sha}`; };

export async function migrateGelisme({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS project_updates (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    user_id INT REFERENCES users(id) ON DELETE SET NULL, body TEXT NOT NULL, link TEXT, ref TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now(), silindi BOOLEAN NOT NULL DEFAULT false, UNIQUE (agency_id, ref))`);
  await q('CREATE INDEX IF NOT EXISTS project_updates_son ON project_updates (project_id, at DESC)');
  await q('ALTER TABLE projects ADD COLUMN IF NOT EXISTS depo TEXT');
  await q('ALTER TABLE projects ADD COLUMN IF NOT EXISTS depo_son TIMESTAMPTZ');
  await q('ALTER TABLE projects ADD COLUMN IF NOT EXISTS depo_hata TEXT');
}

export function registerGelisme(d) {
  const { route, all, one, q, need, h, csrfField, HttpError, int, redirect, STAFF, audit, token = process.env.FORGE_GITHUB_TOKEN, getir = fetch } = d;
  const proje = async (ctx, id) => { const p = await one('SELECT id, client_id, depo FROM projects WHERE id=$1 AND agency_id=$2', [id, ctx.user.agency_id]); if (!p) throw new HttpError(404, 'Proje bulunamadı.'); return p; };
  const gun = (x) => new Date(x).toLocaleString(locale(), { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' });
  const web = (v) => { try { const u = new URL(v); return u.protocol === 'https:' ? u.href.slice(0, 500) : null; } catch { return null; } };

  route('POST', '/projeler/:id/gelisme', async (ctx, res, p) => {
    need(ctx, ...STAFF); const pr = await proje(ctx, int(p.id)); const b = ctx.body;
    const metin = String(b.body || '').replace(/\s+/g, ' ').trim().slice(0, 500); if (!metin) throw new HttpError(400, 'Gelişme metni gerekli.');
    const at = /^\d{4}-\d{2}-\d{2}$/.test(b.tarih || '') && !Number.isNaN(Date.parse(b.tarih)) ? `${b.tarih}T12:00:00+03:00` : new Date().toISOString();
    const ref = /^[0-9a-f]{40}$/.test(b.ref || '') ? b.ref : null; // GitHub değişikliği elle eklenirse eşitleme ikinci kez yazmaz
    const r = await one('INSERT INTO project_updates (agency_id, project_id, user_id, body, link, ref, at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (agency_id, ref) DO NOTHING RETURNING id', [ctx.user.agency_id, pr.id, ctx.user.id, metin, web(b.link), ref, at]);
    if (r) await audit(ctx, 'project.gelisme', { id: pr.id }); redirect(res, `/projeler/${pr.id}#gelismeler`);
  });
  route('POST', '/projeler/:id/gelisme/:gid/sil', async (ctx, res, p) => {
    need(ctx, ...STAFF); const pr = await proje(ctx, int(p.id));
    // GitHub'dan gelen satır işaretlenir, silinmez: sonraki eşitlemede geri gelmesin
    await q('UPDATE project_updates SET silindi=true WHERE id=$1 AND project_id=$2', [int(p.gid), pr.id]);
    await audit(ctx, 'project.gelisme', { id: pr.id, sil: true }); redirect(res, `/projeler/${pr.id}#gelismeler`);
  });
  route('POST', '/projeler/:id/depo', async (ctx, res, p) => {
    need(ctx, 'admin'); const pr = await proje(ctx, int(p.id)); const v = String(ctx.body.depo || '').trim();
    if (v && !depoOku(v)) throw new HttpError(400, 'Depoyu sahip/depo biçiminde yazın.');
    await q('UPDATE projects SET depo=$1, depo_son=NULL, depo_hata=NULL WHERE id=$2', [v || null, pr.id]);
    await audit(ctx, 'project.gelisme', { id: pr.id, depo: v || null }); await esitle(ctx.user.agency_id); redirect(res, `/projeler/${pr.id}#gelismeler`);
  });

  let suren = null;
  const esitle = (ajans = null) => (suren = (suren || Promise.resolve()).then(() => tur(ajans)).catch(e => console.error('gelişmeler:', e.message)));
  // Aynı depo birden çok projeye bağlıysa kelimesi olan proje önce alır; bir değişiklik tek projeye yazılır.
  async function tur(ajans) {
    const l = await all(`SELECT id, agency_id, depo, depo_son FROM projects WHERE depo IS NOT NULL AND ($1::int IS NULL OR agency_id=$1) ORDER BY (depo NOT LIKE '%#%'), id`, [ajans]);
    const gelen = new Map();
    for (const p of l) {
      const x = depoOku(p.depo); if (!x) continue;
      const basla = new Date(); const once = new Date(p.depo_son ? new Date(p.depo_son).getTime() - 864e5 : basla.getTime() - 45 * 864e5).toISOString();
      try {
        const k = x.depo + once.slice(0, 13);
        if (!gelen.has(k)) {
          const r = await getir(`https://api.github.com/repos/${x.depo}/commits?per_page=100&since=${encodeURIComponent(once)}`, { signal: AbortSignal.timeout(20_000), headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'arvela-os', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
          if (!r.ok) throw new Error([401, 403, 404].includes(r.status) && r.headers?.get('x-ratelimit-remaining') !== '0' ? 'GitHub anahtarının bu depoyu okuma izni yok.' : `GitHub yanıt vermedi (${r.status}).`);
          gelen.set(k, await r.json());
        }
        for (const c of gelen.get(k)) {
          const ilk = String(c.commit?.message || '').split('\n')[0]; const metin = basligiSadelestir(ilk); if (!metin || !uyar(ilk, x.kelimeler)) continue;
          await q('INSERT INTO project_updates (agency_id, project_id, body, link, ref, at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (agency_id, ref) DO NOTHING', [p.agency_id, p.id, metin, prBaglantisi(x.depo, ilk, c.sha), c.sha, c.commit.committer.date]);
        }
        await q('UPDATE projects SET depo_son=$1, depo_hata=NULL WHERE id=$2', [basla.toISOString(), p.id]);
      } catch (e) { await q('UPDATE projects SET depo_hata=$1 WHERE id=$2', [String(e.message).slice(0, 200), p.id]); }
    }
  }
  if (!d.noTimer) { setTimeout(() => esitle(), 30e3).unref?.(); setInterval(() => esitle(), 15 * 60e3).unref?.(); }

  const satir = (x, ek = '') => `<li><span>${x.link ? `<a href="${h(x.link)}" target="_blank" rel="noopener">${h(x.body)}</a>` : h(x.body)}</span><span class="muted">${gun(x.at)}${x.project ? ` · <a href="/projeler/${x.project_id}">${h(x.project)}</a>` : ''}</span>${ek}</li>`;
  async function projeKarti(ctx, pr) {
    const f = csrfField(ctx); const l = await all('SELECT id, body, link, at FROM project_updates WHERE project_id=$1 AND NOT silindi ORDER BY at DESC, id DESC LIMIT 60', [pr.id]);
    const s = (x) => satir(x, `<form method="post" action="/projeler/${pr.id}/gelisme/${x.id}/sil" data-confirm="Bu gelişme listeden kaldırılsın mı?">${f}<button class="ghost" aria-label="Gelişmeyi kaldır">✕</button></form>`);
    return `<section class="card" id="gelismeler"><h2>Gelişmeler</h2>${l.length ? `<ul class="gl">${l.slice(0, 6).map(s).join('')}</ul>` : '<p class="muted">Henüz gelişme yazılmadı.</p>'}
${l.length > 6 ? `<details><summary>Öncekileri göster</summary><ul class="gl">${l.slice(6).map(s).join('')}</ul></details>` : ''}${pr.depo_hata ? `<p class="muted">⚠️ ${h(pr.depo)}: ${h(pr.depo_hata)}</p>` : ''}
<details class="add"><summary>Gelişme ekle</summary><form class="stack" method="post" action="/projeler/${pr.id}/gelisme">${f}<label>Ne yapıldı?<input name="body" required maxlength="500"></label><div class="row"><label class="wide">Bağlantı (isteğe bağlı)<input type="url" name="link" placeholder="https://"></label><label>Tarih<input type="date" name="tarih"></label></div><div><button class="gold">Gelişmeyi ekle</button></div></form></details>
${ctx.user.role === 'admin' ? `<details class="add"><summary>GitHub deposu</summary><form class="stack" method="post" action="/projeler/${pr.id}/depo">${f}<label>Depo<input name="depo" value="${h(pr.depo)}" placeholder="sahip/depo"></label><p class="muted">Yayına giren her değişiklik 15 dakika içinde buraya bir satır olarak düşer. Deponun yalnız bir bölümü için sonuna # ve kelime ekleyin: sahip/depo#social</p><div><button>Kaydet</button></div></form></details>` : ''}</section>`;
  }
  async function musteriKarti(ctx, cid) {
    const l = await all('SELECT g.body, g.link, g.at, g.project_id, p.name project FROM project_updates g JOIN projects p ON p.id=g.project_id WHERE p.client_id=$1 AND p.agency_id=$2 AND NOT g.silindi ORDER BY g.at DESC, g.id DESC LIMIT 8', [cid, ctx.user.agency_id]);
    return l.length ? `<section class="card" id="gelismeler"><h2>Son gelişmeler</h2><ul class="gl">${l.map(x => satir(x)).join('')}</ul></section>` : '';
  }
  return { projeKarti, musteriKarti, esitle };
}
