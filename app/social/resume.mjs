// Arvela Social — yarım kalan işler (0.19). Yayın ya da yeniden başlatma sırasında süren iş bir kez baştan denenir (db.mjs tries sütununu artırır);
// ikinci kesintide "hata" olur, böylece sunucuyu düşüren bir iş sonsuz döngüye girmez.
import { all } from './db.mjs';
export async function resumeJobs() {
  const jobs = await all(`SELECT id, kind FROM ai_jobs WHERE status='calisiyor' AND tries > 0 ORDER BY id`); const runs = await all(`SELECT id FROM agent_runs WHERE status='calisiyor' AND tries > 0 ORDER BY id`);
  if (!jobs.length && !runs.length) return 0;
  console.log(`yarım kalan ${jobs.length + runs.length} iş yeniden başlatılıyor`);
  const ai = await import('./ai.mjs'); const ag = await import('./agency-run.mjs'); const log = (e) => console.error('yarım kalan iş:', e.message);
  ai.runImages(jobs.filter(j => j.kind === 'gorsel').map(j => j.id)).catch(log);
  (async () => { for (const j of jobs.filter(j => j.kind === 'plan')) await ai.runPlan(j.id); for (const r of runs) await ag.runTask(r.id); })().catch(log);
  return jobs.length + runs.length;
}
