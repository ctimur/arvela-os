// Arvela Social — onayın güvencesi (0.19): onaylanan ne ise yayına o çıkar.
// Görseli değişen onaylı gönderi yeniden onay kuyruğuna döner (metin/zaman değişikliği posts.mjs ve studio.mjs içinde taslağa alır).
import { one, q } from './db.mjs';
import { limits } from './plans.mjs';

export async function mediaChanged(postId, { actorId = null, actorName = 'Arvela Social' } = {}) {
  const w = await one('SELECT w.* FROM posts p JOIN workspaces w ON w.id=p.workspace_id WHERE p.id=$1', [postId]); if (!w || !limits(w).approvals) return false;
  const p = await one(`UPDATE posts SET status='onay', publish_error=NULL, updated_at=now() WHERE id=$1 AND status='onaylandi' RETURNING *, (SELECT name FROM brands b WHERE b.id=posts.brand_id) brand`, [postId]); if (!p) return false;
  await q(`INSERT INTO post_notes (post_id, user_id, author, kind, body) VALUES ($1,$2,$3,'durum','Onaylı gönderinin görseli değişti; yeniden onay gerekiyor.')`, [p.id, actorId, actorName]);
  const { onStatus } = await import('./notify.mjs'); // döngüsel içe aktarmayı önlemek için çalışma anında
  await onStatus({ ...w, lim: limits(w) }, p, 'onay', { actorId, actorName }); return true;
}
export const byUser = (ctx) => ({ actorId: ctx.user?.id || null, actorName: ctx.user?.name || 'Arvela Social' });
