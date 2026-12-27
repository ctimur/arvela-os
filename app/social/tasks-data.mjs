// Arvela Social — görev sorguları (0.15). Her sorgu çalışma alanı ve kişi kapsamlıdır.
import { one, all, q } from './db.mjs';
import { clip } from './lib.mjs';
import { TABS, OPEN, scopeSql, refOf } from './tasks-core.mjs';

const owner = (ctx) => ctx.user.role === 'owner';
export const canTasks = (ctx) => ctx.user && ctx.user.role !== 'approver'; // onaylayıcı (müşteri) görevleri görmez
export const members = (ctx) => all(`SELECT id, name, email FROM users WHERE workspace_id=$1 AND active AND role IN ('owner','editor') ORDER BY lower(name), id`, [ctx.ws.id]);

const PEOPLE = `(SELECT COALESCE(json_agg(json_build_object('id', u.id, 'name', u.name, 'role', p.role) ORDER BY p.role, lower(u.name)), '[]') FROM task_people p JOIN users u ON u.id=p.user_id WHERE p.task_id=t.id)`;
const COLS = `t.*, b.name brand, c.name creator, ${PEOPLE} people, (SELECT count(*)::int FROM task_comments x WHERE x.task_id=t.id) ncom, (SELECT count(*)::int FROM task_files x WHERE x.task_id=t.id) nfile`;
const FROM = 'FROM tasks t LEFT JOIN brands b ON b.id=t.brand_id LEFT JOIN users c ON c.id=t.created_by';

export const getTask = (ctx, id) => one(`SELECT ${COLS} ${FROM} WHERE ${scopeSql(owner(ctx))} AND t.id=$3`, [ctx.ws.id, ctx.user.id, id]);

// f: { q, kisi, oncelik, marka, durum, from, to }
export function listTasks(ctx, tab, f = {}, limit = 200) {
  const p = [ctx.ws.id, ctx.user.id, OPEN]; const w = [scopeSql(owner(ctx)), TABS[tab][2], '$3::text[] IS NOT NULL']; const add = (sql, v) => { p.push(v); w.push(sql.replaceAll('?', '$' + p.length)); };
  if (f.q) add(`(t.title ILIKE ? OR t.notes ILIKE ? OR t.ref_label ILIKE ?)`, `%${String(f.q).replace(/[\\%_]/g, '\\$&')}%`);
  if (f.kisi) add(`EXISTS (SELECT 1 FROM task_people k WHERE k.task_id=t.id AND k.user_id=? AND k.role='sorumlu')`, f.kisi);
  if (f.oncelik) add('t.priority=?', f.oncelik); if (f.marka) add('t.brand_id=?', f.marka); if (f.durum) add('t.status=?', f.durum);
  if (f.from) { add('t.due_at >= ?', f.from); add('t.due_at < ?', f.to); }
  return all(`SELECT ${COLS} ${FROM} WHERE ${w.join(' AND ')} ORDER BY ${tab === 'tamam' ? 't.done_at DESC NULLS LAST, t.updated_at DESC' : `t.due_at NULLS LAST, array_position(ARRAY['acil','yuksek','normal','dusuk'], t.priority), t.id DESC`} LIMIT ${Number(limit)}`, p);
}

export const counts = (ctx) => one(`SELECT count(*) FILTER (WHERE m AND o)::int acik, count(*) FILTER (WHERE m AND o AND due_at < now())::int geciken,
    count(*) FILTER (WHERE m AND o AND (due_at AT TIME ZONE 'Europe/Istanbul')::date = (now() AT TIME ZONE 'Europe/Istanbul')::date)::int bugun,
    count(*) FILTER (WHERE o AND created_by=$2 AND other)::int verdigim, count(*) FILTER (WHERE m AND status='bitti' AND done_at > now() - interval '7 days')::int bitti
  FROM (SELECT t.status, t.due_at, t.done_at, t.created_by, t.status = ANY($3) o,
      EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$2 AND x.role='sorumlu') m, EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id<>$2 AND x.role='sorumlu') other
    FROM tasks t WHERE t.workspace_id=$1) z`, [ctx.ws.id, ctx.user.id, OPEN]);

// Ekip yükü: kişi başına açık, geciken, son 7 günde biten
export const load = (ctx) => all(`SELECT u.id, u.name, count(t.id) FILTER (WHERE t.status = ANY($2))::int acik, count(t.id) FILTER (WHERE t.status = ANY($2) AND t.due_at < now())::int geciken,
    count(t.id) FILTER (WHERE t.status='bitti' AND t.done_at > now() - interval '7 days')::int bitti
  FROM users u LEFT JOIN task_people p ON p.user_id=u.id AND p.role='sorumlu' LEFT JOIN tasks t ON t.id=p.task_id AND t.workspace_id=$1
  WHERE u.workspace_id=$1 AND u.active AND u.role IN ('owner','editor') GROUP BY u.id, u.name ORDER BY acik DESC, lower(u.name)`, [ctx.ws.id, OPEN]);

// Her sayfada: menü sayacı, sıradaki işler ve bu sayfaya bağlı görevler
export async function pageTasks(ctx) {
  if (!canTasks(ctx)) return null;
  const ref = refOf(ctx.url.pathname);
  const [n, rows] = await Promise.all([counts(ctx), ref ? all(`SELECT ${COLS} ${FROM} WHERE ${scopeSql(owner(ctx))} AND t.ref_url=$3 AND ($4::int IS NULL OR t.brand_id IS NULL OR t.brand_id=$4) ORDER BY t.status <> ALL($5), t.due_at NULLS LAST, t.id DESC LIMIT 30`,
    [ctx.ws.id, ctx.user.id, ref.path, ref.type === 'sayfa' ? ctx.brand?.id || null : null, OPEN]) : []]);
  const today = ctx.url.pathname === '/' && (n.geciken || n.bugun) ? await all(`SELECT ${COLS} ${FROM} WHERE t.workspace_id=$1 AND t.status = ANY($3) AND t.due_at < ((now() AT TIME ZONE 'Europe/Istanbul')::date + 1)::timestamp AT TIME ZONE 'Europe/Istanbul'
    AND EXISTS (SELECT 1 FROM task_people x WHERE x.task_id=t.id AND x.user_id=$2 AND x.role='sorumlu') ORDER BY t.due_at LIMIT 6`, [ctx.ws.id, ctx.user.id, OPEN]) : [];
  return { ...n, ref, rows, today };
}
// Ekranda uyarı: son tarihi 30 dakika içinde dolacak, son 24 saatte dolmuş ya da hatırlatma zamanı gelmiş görevlerim
export const alerts = (ctx) => all(`SELECT t.id, t.title, t.status, t.due_at, t.remind_at, t.ref_label FROM tasks t JOIN task_people p ON p.task_id=t.id AND p.user_id=$2 AND p.role='sorumlu'
  WHERE t.workspace_id=$1 AND t.status = ANY($3) AND ((t.due_at BETWEEN now() - interval '24 hours' AND now() + interval '30 minutes') OR (t.remind_at BETWEEN now() - interval '24 hours' AND now())) ORDER BY t.due_at NULLS LAST LIMIT 6`, [ctx.ws.id, ctx.user.id, OPEN]);

export async function setPeople(id, role, ids) {
  await q('DELETE FROM task_people WHERE task_id=$1 AND role=$2 AND user_id <> ALL($3::int[])', [id, role, ids]);
  await q('INSERT INTO task_people (task_id, user_id, role) SELECT $1, x, $2 FROM unnest($3::int[]) x ON CONFLICT DO NOTHING', [id, role, ids]);
}
export const hist = (t, user, action, { field = null, old = null, neu = null } = {}) => q('INSERT INTO task_history (workspace_id, task_id, task_title, user_id, author, action, field, old_v, new_v) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
  [t.workspace_id, t.id, clip(t.title, 250), user?.id || null, user?.name || 'Sistem', action, field, clip(old, 2000), clip(neu, 2000)]);
