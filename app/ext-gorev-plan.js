// Arvela OS — tekrarlayan görevler ve görev şablonları (0.43). Görev modülünün (ext-gorev.js) parçasıdır.
// Tekrar: her görev kendi tarihinden önce kendiliğinden açılır; (seri_id, seri_gun) tekildir, aynı gün iki kez açılmaz.
// Şablon: hazır iş listesi; müşteri ya da projeye başlangıç gününe göre tarihlenmiş görevler olarak eklenir.
import { t, locale } from './i18n.js';
import * as K from './gorev-kural.js';

const TARIH = (s) => `to_char(${s},'YYYY-MM-DD')`;

export async function migrateGorevPlan({ q, one }) {
  await q(`CREATE TABLE IF NOT EXISTS task_series (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, client_id INT REFERENCES clients(id) ON DELETE CASCADE, project_id INT REFERENCES projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL, description TEXT, priority TEXT NOT NULL DEFAULT 'normal', etiket TEXT, sistem BOOLEAN NOT NULL DEFAULT false, due_time TIME, hatirlat TEXT, kisiler INT[] NOT NULL DEFAULT '{}', izleyenler INT[] NOT NULL DEFAULT '{}', maddeler JSONB NOT NULL DEFAULT '[]',
    ref_type TEXT, ref_id INT, ref_url TEXT, ref_label TEXT, kural TEXT NOT NULL, ilk DATE NOT NULL, sonraki DATE NOT NULL, bitis DATE, aktif BOOLEAN NOT NULL DEFAULT true, creator_id INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  await q('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS seri_id INT REFERENCES task_series(id) ON DELETE SET NULL');
  await q('ALTER TABLE tasks ADD COLUMN IF NOT EXISTS seri_gun DATE');
  await q('CREATE UNIQUE INDEX IF NOT EXISTS tasks_seri ON tasks(seri_id, seri_gun) WHERE seri_id IS NOT NULL');
  const ilk = !(await one(`SELECT to_regclass('task_templates') x`)).x;
  await q(`CREATE TABLE IF NOT EXISTS task_templates (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, ad TEXT NOT NULL, aciklama TEXT, adimlar JSONB NOT NULL DEFAULT '[]',
    kullanim INT NOT NULL DEFAULT 0, creator_id INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  if (ilk) for (const [ad, aciklama, adimlar] of K.HAZIR_SABLON) await q('INSERT INTO task_templates (agency_id, ad, aciklama, adimlar) SELECT id, $1, $2, $3::jsonb FROM agencies', [ad, aciklama, JSON.stringify(adimlar)]);
}

export function registerGorevPlan(d) {
  const { route, all, one, need, layout, h, csrfField, HttpError, int, nn, redirect, send, STAFF, audit, withTx, ekip, secenek, kisiSec, kisiKutu, gorev, sistem } = d;
  const bugun = () => K.istanbul().d;
  const gunYaz = (g) => new Date(g + 'T12:00:00Z').toLocaleDateString(locale(), { day: 'numeric', month: 'short', weekday: 'short', ...(g.slice(0, 4) === bugun().slice(0, 4) ? {} : { year: 'numeric' }), timeZone: 'UTC' });
  const siler = (u, x) => u.role === 'admin' || x.creator_id === u.id;

  // ---------- tekrarlayan görevler ----------
  const SERI = `SELECT s.*, ${TARIH('s.ilk')} ilk_d, ${TARIH('s.sonraki')} sonraki_d, ${TARIH('s.bitis')} bitis_d, to_char(s.due_time,'HH24:MI') saat, c.name client, p.name project, p.status prj_durum,
    (SELECT COALESCE(json_agg(u.name ORDER BY array_position(s.kisiler, u.id)), '[]') FROM users u WHERE u.id=ANY(s.kisiler) AND u.active) adlar, (SELECT count(*) FROM tasks t WHERE t.seri_id=s.id)::int acilan
    FROM task_series s LEFT JOIN projects p ON p.id=s.project_id LEFT JOIN clients c ON c.id=COALESCE(p.client_id, s.client_id)`;
  const seriBul = async (ctx, id) => { const x = await one(`${SERI} WHERE s.id=$1 AND s.agency_id=$2`, [id, ctx.user.agency_id]); if (!x) throw new HttpError(404, 'Tekrarlayan görev bulunamadı.'); return x; };

  // Var olan görevden seri kurar: kişiler, kontrol listesi ve bağlı kayıt görevden alınır; dosyalar kopyalanmaz.
  async function seriKur(ctx, id, kural, hatirlat = '') {
    if (!Object.hasOwn(K.TEKRAR, kural || '')) throw new HttpError(400, 'Tekrar aralığını seçin.');
    return withTx(async (tq) => {
      const x = (await tq(`SELECT id, seri_id, stage_no, ${TARIH('due_date')} due_d FROM tasks WHERE id=$1 AND agency_id=$2 FOR UPDATE`, [id, ctx.user.agency_id])).rows[0];
      if (!x || x.stage_no != null) throw new HttpError(400, 'Akış aşamaları tekrarlanamaz.'); if (x.seri_id) return x.seri_id; if (!x.due_d) throw new HttpError(400, 'Tekrar için önce bir tarih seçin.');
      const dun = K.gunEkle(bugun(), -1); const sonraki = K.sonrakiTekrar(kural, x.due_d, x.due_d > dun ? x.due_d : dun);
      const s = (await tq(`INSERT INTO task_series (agency_id, client_id, project_id, title, description, priority, etiket, sistem, due_time, hatirlat, kisiler, izleyenler, maddeler, ref_type, ref_id, ref_url, ref_label, kural, ilk, sonraki, creator_id)
        SELECT t.agency_id, t.client_id, t.project_id, t.title, t.description, t.priority, t.etiket, t.sistem, t.due_time, $2,
          array_remove(ARRAY[t.assignee_id], NULL) || ARRAY(SELECT k.user_id FROM task_people k WHERE k.task_id=t.id AND k.rol='sorumlu' AND k.user_id IS DISTINCT FROM t.assignee_id ORDER BY k.user_id), ARRAY(SELECT k.user_id FROM task_people k WHERE k.task_id=t.id AND k.rol='izleyen'),
          COALESCE((SELECT jsonb_agg(k.body ORDER BY k.sort, k.id) FROM task_checklist k WHERE k.task_id=t.id), '[]'::jsonb), t.ref_type, t.ref_id, t.ref_url, t.ref_label, $3, t.due_date, $4, $5 FROM tasks t WHERE t.id=$1 RETURNING id`,
      [id, Object.hasOwn(K.HATIRLAT, hatirlat) && hatirlat !== '' ? hatirlat : null, kural, sonraki, ctx.user.id])).rows[0];
      await tq('UPDATE tasks SET seri_id=$1, seri_gun=due_date WHERE id=$2', [s.id, id]); return s.id;
    });
  }

  // Zamanı gelen görevleri açar. Kaçırılan günler telafi edilmez, sıradaki güne geçilir.
  async function tekrarlar(now = new Date()) {
    const bu = K.istanbul(now).d; let n = 0;
    const l = await all(`SELECT s.id FROM task_series s LEFT JOIN projects p ON p.id=s.project_id WHERE s.aktif AND COALESCE(p.status, '')<>'tamamlandi' AND s.sonraki <= $1::date + 30 ORDER BY s.id`, [bu]);
    for (const { id } of l) {
      const acilan = await withTx(async (tq) => {
        const s = (await tq(`SELECT *, ${TARIH('ilk')} ilk_d, ${TARIH('sonraki')} sonraki_d, ${TARIH('bitis')} bitis_d, to_char(due_time,'HH24:MI') saat FROM task_series WHERE id=$1 AND aktif FOR UPDATE SKIP LOCKED`, [id])).rows[0]; if (!s) return null;
        const gun = s.sonraki_d < bu ? K.sonrakiTekrar(s.kural, s.ilk_d, K.gunEkle(bu, -1)) : s.sonraki_d;
        if (!gun || (s.bitis_d && gun > s.bitis_d)) { await tq('UPDATE task_series SET aktif=false WHERE id=$1', [id]); return null; }
        if (gun > K.gunEkle(bu, K.TEKRAR_ONCE[s.kural])) { if (gun !== s.sonraki_d) await tq('UPDATE task_series SET sonraki=$1 WHERE id=$2', [gun, id]); return null; }
        if (K.TEKRAR_BIRIKMEZ.includes(s.kural) && (await tq(`SELECT 1 FROM tasks WHERE seri_id=$1 AND status<>'bitti' LIMIT 1`, [id])).rows[0]) return null;
        const kisi = (await tq(`SELECT id, role FROM users WHERE id=ANY($1::int[]) AND agency_id=$2 AND active AND role<>'client'`, [[...s.kisiler, ...s.izleyenler], s.agency_id])).rows; const kim = (dizi) => dizi.filter(u => kisi.some(k => k.id === u)); const sorumlu = kim(s.kisiler);
        const r = (await tq(`INSERT INTO tasks (agency_id, project_id, client_id, title, description, assignee_id, due_date, due_time, priority, creator_id, ref_type, ref_id, ref_url, ref_label, etiket, sistem, seri_id, seri_gun)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$7) ON CONFLICT (seri_id, seri_gun) WHERE seri_id IS NOT NULL DO NOTHING RETURNING id`, [s.agency_id, s.project_id, s.client_id, s.title, s.description, sorumlu[0] || null, gun, s.saat, s.priority, s.creator_id, s.ref_type, s.ref_id, s.ref_url, s.ref_label, s.etiket, s.sistem, id])).rows[0];
        await tq('UPDATE task_series SET sonraki=$1 WHERE id=$2', [K.sonrakiTekrar(s.kural, s.ilk_d, gun), id]); if (!r) return null;
        for (const [dizi, rol] of [[sorumlu.slice(1), 'sorumlu'], [kim(s.izleyenler).filter(u => !sorumlu.includes(u)), 'izleyen']]) for (const u of dizi) await tq('INSERT INTO task_people (task_id, user_id, rol) VALUES ($1,$2,$3)', [r.id, u, rol]);
        for (const [i, m] of s.maddeler.entries()) await tq('INSERT INTO task_checklist (task_id, body, sort) VALUES ($1,$2,$3)', [r.id, m, i + 1]);
        const hat = K.hatirlatAn(gun, s.saat, s.hatirlat, now); if (hat) await tq(`INSERT INTO reminders (agency_id, task_id, project_id, title, due_at, repeat_days, cond, created_by) VALUES ($1,$2,$3,$4,$5,0,'gorev_bitmediyse',$6)`, [s.agency_id, r.id, s.project_id, s.title.slice(0, 160), hat, s.creator_id]);
        return { id: r.id, a: s.agency_id, project: s.project_id };
      }).catch((e) => { console.error(`tekrarlayan görev ${id}:`, e.message); return null; });
      if (acilan) { n++; await audit(sistem(acilan.a), 'task.create', { id: acilan.id, project: acilan.project, via: 'tekrar' }); }
    }
    return n;
  }

  const tekrarSec = (ad, sel = '') => `<select name="tekrar">${secenek({ ...(ad ? { '': ad } : {}), ...K.TEKRAR }, sel)}</select>`;
  // Görev sayfasındaki satır: serinin bağlantısı ya da "tekrarlansın" formu.
  async function gorevSatiri(ctx, x) {
    if (!STAFF.includes(ctx.user.role)) return '';
    if (x.seri_id) { const s = await seriBul(ctx, x.seri_id); return `<p class="g-seri">🔁 <span><b>${h(K.tekrarYaz(s.kural, s.ilk_d))}</b> ${s.aktif ? `· sıradaki ${h(gunYaz(s.sonraki_d))}` : '· durduruldu'}</span> <a href="/gorevler/tekrar/${s.id}">Tekrarı düzenle</a></p>`; }
    if (x.stage_no != null || x.status === 'bitti' || !x.due_d) return '';
    return `<details class="add g-bekle"><summary>🔁 Bu görev tekrarlansın</summary><form class="row" method="post" action="/gorev/${x.id}/tekrar">${csrfField(ctx)}<label>Ne sıklıkta?${tekrarSec('', 'ay')}</label><button>Tekrarla</button></form></details>`;
  }
  route('POST', '/gorev/:id/tekrar', async (ctx, res, p) => { need(ctx, ...STAFF); const x = await gorev(ctx, int(p.id)); const id = await seriKur(ctx, x.id, ctx.body.tekrar); await audit(ctx, 'task.repeat', { id: x.id, seri: id }); redirect(res, `/gorev/${x.id}`); });

  route('GET', '/gorevler/tekrar', async (ctx, res) => {
    need(ctx, ...STAFF); const f = csrfField(ctx); const l = await all(`${SERI} WHERE s.agency_id=$1 ORDER BY s.aktif DESC, s.sonraki, s.id LIMIT 300`, [ctx.user.agency_id]);
    const satir = (s) => { const dur = s.prj_durum === 'tamamlandi'; return `<div class="r g-r"><span class="g-kilit" aria-hidden="true">${s.aktif && !dur ? '🔁' : '⏸️'}</span><div class="rt"><a class="t" href="/gorevler/tekrar/${s.id}">${h(s.title)}</a><span class="rs">${[h(K.tekrarYaz(s.kural, s.ilk_d)), s.project ? `📁 ${h(s.project)}` : s.client ? `👤 ${h(s.client)}` : '', h(s.adlar.join(', ')) || 'Atanmadı', dur ? 'Proje tamamlandığı için açılmıyor' : ''].filter(Boolean).join(' · ')}</span></div>
<div class="ra"><span class="chipd">${s.aktif && !dur ? h(gunYaz(s.sonraki_d)) : 'Durdu'}</span><form method="post" action="/gorevler/tekrar/${s.id}/durum">${f}<button class="ghost" name="aktif" value="${s.aktif ? 0 : 1}" aria-label="${h(s.aktif ? t`Durdur: ${s.title}` : t`Sürdür: ${s.title}`)}">${s.aktif ? 'Durdur' : 'Sürdür'}</button></form></div></div>`; };
    const acik = l.filter(x => x.aktif), kapali = l.filter(x => !x.aktif);
    send(res, 200, layout(ctx, 'Tekrarlayan görevler', `<nav class="crumb"><a href="/gorevler">Görevler</a></nav><div class="page-head"><div><h1>Tekrarlayan görevler</h1></div><div class="act-btns"><a class="btn gold" href="/gorevler/yeni">+ Görev</a></div></div>
${acik.length ? `<section><h2 class="g-bas">🔁 Sıradakiler <span class="muted">${acik.length}</span></h2><div class="rows g-rows">${acik.map(satir).join('')}</div></section>` : `<div class="card g-bos"><span aria-hidden="true">🔁</span><p><b>Tekrarlayan görev yok.</b><br><span class="muted">Yeni görev formunda “Tekrarla” alanından aralığı seçin. Örnek: her ay rapor, her pazartesi yedek kontrolü.</span></p></div>`}
${kapali.length ? `<section><h2 class="g-bas">⏸️ Durdurulanlar <span class="muted">${kapali.length}</span></h2><div class="rows g-rows">${kapali.map(satir).join('')}</div></section>` : ''}`, '/gorevler'));
  });
  route('GET', '/gorevler/tekrar/:id', async (ctx, res, p) => {
    need(ctx, ...STAFF); const s = await seriBul(ctx, int(p.id)); const f = csrfField(ctx);
    const [kisiler, son] = await Promise.all([ekip(ctx.user.agency_id), all(`SELECT id, title, status, ${TARIH('seri_gun')} g FROM tasks WHERE seri_id=$1 ORDER BY seri_gun DESC LIMIT 8`, [s.id])]);
    send(res, 200, layout(ctx, s.title, `<nav class="crumb"><a href="/gorevler">Görevler</a> › <a href="/gorevler/tekrar">Tekrarlayan görevler</a></nav><div class="page-head"><div><h1>${h(s.title)}</h1><p class="ph-meta"><span>🔁 ${h(K.tekrarYaz(s.kural, s.ilk_d))}</span><span>${s.aktif ? `Sıradaki ${h(gunYaz(s.sonraki_d))}` : '⏸️ Durduruldu'}</span>${s.project ? `<span>📁 ${h(s.project)}</span>` : s.client ? `<span>👤 ${h(s.client)}</span>` : ''}</p></div>
<div class="act-btns"><form method="post" action="/gorevler/tekrar/${s.id}/durum">${f}<button class="ghost" name="aktif" value="${s.aktif ? 0 : 1}">${s.aktif ? '⏸️ Durdur' : '▶️ Sürdür'}</button></form></div></div>
<section class="card g-sayfa"><form class="g-form" method="post" action="/gorevler/tekrar/${s.id}">${f}
<label>Ne yapılacak?<input name="title" required maxlength="200" value="${h(s.title)}"></label>
<div class="g-iki"><label>Tekrarla${tekrarSec('', s.kural)}</label><label>Sıradaki tarih<input type="date" name="sonraki" required value="${s.sonraki_d}"></label><label>Saat<input type="time" name="due_time" value="${s.saat || ''}"></label><label>Bitiş (isteğe bağlı)<input type="date" name="bitis" value="${s.bitis_d || ''}"></label><label>Hatırlat<select name="hatirlat">${secenek({ '': K.HATIRLAT[''], ...K.HATIRLAT }, s.hatirlat || '')}</select></label><label>Öncelik<select name="priority">${secenek(K.ONCELIK, s.priority)}</select></label></div>
<fieldset><legend>Kim yapacak?</legend><div class="g-kisiler">${kisiler.map(k => kisiKutu(ctx, k, 'k_', s.kisiler.includes(k.id))).join('')}</div></fieldset>
<label>Açıklama<textarea name="description" rows="3" maxlength="8000">${h(s.description || '')}</textarea></label>
<label>Kontrol listesi<textarea name="maddeler" rows="4" placeholder="Her satıra bir adım">${h(s.maddeler.join('\n'))}</textarea></label>
<div class="g-son"><button class="gold">Kaydet</button><span class="muted">Değişiklik bundan sonra açılacak görevlere uygulanır.</span></div></form></section>
<section><h2 class="g-bas">Açılan görevler <span class="muted">${s.acilan}</span></h2>${son.length ? `<div class="rows">${son.map(x => `<a class="r" href="/gorev/${x.id}"><span aria-hidden="true">${K.DURUM[x.status]}</span><span class="rt"><b>${h(x.title)}</b></span><span class="chipd">${h(gunYaz(x.g))}</span></a>`).join('')}</div>` : '<p class="muted">Henüz görev açılmadı.</p>'}</section>
${siler(ctx.user, s) ? `<details class="danger"><summary>Tekrarı sil</summary><form method="post" action="/gorevler/tekrar/${s.id}/sil" data-confirm="Tekrar silinsin mi?">${f}<p class="muted">Bundan sonra yeni görev açılmaz. Daha önce açılan görevler kalır.</p><button class="danger">Tekrarı sil</button></form></details>` : ''}`, '/gorevler'));
  });
  route('POST', '/gorevler/tekrar/:id', async (ctx, res, p) => {
    need(ctx, ...STAFF); const s = await seriBul(ctx, int(p.id)); const b = ctx.body; const ad = nn(b.title)?.slice(0, 200); const son = K.tarihMi(b.sonraki); const bitis = b.bitis ? K.tarihMi(b.bitis) : null;
    if (!ad) throw new HttpError(400, 'Görev adı gerekli.'); if (!Object.hasOwn(K.TEKRAR, b.tekrar || '')) throw new HttpError(400, 'Tekrar aralığını seçin.'); if (!son || (son < bugun() && son !== s.sonraki_d)) throw new HttpError(400, 'Sıradaki tarih bugün ya da sonrası olmalı.'); if (b.bitis && (!bitis || bitis < son)) throw new HttpError(400, 'Bitiş, sıradaki tarihten önce olamaz.');
    const sec = await kisiSec(ctx, b, 'k_'); const kisiler = [...s.kisiler.filter(u => sec.some(k => k.id === u)), ...sec.map(k => k.id).filter(u => !s.kisiler.includes(u))];
    const ilk = b.tekrar !== s.kural || son !== s.sonraki_d ? son : s.ilk_d; // aralık ya da gün değişince sayım yeni günden başlar
    await d.q(`UPDATE task_series SET title=$1, kural=$2, ilk=$3, sonraki=$4, due_time=$5, bitis=$6, hatirlat=$7, priority=$8, kisiler=$9, description=$10, maddeler=$11::jsonb WHERE id=$12`,
      [ad, b.tekrar, ilk, son, K.saatMi(b.due_time), bitis, Object.hasOwn(K.HATIRLAT, b.hatirlat || '') ? b.hatirlat || null : null, K.ONCELIK[b.priority] ? b.priority : 'normal', kisiler, nn(b.description)?.slice(0, 8000) || null, JSON.stringify(K.maddeler(b.maddeler)), s.id]);
    await audit(ctx, 'task_series.update', { seri: s.id }); redirect(res, `/gorevler/tekrar/${s.id}`);
  });
  route('POST', '/gorevler/tekrar/:id/durum', async (ctx, res, p) => {
    need(ctx, ...STAFF); const s = await seriBul(ctx, int(p.id)); const ac = ctx.body.aktif === '1'; if (ac && s.bitis_d && s.bitis_d < bugun()) throw new HttpError(400, 'Bitiş tarihi geçmiş. Önce bitişi değiştirin ya da boşaltın.');
    const sonraki = s.sonraki_d < bugun() ? K.sonrakiTekrar(s.kural, s.ilk_d, K.gunEkle(bugun(), -1)) : s.sonraki_d;
    await d.q('UPDATE task_series SET aktif=$1, sonraki=$2 WHERE id=$3', [ac, sonraki, s.id]); await audit(ctx, 'task_series.update', { seri: s.id, aktif: ac }); redirect(res, '/gorevler/tekrar');
  });
  route('POST', '/gorevler/tekrar/:id/sil', async (ctx, res, p) => {
    need(ctx, ...STAFF); const s = await seriBul(ctx, int(p.id)); if (!siler(ctx.user, s)) throw new HttpError(403, 'Tekrarı yalnız kuran kişi ya da yönetici silebilir.');
    await d.q('DELETE FROM task_series WHERE id=$1', [s.id]); await audit(ctx, 'task_series.delete', { seri: s.id }); redirect(res, '/gorevler/tekrar');
  });

  // ---------- şablonlar ----------
  const sablonBul = async (ctx, id) => { const x = await one('SELECT * FROM task_templates WHERE id=$1 AND agency_id=$2', [id, ctx.user.agency_id]); if (!x) throw new HttpError(404, 'Şablon bulunamadı.'); return x; };
  const gunFarki = (g) => g ? t`${g} gün sonra` : 'İlk gün';
  route('GET', '/gorevler/sablonlar', async (ctx, res) => {
    need(ctx, ...STAFF); const l = await all('SELECT id, ad, aciklama, adimlar, kullanim FROM task_templates WHERE agency_id=$1 ORDER BY kullanim DESC, id LIMIT 200', [ctx.user.agency_id]); const yer = /^[mp]\d+$/.test(ctx.url.searchParams.get('yer') || '') ? `?yer=${ctx.url.searchParams.get('yer')}` : '';
    send(res, 200, layout(ctx, 'Görev şablonları', `<nav class="crumb"><a href="/gorevler">Görevler</a></nav><div class="page-head"><div><h1>Görev şablonları</h1></div></div>
${l.length ? `<div class="g-sablon">${l.map(x => { const son = x.adimlar.at(-1)?.gun || 0; return `<a class="card" href="/gorevler/sablonlar/${x.id}${yer}"><b>${h(x.ad)}</b><span class="muted">${h(x.aciklama || '')}</span><span class="g-sb">${t`${x.adimlar.length} görev`}${son ? ` · ${t`${son} güne yayılır`}` : ''}${x.kullanim ? ` · ${t`${x.kullanim} kez kullanıldı`}` : ''}</span></a>`; }).join('')}</div>` : '<div class="card g-bos"><span aria-hidden="true">📋</span><p><b>Şablon yok.</b><br><span class="muted">Sık yaptığınız bir işi aşağıdan şablon yapın.</span></p></div>'}
<details class="add"><summary>Yeni şablon</summary><form class="row" method="post" action="/gorevler/sablonlar">${csrfField(ctx)}<label class="wide">Şablonun adı<input name="ad" required maxlength="120" placeholder="Örn. Logo tasarımı"></label><button>Oluştur</button></form></details>`, '/gorevler'));
  });
  route('POST', '/gorevler/sablonlar', async (ctx, res) => {
    need(ctx, ...STAFF); const ad = nn(ctx.body.ad)?.slice(0, 120); if (!ad) throw new HttpError(400, 'Şablonun adını yazın.');
    const r = await one('INSERT INTO task_templates (agency_id, ad, creator_id) VALUES ($1,$2,$3) RETURNING id', [ctx.user.agency_id, ad, ctx.user.id]); await audit(ctx, 'task_template.create', { sablon: r.id }); redirect(res, `/gorevler/sablonlar/${r.id}`);
  });
  route('GET', '/gorevler/sablonlar/:id', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await sablonBul(ctx, int(p.id)); const a = ctx.user.agency_id; const f = csrfField(ctx); const yer = ctx.url.searchParams.get('yer') || '';
    const [kisiler, mus, prj] = await Promise.all([ekip(a), all('SELECT id, name FROM clients WHERE agency_id=$1 AND anonymized_at IS NULL ORDER BY name', [a]), all(`SELECT p.id, p.name, c.name client FROM projects p JOIN clients c ON c.id=p.client_id WHERE p.agency_id=$1 AND p.status<>'tamamlandi' ORDER BY c.name, p.name`, [a])]);
    const kisiOpt = (sel, bos) => `<option value="">${bos}</option>${kisiler.map(k => `<option value="${k.id}"${k.id === sel ? ' selected' : ''}>${h(k.name)}</option>`).join('')}`; const kisiAd = (id) => kisiler.find(k => k.id === id)?.name; const o = (v, ad) => `<option value="${v}"${v === yer ? ' selected' : ''}>${ad}</option>`;
    const adim = (s, i) => `<fieldset class="g-adim"><legend>${s ? h(s.ad) : 'Yeni adım'}</legend><label>Görev<input name="t_${i}" maxlength="200" value="${h(s?.ad || '')}" placeholder="Silmek için boş bırakın"></label>
<div class="g-iki"><label>Kaçıncı gün<input type="number" name="g_${i}" min="0" max="365" value="${s?.gun ?? ''}" placeholder="0"></label><label>Kişi<select name="k_${i}">${kisiOpt(s?.kisi, 'Kullanırken seçilsin')}</select></label><label>Öncelik<select name="o_${i}">${secenek(K.ONCELIK, s?.oncelik || 'normal')}</select></label></div>
<details${s?.aciklama || s?.maddeler ? ' open' : ''}><summary>Açıklama ve kontrol listesi</summary><label>Açıklama<textarea name="a_${i}" rows="2" maxlength="4000">${h(s?.aciklama || '')}</textarea></label><label>Kontrol listesi<textarea name="m_${i}" rows="3" placeholder="Her satıra bir adım">${h((s?.maddeler || []).join('\n'))}</textarea></label></details></fieldset>`;
    const kullan = x.adimlar.length ? `<section class="card g-sayfa"><h2>Şablonu kullan</h2><form class="g-form" method="post" action="/gorevler/sablonlar/${x.id}/uygula">${f}
<div class="g-iki"><label>Hangi iş için?<select name="yer"><option value="">Genel (müşterisiz)</option><optgroup label="Müşteriler">${mus.map(m => o('m' + m.id, h(m.name))).join('')}</optgroup><optgroup label="Projeler">${prj.map(m => o('p' + m.id, `${h(m.client)} › ${h(m.name)}`)).join('')}</optgroup></select></label><label>Başlangıç günü<input type="date" name="baslangic" required value="${bugun()}"></label><label>Kişisi yazmayan işler kime?<select name="kisi">${kisiOpt(ctx.user.id, 'Atanmasın')}</select></label></div>
<fieldset><legend>Eklenecek görevler</legend><div class="g-adimlar">${x.adimlar.map((s, i) => `<label class="chk"><input type="checkbox" name="s_${i}" value="1" checked><span>${s.oncelik && K.ONCELIK[s.oncelik] ? `${K.ONCELIK[s.oncelik][0]} ` : ''}${h(s.ad)}<small>${[gunFarki(s.gun), s.kisi && kisiAd(s.kisi) ? h(kisiAd(s.kisi)) : '', s.maddeler?.length ? `☑️ ${s.maddeler.length}` : ''].filter(Boolean).join(' · ')}</small></span></label>`).join('')}</div></fieldset>
<div class="g-son"><button class="gold">Görevleri ekle</button><span class="muted">İstemediğiniz adımın işaretini kaldırın.</span></div></form></section>` : '';
    send(res, 200, layout(ctx, x.ad, `<nav class="crumb"><a href="/gorevler">Görevler</a> › <a href="/gorevler/sablonlar">Görev şablonları</a></nav><div class="page-head"><div><h1>${h(x.ad)}</h1>${x.aciklama ? `<p class="ph-meta"><span>${h(x.aciklama)}</span></p>` : ''}</div></div>${kullan}
<details class="add g-sayfa"${x.adimlar.length ? '' : ' open'}><summary>Şablonu düzenle</summary><form class="g-form" method="post" action="/gorevler/sablonlar/${x.id}">${f}<label>Şablonun adı<input name="ad" required maxlength="120" value="${h(x.ad)}"></label><label>Ne zaman kullanılır?<input name="aciklama" maxlength="300" value="${h(x.aciklama || '')}"></label>
${x.adimlar.map(adim).join('')}${x.adimlar.length < K.ADIM_SINIRI ? [0, 1, 2].map(i => adim(null, x.adimlar.length + i)).join('') : ''}<div class="g-son"><button class="gold">Şablonu kaydet</button><span class="muted">Kaydedince üç boş adım daha açılır.</span></div></form></details>
${siler(ctx.user, x) ? `<details class="danger"><summary>Şablonu sil</summary><form method="post" action="/gorevler/sablonlar/${x.id}/sil" data-confirm="Şablon silinsin mi?">${f}<p class="muted">Şablondan daha önce eklenen görevler kalır.</p><button class="danger">Şablonu sil</button></form></details>` : ''}`, '/gorevler'));
  });
  route('POST', '/gorevler/sablonlar/:id', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await sablonBul(ctx, int(p.id)); const ad = nn(ctx.body.ad)?.slice(0, 120); if (!ad) throw new HttpError(400, 'Şablonun adını yazın.'); const l = K.adimlar(ctx.body);
    const gecerli = (await ekip(ctx.user.agency_id)).map(k => k.id); for (const s of l) if (s.kisi && !gecerli.includes(s.kisi)) delete s.kisi;
    await d.q('UPDATE task_templates SET ad=$1, aciklama=$2, adimlar=$3::jsonb WHERE id=$4', [ad, nn(ctx.body.aciklama)?.slice(0, 300) || null, JSON.stringify(l), x.id]); await audit(ctx, 'task_template.update', { sablon: x.id }); redirect(res, `/gorevler/sablonlar/${x.id}`);
  });
  route('POST', '/gorevler/sablonlar/:id/sil', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await sablonBul(ctx, int(p.id)); if (!siler(ctx.user, x)) throw new HttpError(403, 'Şablonu yalnız açan kişi ya da yönetici silebilir.');
    await d.q('DELETE FROM task_templates WHERE id=$1', [x.id]); await audit(ctx, 'task_template.delete', { sablon: x.id }); redirect(res, '/gorevler/sablonlar');
  });
  route('POST', '/gorevler/sablonlar/:id/uygula', async (ctx, res, p) => {
    need(ctx, ...STAFF); const x = await sablonBul(ctx, int(p.id)); const b = ctx.body; const a = ctx.user.agency_id; const bas = K.tarihMi(b.baslangic); if (!bas) throw new HttpError(400, 'Başlangıç gününü seçin.');
    const l = x.adimlar.filter((s, i) => b['s_' + i]); if (!l.length) throw new HttpError(400, 'En az bir görev seçin.'); const m = /^([mp])(\d+)$/.exec(b.yer || ''); let mus = null, prj = null;
    if (m?.[1] === 'm') { mus = await one('SELECT id FROM clients WHERE id=$1 AND agency_id=$2', [Number(m[2]), a]); if (!mus) throw new HttpError(400, 'Müşteri bulunamadı.'); }
    if (m?.[1] === 'p') { prj = await one('SELECT id FROM projects WHERE id=$1 AND agency_id=$2', [Number(m[2]), a]); if (!prj) throw new HttpError(400, 'Proje bulunamadı.'); }
    const gecerli = (await ekip(a)).map(k => k.id); const kisi = (id) => gecerli.includes(id) ? id : null;
    const acilan = await withTx(async (tq) => { const out = [];
      for (const s of l) {
        const kim = kisi(s.kisi) || kisi(int(b.kisi)); const r = (await tq(`INSERT INTO tasks (agency_id, project_id, client_id, title, description, assignee_id, due_date, priority, creator_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`, [a, prj?.id || null, mus?.id || null, s.ad, s.aciklama || null, kim, K.gunEkle(bas, s.gun), s.oncelik || 'normal', ctx.user.id])).rows[0];
        for (const [i, y] of (s.maddeler || []).entries()) await tq('INSERT INTO task_checklist (task_id, body, sort) VALUES ($1,$2,$3)', [r.id, y, i + 1]); out.push({ id: r.id, kim });
      }
      await tq('UPDATE task_templates SET kullanim=kullanim+1 WHERE id=$1', [x.id]); return out; });
    for (const r of acilan) await audit(ctx, 'task.template', { id: r.id, project: prj?.id || null, sablon: x.ad });
    // Kişi başına tek bildirim: her görev için ayrı bildirim gitmez (ext-notify.js).
    const say = {}, ilkler = {}; for (const r of acilan) if (r.kim) { say[r.kim] = (say[r.kim] || 0) + 1; ilkler[r.kim] ??= r.id; } await audit(ctx, 'task_template.apply', { sablon: x.id, ad: x.ad, ilk: acilan[0].id, kisiler: say, ilkler });
    redirect(res, prj ? `/projeler/${prj.id}` : mus ? `/musteriler/${mus.id}#sayfa-gorev` : '/gorevler?kim=verdigim');
  });

  return { tekrarlar, seriKur, tekrarSec, gorevSatiri };
}
