// Arvela OS — Instagram/Facebook hazır form başvuruları (0.59). Yönetici Facebook'a bir kez bağlanır; sayfanın formları 5 dakikada bir okunur.
// Her başvuru satış hattına aday olarak düşer ve bağlayan Yöneticiye e-posta gider. Aynı başvuru iki kez alınmaz.
// KVKK metni: başvuru bilgisi yapay zekâya gönderilmez; bu dosyadan motor ya da ai çağrılmaz. Günlüğe kişisel veri yazılmaz.
import crypto from 'node:crypto';
import { seal, open } from './social/vault.mjs';
import { ufuk } from './eposta.js';
import { leadScore } from './ext-crm.js';

const GRAPH = 'https://graph.facebook.com/v26.0', GUN = 864e5;
const clip = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n) || null;
const rakam = (s) => String(s || '').replace(/\D/g, '').slice(-10);
class MetaHata extends Error { constructor(m, kopuk) { super(m); this.kopuk = kopuk; } }

// Meta başvurusu → alanlar. sorular: formun soru listesi (anahtar → yazı ve seçenekler).
export function cozumle(lead, sorular = []) {
  const o = { ad: null, telefon: null, eposta: null, site: null, konu: null, cevaplar: [] };
  for (const f of lead.field_data || []) {
    const s = sorular.find((x) => x.key === f.name), sec = s?.options || [];
    const deger = clip((f.values || []).map((v) => sec.find((x) => x.key === v)?.value || v).join(', '), 500); if (!deger) continue;
    const tur = s?.type || String(f.name).toUpperCase();
    if (tur === 'FULL_NAME') o.ad = clip(deger, 120);
    else if (/^(WORK_)?PHONE/.test(tur)) o.telefon = clip(deger, 40);
    else if (/^(WORK_)?EMAIL$/.test(tur)) o.eposta = deger.toLowerCase().slice(0, 200);
    else {
      const yazi = clip(s?.label || String(f.name).replace(/_/g, ' '), 160); o.cevaplar.push([yazi, deger]);
      if (sec.length && !o.konu) o.konu = clip(deger, 160); else if (!sec.length && !o.site && /site|mağaza|magaza|adres/i.test(yazi)) o.site = clip(deger, 200);
    }
  }
  return o;
}

export async function migrateMetaForm({ q }) {
  await q(`CREATE TABLE IF NOT EXISTS meta_form (agency_id INT PRIMARY KEY REFERENCES agencies(id), user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, sayfa TEXT NOT NULL, token_enc TEXT NOT NULL,
    son TIMESTAMPTZ, hata TEXT, uyari_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  // Kişisel veri burada tutulmaz: yalnız Meta kayıt numarası ve açılan aday.
  await q(`CREATE TABLE IF NOT EXISTS meta_form_basvuru (agency_id INT NOT NULL REFERENCES agencies(id), lead_id TEXT NOT NULL, client_id INT REFERENCES clients(id) ON DELETE SET NULL, form TEXT, reklam TEXT,
    geldi TIMESTAMPTZ, posta_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (agency_id, lead_id))`);
  await q('ALTER TABLE meta_form_basvuru ADD COLUMN IF NOT EXISTS not_id INT REFERENCES client_notes(id) ON DELETE SET NULL');
}

export function registerMetaForm(d) {
  const { route, all, one, q, need, layout, h, badge, csrfField, redirect, send, audit, withTx, safeEqual, sendMail, SETUP_TOKEN, APP_URL, env = process.env, fetchImpl = fetch } = d;
  const kok = (APP_URL || 'https://os.arveladigital.com').replace(/\/$/, ''), SAYFA = '/ayarlar/meta-form', DONUS = `${kok}${SAYFA}/donus`;
  const turet = (ad) => crypto.createHmac('sha256', SETUP_TOKEN).update(ad).digest(), kasa = SETUP_TOKEN ? turet('arvela-meta-form-kasa') : null;
  const kurulu = () => !!(env.META_APP_ID && env.META_APP_SECRET && env.META_FORM_CONFIG_ID && env.META_FORM_PAGE && kasa);
  const zaman = (x) => new Date(x).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });

  // Anahtar adreste değil başlıkta gider; Meta'nın hata metni kişisel veri içermez.
  async function graph(yol, params, token) {
    const r = await fetchImpl(`${GRAPH}/${yol}?${new URLSearchParams(params)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(20_000) });
    const j = await r.json().catch(() => ({})); if (r.ok && !j.error) return j;
    const k = Number(j.error?.code); throw new MetaHata(`Meta ${r.status}${k ? ` (${k})` : ''}: ${clip(j.error?.message, 200) || 'yanıt yok'}`, k === 190 || k === 102 || k === 10 || (k >= 200 && k < 300));
  }
  async function hepsi(yol, params, token) {
    const out = []; let after;
    do { const j = await graph(yol, { ...params, limit: '100', ...(after ? { after } : {}) }, token); out.push(...(j.data || [])); after = j.paging?.next ? j.paging.cursors?.after : null; } while (after);
    return out;
  }

  // ---------- başvuru → aday ----------
  async function kaydet(a, form, lead) {
    if (await one('SELECT 1 FROM meta_form_basvuru WHERE agency_id=$1 AND lead_id=$2', [a, lead.id])) return;
    const v = cozumle(lead, form.questions), geldi = new Date(lead.created_time).toISOString(), ad = v.ad || v.eposta || v.telefon || 'Form başvurusu';
    const not = (fark) => ['Instagram/Facebook formu', ...fark, ...v.cevaplar.map(([s, c]) => `${s}${/[?:]$/.test(s) ? '' : ':'} ${c}`), lead.ad_name ? `Reklam: ${clip(lead.ad_name, 160)}` : '', `Form: ${clip(form.name, 160)}`].filter(Boolean).join('\n');
    const yeni = await withTx(async (tq) => {
      const ilk = (await tq('INSERT INTO meta_form_basvuru (agency_id, lead_id, form, reklam, geldi) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING lead_id', [a, lead.id, clip(form.name, 160), clip(lead.ad_name, 160), geldi])).rows[0]; if (!ilk) return null;
      const eski = (await tq(`SELECT id, phone, email FROM clients WHERE agency_id=$1 AND NOT is_demo AND (lower(email)=$2 OR ($3<>'' AND right(regexp_replace(phone, '\\D', '', 'g'), 10)=$3)) ORDER BY id DESC LIMIT 1`, [a, v.eposta, rakam(v.telefon).length === 10 ? rakam(v.telefon) : ''])).rows[0];
      const id = eski ? eski.id : (await tq(`INSERT INTO clients (agency_id, name, contact_name, phone, email, status, stage, lead_source, lead_score, interest, next_action, next_action_at) VALUES ($1,$2,$3,$4,$5,'lead','yeni','meta',$6,$7,'Ara: form başvurusu',now()) RETURNING id`,
        [a, ad, v.ad, v.telefon, v.eposta, leadScore({ lead_source: 'meta', phone: v.telefon, email: v.eposta }), v.konu])).rows[0].id;
      // Kayıtlı kişi yeniden başvurduysa ikinci kayıt açılmaz; kaybedilmiş aday yeniden açılır.
      if (eski) await tq(`UPDATE clients SET next_action='Ara: yeni form başvurusu', next_action_at=now(), interest=COALESCE($2, interest), phone=COALESCE(NULLIF(phone,''), $3), email=COALESCE(NULLIF(email,''), $4), stage=CASE WHEN status='lead' AND stage='kaybedildi' THEN 'yeni' ELSE stage END WHERE id=$1`, [id, v.konu, v.telefon, v.eposta]);
      // Kayıttakinden farklı yeni telefon/e-posta eskisinin üstüne yazılmaz, nota girer.
      const fark = eski ? [v.telefon && eski.phone && rakam(v.telefon) !== rakam(eski.phone) ? `Yeni telefon: ${v.telefon}` : '', v.eposta && eski.email && v.eposta !== eski.email.toLowerCase() ? `Yeni e-posta: ${v.eposta}` : ''] : [];
      const nid = (await tq(`INSERT INTO client_notes (client_id, user_id, kind, body) VALUES ($1,NULL,'not',$2) RETURNING id`, [id, not(fark)])).rows[0].id;
      await tq('UPDATE meta_form_basvuru SET client_id=$3, not_id=$4 WHERE agency_id=$1 AND lead_id=$2', [a, lead.id, id, nid]); return !eski;
    });
    if (yeni === null) return;
    const b = await one('SELECT client_id FROM meta_form_basvuru WHERE agency_id=$1 AND lead_id=$2', [a, lead.id]);
    await audit({ user: { id: null, agency_id: a, role: 'api', name: 'Arvela OS' } }, yeni ? 'lead.create' : 'lead.note', { id: b.client_id, via: 'meta-form' });
  }
  // E-posta kayıttan kurulur: gönderim başarısızsa sonraki turda yeniden denenir.
  async function postala(a, kime) {
    for (const x of await all(`SELECT b.lead_id, b.geldi, c.id, c.name, c.phone, c.email, c.interest, n.body metin
      FROM meta_form_basvuru b JOIN clients c ON c.id=b.client_id LEFT JOIN client_notes n ON n.id=b.not_id WHERE b.agency_id=$1 AND b.posta_at IS NULL AND c.anonymized_at IS NULL ORDER BY b.geldi LIMIT 20`, [a])) {
      x.phone = String(x.metin || '').match(/^Yeni telefon: (.+)$/m)?.[1] || x.phone;
      const tel = x.phone && `tel:${String(x.phone).replace(/[^+\d]/g, '')}`, kayit = ['Kaydı Arvela OS’ta aç', `${kok}/satis/${x.id}`];
      const html = ufuk({ baslik: `Yeni başvuru: ${clip(x.name, 120)}`, metin: [[x.phone, x.email].filter(Boolean).join(' · '), String(x.metin || '').split('\n').slice(1).join('\n'), `Geldiği saat: ${zaman(x.geldi)}`],
        dugme: tel ? [`Ara: ${x.phone}`, tel] : kayit, ekler: tel ? [kayit] : [], not: 'Bu e-posta, reklam formunuz doldurulunca Arvela OS’tan gelir.' });
      if (await sendMail(a, { to: kime, subject: `Yeni form başvurusu: ${clip(x.name, 80)}${x.interest ? ` · ${clip(x.interest, 60)}` : ''}`, html, kind: 'meta-form' }).catch(() => false)) await q('UPDATE meta_form_basvuru SET posta_at=now() WHERE agency_id=$1 AND lead_id=$2', [a, x.lead_id]);
    }
  }

  // ---------- okuma turu ----------
  async function oku(a) {
    const b = await one(`SELECT m.*, u.email FROM meta_form m JOIN users u ON u.id=m.user_id WHERE m.agency_id=$1 AND u.active AND u.role='admin'`, [a]); if (!b) return;
    try {
      const token = open(b.token_enc, kasa); if (!token) throw new MetaHata('Bağlantı anahtarı okunamadı.', true);
      const basla = new Date();
      // Bir gün geriden okunur: geç işlenen başvuru kaçmaz, alınmış olan yeniden eklenmez.
      const suz = b.son ? { filtering: JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: Math.floor((new Date(b.son) - GUN) / 1000) }]) } : {};
      for (const form of await hepsi(`${b.sayfa}/leadgen_forms`, { fields: 'id,name,questions' }, token))
        for (const lead of (await hepsi(`${form.id}/leads`, { fields: 'id,created_time,field_data,ad_name', ...suz }, token)).reverse()) await kaydet(a, form, lead);
      await q('UPDATE meta_form SET son=$2, hata=NULL, uyari_at=NULL WHERE agency_id=$1', [a, basla.toISOString()]);
    } catch (e) {
      console.error('meta form:', e.message); await q('UPDATE meta_form SET hata=$2 WHERE agency_id=$1', [a, clip(e.message, 300)]);
      // İzin koptuysa hemen, geçici sorun 3 saati aştıysa bir kez haber verilir.
      if (!b.uyari_at && (e.kopuk || Date.now() - new Date(b.son || b.created_at) > 3 * 3600e3)
        && await sendMail(a, { to: b.email, subject: 'Form başvuruları Arvela OS’a gelmiyor', kind: 'meta-form', html: ufuk({ baslik: 'Form bağlantısı çalışmıyor', metin: ['Instagram/Facebook formunu dolduranlar şu an Arvela OS’a düşmüyor. Başvurular Meta’da duruyor; yeniden bağlanınca hepsi alınır.'], dugme: ['Yeniden bağla', kok + SAYFA], not: 'Bu e-posta yalnız bağlantı durunca gelir.' }) }).catch(() => false))
        await q('UPDATE meta_form SET uyari_at=now() WHERE agency_id=$1', [a]);
    }
    await postala(a, b.email);
  }
  let calisir = null;
  const tur = () => calisir ||= (async () => { if (kurulu()) for (const b of await all('SELECT agency_id FROM meta_form')) await oku(b.agency_id); })().finally(() => { calisir = null; });
  const arka = () => tur().catch((e) => console.error('meta form turu:', e.message));
  if (!d.noTimer) { setTimeout(arka, 45e3).unref?.(); setInterval(arka, 5 * 60e3).unref?.(); }

  // ---------- sayfa ----------
  const imza = (ctx, son) => crypto.createHmac('sha256', turet('arvela-meta-form-durum')).update(`${ctx.user.id}:${ctx.session.csrf}:${son}`).digest('base64url');
  route('GET', SAYFA, async (ctx, res) => {
    need(ctx, 'admin'); const a = ctx.user.agency_id, f = csrfField(ctx), b = await one('SELECT m.*, u.email FROM meta_form m JOIN users u ON u.id=m.user_id WHERE m.agency_id=$1', [a]);
    const n = await one('SELECT count(*)::int n, max(geldi) son FROM meta_form_basvuru WHERE agency_id=$1', [a]);
    const hata = { izin: 'Facebook izni verilmedi.', sure: 'Bağlantı isteğinin süresi doldu; yeniden deneyin.', sayfa: 'Arvela sayfası bulunamadı. Facebook penceresinde Arvela sayfasını seçip yeniden deneyin.', baglanti: 'Facebook’a bağlanılamadı; biraz sonra yeniden deneyin.' }[ctx.url.searchParams.get('hata')];
    const bagla = (ad) => `<a class="btn gold" href="${SAYFA}/baglan">${ad}</a>`;
    const govde = !kurulu() ? '<section class="card"><p>Meta uygulama bilgileri sunucuda tanımlı değil.</p></section>'
      : !b ? `<section class="card"><h2>Facebook’a bağlanın</h2><p>Açılan pencerede Arvela sayfasını seçip izin verin. Bu bir kez yapılır.</p><div>${bagla('Facebook ile bağlan')}</div></section>`
        : `<section class="card"><h2>${badge(b.hata ? 'Çalışmıyor' : 'Çalışıyor', b.hata ? 'bad' : 'ok')}</h2>${b.hata ? `<p class="err">${h(b.hata)}</p>` : ''}
<dl class="kv"><dt class="muted">Alınan başvuru</dt><dd>${n.n}</dd><dt class="muted">Son başvuru</dt><dd>${n.son ? h(zaman(n.son)) : '—'}</dd><dt class="muted">Son okuma</dt><dd>${b.son ? h(zaman(b.son)) : '—'}</dd><dt class="muted">E-posta gittiği adres</dt><dd>${h(b.email)}</dd></dl>
<div class="row">${b.hata ? bagla('Yeniden bağla') : ''}<form method="post" action="${SAYFA}/oku">${f}<button class="ghost">Şimdi oku</button></form><form method="post" action="${SAYFA}/kaldir" data-confirm="Form bağlantısı kaldırılsın mı? Alınmış adaylar silinmez.">${f}<button class="ghost">Bağlantıyı kaldır</button></form></div></section>`;
    send(res, 200, layout(ctx, 'Form başvuruları', `<nav class="crumb"><a href="/ayarlar">Ayarlar</a></nav><div class="page-head"><div><h1>Form başvuruları</h1><p class="muted lead">Instagram ve Facebook formunu dolduran herkes satış hattına aday olarak düşer, size e-posta gelir.</p></div><a class="btn ghost" href="/satis?kaynak=meta">Başvuruları gör</a></div>${hata ? `<div class="err">${hata}</div>` : ''}${govde}`, '/ayarlar'));
  });
  route('GET', `${SAYFA}/baglan`, async (ctx, res) => {
    need(ctx, 'admin'); if (!kurulu()) return redirect(res, SAYFA); const son = Date.now() + 15 * 60e3;
    redirect(res, `https://www.facebook.com/v26.0/dialog/oauth?${new URLSearchParams({ client_id: env.META_APP_ID, redirect_uri: DONUS, response_type: 'code', config_id: env.META_FORM_CONFIG_ID, state: `${son}.${imza(ctx, son)}` })}`);
  });
  route('GET', `${SAYFA}/donus`, async (ctx, res) => {
    need(ctx, 'admin'); if (!kurulu()) return redirect(res, SAYFA); const sp = ctx.url.searchParams, [son, im] = String(sp.get('state') || '').split('.');
    if (!im || !(Number(son) > Date.now()) || !safeEqual(im, imza(ctx, son))) return redirect(res, `${SAYFA}?hata=sure`);
    if (!sp.get('code')) return redirect(res, `${SAYFA}?hata=izin`);
    try {
      const uyg = { client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET };
      const kisa = await graph('oauth/access_token', { ...uyg, redirect_uri: DONUS, code: sp.get('code') });
      const uzun = await graph('oauth/access_token', { ...uyg, grant_type: 'fb_exchange_token', fb_exchange_token: kisa.access_token });
      // Kişinin anahtarı saklanmaz; yalnız bu sayfanın anahtarı şifreli tutulur.
      const s = await graph(env.META_FORM_PAGE, { fields: 'id,access_token' }, uzun.access_token).catch((e) => { if (e.kopuk || /\(100\)/.test(e.message)) return {}; throw e; }); if (!s.access_token) return redirect(res, `${SAYFA}?hata=sayfa`);
      await q(`INSERT INTO meta_form (agency_id, user_id, sayfa, token_enc) VALUES ($1,$2,$3,$4) ON CONFLICT (agency_id) DO UPDATE SET user_id=$2, token_enc=$4, son=CASE WHEN meta_form.sayfa=$3 THEN meta_form.son END, sayfa=$3, hata=NULL, uyari_at=NULL`, [ctx.user.agency_id, ctx.user.id, s.id, seal(s.access_token, kasa)]);
    } catch (e) { console.error('meta form bağlantısı:', e.message); return redirect(res, `${SAYFA}?hata=baglanti`); }
    await audit(ctx, 'settings.update', { key: 'meta-form', durum: 'bagli' }); await arka(); redirect(res, SAYFA);
  });
  route('POST', `${SAYFA}/oku`, async (ctx, res) => { need(ctx, 'admin'); await arka(); redirect(res, SAYFA); });
  route('POST', `${SAYFA}/kaldir`, async (ctx, res) => { need(ctx, 'admin'); await q('DELETE FROM meta_form WHERE agency_id=$1', [ctx.user.agency_id]); await audit(ctx, 'settings.update', { key: 'meta-form', durum: 'kaldirildi' }); redirect(res, SAYFA); });
  return { tur };
}
