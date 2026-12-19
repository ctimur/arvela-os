// Arvela Social — Ajans katmanı veri yardımcıları: marka durumu, belgeler, dersler, çalışma notları, plan bağlamı.
import { one, all, q } from './db.mjs';
import { AGENTS, agencyContextText } from './agents-core.mjs';
import { catalogBrief } from './scrape.mjs';
import { setupStatus } from './setup-core.mjs';

export const dnaOf = (brandId) => one('SELECT * FROM brand_dna WHERE brand_id=$1', [brandId]);
// Bir türün geçerli belgesi: onaylı son sürüm; yoksa arşivlenmemiş son sürüm
export async function currentDoc(brandId, kind) {
  return (await one(`SELECT * FROM agency_docs WHERE brand_id=$1 AND kind=$2 AND status='onaylandi' ORDER BY id DESC LIMIT 1`, [brandId, kind]))
    || one(`SELECT * FROM agency_docs WHERE brand_id=$1 AND kind=$2 AND status<>'arsiv' ORDER BY id DESC LIMIT 1`, [brandId, kind]);
}
export const latestDoc = (brandId, kind) => one(`SELECT * FROM agency_docs WHERE brand_id=$1 AND kind=$2 AND status<>'arsiv' ORDER BY id DESC LIMIT 1`, [brandId, kind]);
export const approvedBody = async (brandId, kind) => (await one(`SELECT body FROM agency_docs WHERE brand_id=$1 AND kind=$2 AND status='onaylandi' ORDER BY id DESC LIMIT 1`, [brandId, kind]))?.body || null;

export async function lessonsFor(wsId, agent, brandId = null, n = 12) {
  return (await all(`SELECT lesson FROM agent_lessons WHERE workspace_id=$1 AND agent=$2 AND active AND (brand_id IS NULL OR brand_id=$3) ORDER BY (source='insan') DESC, id DESC LIMIT $4`, [wsId, agent, brandId, n])).map(r => r.lesson);
}
export const playbookFor = async (wsId, agent) => (await one(`SELECT * FROM agent_playbooks WHERE workspace_id=$1 AND agent=$2 AND active ORDER BY version DESC LIMIT 1`, [wsId, agent])) || null;
export async function addLesson(wsId, agent, lesson, { brandId = null, source = 'oz', runId = null } = {}) {
  const t = String(lesson || '').trim().slice(0, 300); if (!t || !AGENTS[agent]) return;
  if (await one('SELECT 1 FROM agent_lessons WHERE workspace_id=$1 AND agent=$2 AND active AND lower(lesson)=lower($3)', [wsId, agent, t])) return;
  await q('INSERT INTO agent_lessons (workspace_id, agent, brand_id, lesson, source, run_id) VALUES ($1,$2,$3,$4,$5,$6)', [wsId, agent, brandId, t, source, runId]);
  // Öz dersler birikmesin: ajan başına en yeni 20 öz ders etkin kalır (yönetici ve performans dersleri korunur)
  await q(`UPDATE agent_lessons SET active=false WHERE workspace_id=$1 AND agent=$2 AND source='oz' AND active AND id NOT IN (SELECT id FROM agent_lessons WHERE workspace_id=$1 AND agent=$2 AND source='oz' AND active ORDER BY id DESC LIMIT 20)`, [wsId, agent]);
}

// İçerik planına giden bağlam (ai.mjs runPlan kullanır)
export async function agencyContext(wsId, brandId) {
  const [dna, strategy, insight, lessons] = await Promise.all([dnaOf(brandId), approvedBody(brandId, 'strateji'), approvedBody(brandId, 'icgoru').then(b => b) , lessonsFor(wsId, 'icerik', brandId, 8)]);
  const lastInsight = insight || (await latestDoc(brandId, 'icgoru'))?.body || null;
  const cat = await catalogText(brandId);
  return [agencyContextText({ dna: dna?.status === 'tamam' ? dna : null, strategy, theme: dna?.theme || null, insight: lastInsight, lessons }), cat].filter(Boolean).join('\n\n');
}
// Ürün kataloğu özeti (her çağrıda kategorilere dengeli, karışık bir seçki; ajanlar farklı ürünleri görür)
export async function catalogText(brandId, n = 40) {
  const rows = await all(`SELECT id, name, category, price FROM products WHERE brand_id=$1 AND active ORDER BY random() LIMIT 600`, [brandId]).catch(() => []);
  if (!rows.length) return '';
  const total = (await one('SELECT count(*)::int n FROM products WHERE brand_id=$1 AND active', [brandId])).n;
  return catalogBrief(rows, n).replace(/\((\d+) ürün,/, `(${total} ürün,`);
}
// Gönderilerdeki [U<id>] etiketlerinden ürünler (istemlere gerçek fotoğraf referansı)
export const productsByIds = (brandId, ids) => ids.length ? all(`SELECT id, name, category, url, images FROM products WHERE brand_id=$1 AND id = ANY($2::int[])`, [brandId, ids]) : Promise.resolve([]);

// Süreç hattı için marka durumu
export async function brandState(brandId) {
  const [dna, rapor, strateji, moodboard, icgoru] = await Promise.all([dnaOf(brandId), currentDoc(brandId, 'rapor'), currentDoc(brandId, 'strateji'), currentDoc(brandId, 'moodboard'), latestDoc(brandId, 'icgoru')]);
  const c = await one(`SELECT
      count(*) FILTER (WHERE status<>'iptal' AND date_trunc('month', scheduled_at) = date_trunc('month', now()))::int month_posts,
      count(*) FILTER (WHERE status<>'iptal' AND date_trunc('month', scheduled_at) = date_trunc('month', now() + interval '1 month'))::int next_posts,
      count(*) FILTER (WHERE status IN ('fikir','taslak','onay','duzeltme','onaylandi') AND scheduled_at >= now() - interval '1 day' AND cardinality(media_ids)=0)::int need_media,
      count(*) FILTER (WHERE status='onay')::int waiting,
      count(*) FILTER (WHERE status IN ('taslak','duzeltme') AND (scheduled_at IS NULL OR scheduled_at >= now() - interval '1 day'))::int drafts,
      count(*) FILTER (WHERE status='onaylandi' AND scheduled_at >= now())::int approved_upcoming,
      count(*) FILTER (WHERE status='paylasildi' AND published_at > now() - interval '30 days')::int published30
    FROM posts WHERE brand_id=$1`, [brandId]);
  const m = await one(`SELECT count(*)::int n FROM post_targets t JOIN posts p ON p.id=t.post_id WHERE p.brand_id=$1 AND t.metrics IS NOT NULL AND t.published_at > now() - interval '60 days'`, [brandId]);
  return { dna: dna ? dna.status : 'yok', dnaRow: dna, rapor, strateji, moodboard, icgoru, monthPosts: c.month_posts, nextMonthPosts: c.next_posts, needMedia: c.need_media,
    approvedWaiting: c.waiting, drafts: c.drafts, approvedUpcoming: c.approved_upcoming, published30: c.published30, metricsCount: m.n,
    insightAgeDays: icgoru ? Math.floor((Date.now() - new Date(icgoru.created_at)) / 864e5) : null };
}

// Marka kurulumu (0.11): logo ve en az 3 marka görseli zorunlu
export async function setupFor(brandId) {
  const b = await one('SELECT * FROM brands WHERE id=$1', [brandId]); if (!b) return null;
  const n = await one(`SELECT (SELECT count(*) FROM media WHERE brand_id=$1 AND kind='upload')::int visuals, (SELECT count(*) FROM accounts WHERE brand_id=$1)::int accounts`, [brandId]);
  return { ...setupStatus(b, n), brand: b };
}

// Sayfa rehberinin "Sıradaki adım" çubuğu için marka durumu (guide.mjs flowNext girdisi)
export async function flowFor(ctx) {
  const b = ctx.brand; if (!b) return null;
  const [s, setup, x] = await Promise.all([brandState(b.id), setupFor(b.id), one(`SELECT (SELECT count(*) FROM accounts WHERE brand_id=$1)::int accounts, (SELECT count(*) FROM accounts WHERE brand_id=$1 AND kind IS NOT NULL AND status='bagli')::int connected,
    (SELECT count(*) FROM posts WHERE brand_id=$1 AND status<>'iptal')::int posts, (SELECT (offer IS NOT NULL AND audience IS NOT NULL) FROM brands WHERE id=$1) voice`, [b.id])]);
  return { ...s, setup, accounts: x.accounts, connected: x.connected, posts: x.posts, voiceOk: !!x.voice, consent: !!ctx.ws?.ai_consent_at, approvals: !!ctx.lim?.approvals, brandId: b.id, day: new Date(Date.now() + 3 * 3600e3).getUTCDate() };
}
