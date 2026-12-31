// Arvela Social — Ajans katmanı çalışma zamanı: ajan işlerini başlatır, yürütür, belgeye çevirir; öz değerlendirme,
// dersler, kendini geliştirme ve otomatik pilot. İşler süreç içinde arka planda koşar (ai_jobs ile aynı model).
import { one, all, q, pool } from './db.mjs';
import { claude, MODEL, runPlan, openaiImage, imageReady, aiReady } from './ai.mjs';
import { claudeJson } from './llm.mjs';
import { saveImage } from './media.mjs';
import { PLATFORMS } from './plans.mjs';
import { AGENTS, TASKS, agentSystem, dnaProfilePrompt, reportPrompt, strategyPrompt, moodboardPrompt, promptPackPrompt, insightPrompt, improvePrompt,
  normalizeDoc, normalizeSelf, analyzeEngagement, autopilotActions, mockAgent, themeColors } from './agents-core.mjs';
import { dnaOf, approvedBody, latestDoc, lessonsFor, playbookFor, addLesson, brandState, catalogText, productsByIds, setupFor } from './agency-data.mjs';
import { productTags } from './scrape.mjs';

const MOCK = () => process.env.SOCIAL_AI_MOCK === '1';
export const DEEP_MODEL = () => process.env.SOCIAL_AI_MODEL_DEEP || 'claude-opus-5-5';
export const agencyReady = () => MOCK() || aiReady();

// Ajanı çağırır: sistem istemi = rol + çalışma notu + dersler; cevap JSON
export async function callAgent(wsId, agent, task, prompt, { brandId = null, deep = false, maxTokens = 6000, mockCtx = {} } = {}) {
  if (MOCK()) return { json: mockAgent(task, mockCtx), tok: { model: 'mock' } };
  const [pb, lessons] = await Promise.all([playbookFor(wsId, agent), lessonsFor(wsId, agent, brandId)]);
  // Derin işler (DNA profili, rapor, strateji) Opus'ta düşünerek; diğerleri Sonnet'te düşünmeden ve hızlı
  return claudeJson(claude, { system: agentSystem(agent, { playbook: pb?.notes, lessons }), prompt, maxTokens, model: deep ? DEEP_MODEL() : MODEL(),
    effort: task === 'dna_soru' ? 'low' : 'medium', think: deep });
}

const finish = (id, status, patch = {}) => q(`UPDATE agent_runs SET status=$1, output=$2, score=$3, self_review=$4, doc_id=$5, error=$6, model=COALESCE($7, model), in_tokens=$8, out_tokens=$9, done_at=now() WHERE id=$10`,
  [status, patch.output == null ? null : JSON.stringify(patch.output), patch.score ?? null, patch.self ? JSON.stringify(patch.self) : null, patch.doc ?? null, patch.error ?? null, patch.tok?.model || null, patch.tok?.in || null, patch.tok?.out || null, id]);

// Yeni iş: aynı markada aynı iş sürüyorsa yenisi açılmaz
export async function startRun({ wsId, brandId, task, input = {}, userId = null, trigger = 'elle', agent = null }) {
  const a = agent || TASKS[task]?.agent; if (!a) throw new Error('Bilinmeyen iş.');
  const busy = await one(`SELECT id FROM agent_runs WHERE workspace_id=$1 AND brand_id IS NOT DISTINCT FROM $2 AND task=$3 AND status='calisiyor' AND created_at > now() - interval '30 minutes'`, [wsId, brandId, task]);
  if (busy) return busy.id;
  const r = await one(`INSERT INTO agent_runs (workspace_id, brand_id, agent, task, input, trigger, created_by, model) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [wsId, brandId, a, task, JSON.stringify(input), trigger, userId, MOCK() ? 'mock' : MODEL()]);
  setImmediate(() => runTask(r.id).catch(e => console.error('ajan işi', r.id, e.message)));
  return r.id;
}

async function saveDoc(run, kind, body, title) {
  const v = (await one('SELECT COALESCE(max(version),0)::int v FROM agency_docs WHERE brand_id=$1 AND kind=$2', [run.brand_id, kind])).v + 1;
  // aynı türün onay bekleyen eski sürümleri arşive (yeni sürüm onların yerine geçer)
  await q(`UPDATE agency_docs SET status='arsiv' WHERE brand_id=$1 AND kind=$2 AND status IN ('taslak','onay','duzeltme')`, [run.brand_id, kind]);
  return one(`INSERT INTO agency_docs (workspace_id, brand_id, kind, version, status, title, body, agent, run_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [run.workspace_id, run.brand_id, kind, v, kind === 'icgoru' ? 'onaylandi' : 'onay', title, JSON.stringify(body), run.agent, run.id]);
}
const monthKey = (offset = 0) => { const d = new Date(Date.now() + 3 * 3600e3); const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1)); return x.toISOString().slice(0, 7); };

export async function runTask(id) {
  const run = await one('SELECT * FROM agent_runs WHERE id=$1', [id]); if (!run) return;
  const inp = run.input || {}; const ws = run.workspace_id;
  try {
    const brand = run.brand_id ? await one('SELECT * FROM brands WHERE id=$1', [run.brand_id]) : null;
    const accounts = brand ? await all('SELECT id, platform, kind, status, best_times FROM accounts WHERE brand_id=$1', [brand.id]) : [];
    const dna = brand ? await dnaOf(brand.id) : null;
    const docTask = async (kind, prompt, { deep = false, maxTokens = 8000, title, mockCtx } = {}) => {
      const { json, tok } = await callAgent(ws, run.agent, run.task, prompt, { brandId: run.brand_id, deep, maxTokens, mockCtx });
      const body = normalizeDoc(kind, json); if (!body) throw new Error('Ajanın çıktısı eksik geldi; tekrar deneyin.');
      const self = normalizeSelf(json); const doc = await saveDoc(run, kind, body, title(body));
      if (self.ders) await addLesson(ws, run.agent, self.ders, { brandId: run.brand_id, source: 'oz', runId: run.id });
      await finish(id, 'bitti', { output: { doc: doc.id }, score: self.puan, self, doc: doc.id, tok });
      return { doc, body };
    };
    switch (run.task) {
      case 'dna_profil': {
        if (!dna || (!(dna.answers || []).length && !brand.guide)) throw new Error('Önce DNA sorularını cevaplayın ya da hazır marka kılavuzunu ekleyin.');
        const { json, tok } = await callAgent(ws, 'analist', 'dna_profil', dnaProfilePrompt(brand, dna.answers || []), { brandId: brand.id, deep: true, maxTokens: 10000 });
        const body = normalizeDoc('dna', json); if (!body) throw new Error('DNA profili çıkarılamadı; tekrar deneyin.');
        const self = normalizeSelf(json);
        await q(`UPDATE brand_dna SET profile=$1, status='tamam', pending=NULL, done_at=now(), updated_at=now() WHERE id=$2`, [JSON.stringify(body), dna.id]);
        await applyDnaToBrand(brand, body, !!inp.fromGuide);
        if (self.ders) await addLesson(ws, 'analist', self.ders, { brandId: brand.id, runId: id });
        await finish(id, 'bitti', { output: { dna: dna.id }, score: self.puan, self, tok });
        break;
      }
      case 'rapor': {
        const ins = (await latestDoc(brand.id, 'icgoru'))?.body;
        await docTask('rapor', reportPrompt({ brand, dna, accounts, insights: ins ? JSON.stringify({ ozet: ins.ozet, oneriler: ins.oneriler }) : '', note: inp.note, catalog: await catalogText(brand.id, 30) }), { deep: true, maxTokens: 12000, title: (b) => b.baslik || `${brand.name} raporu` });
        break;
      }
      case 'strateji': {
        // Kılavuz zincirinde az önce yazılan rapor taslağı kullanılır; normalde onaylı rapor gerekir
        const report = inp.draft ? (await latestDoc(brand.id, 'rapor'))?.body : await approvedBody(brand.id, 'rapor'); if (!report) throw new Error('Önce raporu onaylayın.');
        const ins = (await latestDoc(brand.id, 'icgoru'))?.body;
        await docTask('strateji', strategyPrompt({ brand, dna, report, accounts, insights: ins ? JSON.stringify({ ozet: ins.ozet, guncelleme: ins.strateji_guncellemesi, oneriler: ins.oneriler }) : '', note: inp.note, catalog: await catalogText(brand.id, 30) }), { deep: true, maxTokens: 9000, title: (b) => b.ad || 'Strateji' });
        break;
      }
      case 'moodboard': {
        const strategy = await approvedBody(brand.id, 'strateji');
        await docTask('moodboard', moodboardPrompt({ brand, dna, strategy, note: inp.note, catalog: await catalogText(brand.id, 20) }), { maxTokens: 8000, title: (b) => `${b.temalar.length} tasarım teması` });
        break;
      }
      case 'istem': {
        const ids = (inp.posts || []).map(Number).filter(Number.isInteger).slice(0, 30);
        const posts = await all(`SELECT id, title, caption, visual_brief, format FROM posts WHERE id = ANY($1::int[]) AND brand_id=$2 ORDER BY scheduled_at`, [ids, brand.id]);
        if (!posts.length) throw new Error('İstem için gönderi seçin.');
        await docTask('istem', promptPackPrompt({ brand, dna, theme: dna?.theme, posts, engine: inp.engine, note: inp.note, products: await productsByIds(brand.id, productTags(posts.map(p => `${p.title} ${p.visual_brief}`).join(' ')).slice(0, 40)) }), { maxTokens: Math.min(16000, 1500 + posts.length * 600), title: () => `${posts.length} gönderi · ${inp.engine || 'chatgpt'}`, mockCtx: { posts } });
        break;
      }
      case 'icgoru': {
        const rows = await all(`SELECT t.post_id, t.published_at, t.metrics, a.platform, p.pillar, p.format, p.template, p.title, p.caption, p.hashtags FROM post_targets t JOIN posts p ON p.id=t.post_id JOIN accounts a ON a.id=t.account_id
          WHERE p.brand_id=$1 AND t.status='paylasildi' AND t.metrics IS NOT NULL AND t.published_at > now() - interval '60 days'`, [brand.id]);
        if (!rows.length) throw new Error('Henüz ölçülmüş paylaşım yok; kanalları bağlayıp paylaşım yapın.');
        const analysis = analyzeEngagement(rows); const strategy = await approvedBody(brand.id, 'strateji');
        const { body } = await docTask('icgoru', insightPrompt({ brand, analysis, strategy }), { maxTokens: 5000, title: (b) => `İçgörü · ${analysis.ornek} paylaşım` });
        await q('UPDATE agency_docs SET body = body || $1 WHERE run_id=$2', [JSON.stringify({ analiz: analysis }), id]);
        for (const d of body.dersler || []) await addLesson(ws, d.ajan, d.ders, { brandId: brand.id, source: 'performans', runId: id });
        break;
      }
      case 'plan': {
        const month = inp.month === 'gelecek' ? monthKey(1) : /^\d{4}-\d{2}$/.test(inp.month || '') ? inp.month : monthKey(0);
        const strategy = await approvedBody(brand.id, 'strateji');
        const weekly = (strategy?.yayin_ritmi || []).reduce((s, x) => s + (Number(x.haftalik) || 0), 0);
        const count = Math.max(4, Math.min(30, Number(inp.count) || (weekly ? Math.round(weekly * 4) : 12)));
        const plats = [...new Set(accounts.map(a => a.platform).filter(k => PLATFORMS[k]))]; const platforms = plats.length ? plats : ['instagram'];
        // Kesintiden sonra sürdürülen iş kendi alt işini bulur: bittiyse sonucunu kullanır, yarımsa onu sürdürür
        const prev = await one(`SELECT id, status FROM ai_jobs WHERE workspace_id=$1 AND kind='plan' AND input->>'agency_run'=$2 AND status<>'hata' ORDER BY id DESC LIMIT 1`, [ws, String(id)]);
        const job = prev || await one(`INSERT INTO ai_jobs (workspace_id, brand_id, kind, input, model, created_by) VALUES ($1,$2,'plan',$3,$4,$5) RETURNING id, status`,
          [ws, brand.id, JSON.stringify({ month, count, platforms, focus: inp.note || null, as: 'taslak', today: new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), agency_run: id }), MODEL(), run.created_by]);
        if (job.status !== 'bitti') await runPlan(job.id);
        const j = await one('SELECT status, output, error, in_tokens, out_tokens, model FROM ai_jobs WHERE id=$1', [job.id]);
        if (j.status !== 'bitti') throw new Error(j.error || 'Plan hazırlanamadı.');
        await finish(id, 'bitti', { output: { job: job.id, posts: j.output?.posts || [], month }, tok: { model: j.model, in: j.in_tokens, out: j.out_tokens } });
        break;
      }
      case 'gelistir': {
        const agent = inp.agent; if (!AGENTS[agent]) throw new Error('Ajan bulunamadı.');
        const runs = await all(`SELECT id, task, score, human_score, feedback, outcome, self_review FROM agent_runs WHERE workspace_id=$1 AND agent=$2 AND status='bitti' AND task<>'gelistir' ORDER BY id DESC LIMIT 15`, [ws, agent]);
        if (runs.length < 2) throw new Error('Kendini geliştirmek için en az 2 tamamlanmış iş gerekiyor.');
        const pb = await playbookFor(ws, agent); const lessons = await lessonsFor(ws, agent, null, 20);
        const { json, tok } = await callAgent(ws, agent, 'gelistir', improvePrompt({ agent, playbook: pb?.notes, runs, lessons }), { maxTokens: 3000 });
        const notes = String(json.calisma_notu || '').trim().slice(0, 1600); if (!notes) throw new Error('Çalışma notu üretilemedi.');
        const v = (await one('SELECT COALESCE(max(version),0)::int v FROM agent_playbooks WHERE workspace_id=$1 AND agent=$2', [ws, agent])).v + 1;
        await q('UPDATE agent_playbooks SET active=false WHERE workspace_id=$1 AND agent=$2', [ws, agent]);
        await q('INSERT INTO agent_playbooks (workspace_id, agent, version, notes, assessment, score, run_id) VALUES ($1,$2,$3,$4,$5,$6,$7)', [ws, agent, v, notes, String(json.degerlendirme || '').slice(0, 800), Math.min(10, Math.max(1, Math.round(Number(json.puan)) || 5)), id]);
        for (const l of (json.yeni_dersler || []).slice(0, 5)) await addLesson(ws, agent, l, { source: 'oz', runId: id });
        for (const l of (json.emekli_dersler || []).slice(0, 10)) await q('UPDATE agent_lessons SET active=false WHERE workspace_id=$1 AND agent=$2 AND lower(lesson)=lower($3) AND source<>$4', [ws, agent, String(l).slice(0, 300), 'insan']);
        await finish(id, 'bitti', { output: { version: v }, score: Math.round(Number(json.puan)) || null, self: { puan: Math.round(Number(json.puan)) || null, guclu: '', eksik: '', ders: String(json.degerlendirme || '').slice(0, 300) }, tok });
        break;
      }
      default: throw new Error('Bilinmeyen iş.');
    }
    // Zincir: kılavuzdan DNA → rapor → strateji gibi ardışık işler
    const chain = (Array.isArray(inp.chain) ? inp.chain : []).filter(t => ['rapor', 'strateji', 'moodboard'].includes(t));
    if (chain.length && brand) await startRun({ wsId: ws, brandId: brand.id, task: chain[0], input: { chain: chain.slice(1), draft: true, fromGuide: !!inp.fromGuide }, userId: run.created_by, trigger: run.trigger });
  } catch (e) { await finish(id, 'hata', { error: String(e.message || e).slice(0, 300) }); }
}

// DNA profilini marka kartına uygular (overwrite=false: yalnız boş alanlar)
export async function applyDnaToBrand(brand, p, overwrite) {
  const set = (cur, v) => (overwrite || !cur) && v ? v : cur;
  const audience = (p.personalar || []).map(x => `${x.ad}: ${x.profil}${x.ihtiyac ? ` — ihtiyaç: ${x.ihtiyac}` : ''}`).join('\n').slice(0, 1000);
  const voice = [p.ses?.ton, (p.ses?.yap || []).length ? 'Yap: ' + p.ses.yap.join('; ') : '', (p.ses?.yapma || []).length ? 'Yapma: ' + p.ses.yapma.join('; ') : '', (p.ses?.ornek_cumleler || []).length ? 'Örnek: ' + p.ses.ornek_cumleler.join(' / ') : ''].filter(Boolean).join('\n').slice(0, 2000);
  const pillars = (p.icerik_sutunlari || []).slice(0, 8);
  await q(`UPDATE brands SET offer=$1, audience=$2, voice_notes=$3, banned=$4, pillars=$5 WHERE id=$6`, [set(brand.offer, String(p.vaat || '').slice(0, 1000) || null), set(brand.audience, audience || null),
    set(brand.voice_notes, voice || null), set(brand.banned, (p.yasaklar || []).join('\n').slice(0, 1000) || null), JSON.stringify(overwrite || !(brand.pillars || []).length ? (pillars.length ? pillars : brand.pillars || []) : brand.pillars), brand.id]);
}
export async function applyTheme(brandId, theme) {
  const c = Object.fromEntries(Object.entries(themeColors(theme)).filter(([, v]) => v));
  await q(`UPDATE brands SET colors = colors || $1 WHERE id=$2`, [JSON.stringify(c), brandId]);
}

// Tema görselleri: dahili görsel motoruyla temanın ilk istemlerinden moodboard görseli (en çok 3)
export async function themeImages(ctx, brandId, theme, n = 3) {
  if (!imageReady()) throw new Error('Görsel üretimi bu sunucuda etkin değil.');
  const ids = [];
  for (const p of (theme.istemler || []).slice(0, n)) { const buf = await openaiImage(`${p}\nNo text, no logo, no watermark.`, '1024x1024'); const m = await saveImage(ctx, buf, `moodboard-${String(theme.ad).slice(0, 30)}.png`, 'ai', brandId); ids.push(m.id); }
  return ids;
}

// ---------- Otomatik pilot ----------
async function improveDue(wsId) {
  const rows = await all(`SELECT r.agent, count(*)::int n FROM agent_runs r WHERE r.workspace_id=$1 AND r.status='bitti' AND r.task<>'gelistir'
    AND r.created_at > COALESCE((SELECT max(created_at) FROM agent_playbooks p WHERE p.workspace_id=$1 AND p.agent=r.agent), 'epoch') GROUP BY r.agent`, [wsId]);
  const recent = new Set((await all(`SELECT DISTINCT input->>'agent' a FROM agent_runs WHERE workspace_id=$1 AND task='gelistir' AND created_at > now() - interval '7 days'`, [wsId])).map(r => r.a));
  return rows.filter(r => r.n >= 3 && !recent.has(r.agent)).map(r => r.agent);
}
export async function autopilotTick({ only = null } = {}) {
  if (!agencyReady()) return [];
  const lc = await pool.connect(); // oturum düzeyi kilit: aynı bağlantıda alınıp bırakılır
  const started = [];
  try {
    if (!(await lc.query('SELECT pg_try_advisory_lock(51515) ok')).rows[0].ok) return [];
    try {
    const pilots = await all(`SELECT a.*, b.name FROM autopilot a JOIN brands b ON b.id=a.brand_id WHERE a.active${only ? ' AND a.brand_id=$1' : ''}`, only ? [only] : []);
    const dueCache = new Map();
    for (const p of pilots) {
      if (!dueCache.has(p.workspace_id)) dueCache.set(p.workspace_id, await improveDue(p.workspace_id));
      const su = await setupFor(p.brand_id); if (su && !su.ready) { await q('UPDATE autopilot SET last_tick=now(), last_note=$1 WHERE brand_id=$2', ['Marka kurulumu eksik (logo ve marka görselleri); kurulum bitince devam eder', p.brand_id]); continue; }
      const s = await brandState(p.brand_id); s.improveDue = dueCache.get(p.workspace_id);
      const actions = autopilotActions(s, { settings: p.settings || {} }); const notes = [];
      for (const a of actions) {
        const brandId = a.task === 'gelistir' ? null : p.brand_id;
        // aynı iş son 6 saatte hata verdiyse tekrar deneme (döngüyü önler)
        const recent = await one(`SELECT 1 FROM agent_runs WHERE workspace_id=$1 AND brand_id IS NOT DISTINCT FROM $2 AND task=$3 AND (status='calisiyor' OR created_at > now() - interval '6 hours') LIMIT 1`, [p.workspace_id, brandId, a.task]);
        if (recent) continue;
        if (a.task === 'gelistir') dueCache.set(p.workspace_id, dueCache.get(p.workspace_id).filter(x => x !== a.agent));
        const id = await startRun({ wsId: p.workspace_id, brandId, task: a.task, input: { month: a.month, agent: a.agent }, trigger: 'otopilot', agent: a.task === 'gelistir' ? a.agent : null });
        started.push(id); notes.push(TASKS[a.task].name);
      }
      await q('UPDATE autopilot SET last_tick=now(), last_note=$1 WHERE brand_id=$2', [notes.length ? `Başlatıldı: ${notes.join(', ')}` : 'Bekleyen iş yok ya da onayınız bekleniyor', p.brand_id]);
    }
    } finally { await lc.query('SELECT pg_advisory_unlock(51515)').catch(() => {}); }
  } finally { lc.release(); }
  return started;
}
export function startAutopilot() {
  const every = Math.max(5, Number(process.env.SOCIAL_AUTOPILOT_MIN || 30)) * 60_000;
  setTimeout(() => autopilotTick().catch(e => console.error('otomatik pilot', e.message)), 90_000);
  setInterval(() => autopilotTick().catch(e => console.error('otomatik pilot', e.message)), every).unref?.();
}
