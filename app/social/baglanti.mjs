// Arvela Social — görev bağlantısı (0.17): kişi Hesabım'dan oluşturduğu anahtarla görevlerini TaskArvela'da da görür.
// Anahtar yalnız sahibinin sorumlu olduğu görevleri okur, bitti/açık bilgisini yazar; yalnız karması saklanır.
import { route, send, redirect, need, audit, ADMINS } from './server.mjs';
import { one, all, q } from './db.mjs';
import { esc, sha, token, fmtDateTime } from './lib.mjs';
import { csrf } from './ui.mjs';
import { canUse } from './plans.mjs';
import { OPEN } from './tasks-core.mjs';
import { canTasks } from './tasks-data.mjs';
import { setStatus } from './tasks.mjs';
import { base } from './notify.mjs';

const shown = new Map(); // yeni anahtar bir kez, sahibine gösterilir
const json = (res, status, o) => send(res, status, JSON.stringify(o), 'application/json', { 'Cache-Control': 'no-store' });

// Hesabım kartı
export async function keyCard(ctx) {
  if (!canTasks(ctx) || ctx.home) return '';
  const f = csrf(ctx); const k = await one('SELECT last_used FROM task_keys WHERE user_id=$1', [ctx.user.id]); const yeni = shown.get(ctx.user.id); shown.delete(ctx.user.id);
  return `<section class="card stack" id="gorev-baglantisi"><h2>Görev bağlantısı</h2><p class="muted" style="margin:0">Görevleriniz kendi görev uygulamanızda da görünür; orada bitirdiğiniz görev burada tamamlanır. Anahtar yalnız kendi görevlerinizi açar.</p>
${yeni && k ? `<div class="flash"><strong>Anahtar hazır.</strong> Şimdi kopyalayın; bir daha gösterilmez.<input id="gorev-anahtari" readonly value="${esc(yeni)}" aria-label="Anahtar" style="margin-top:8px"><button class="ghost" data-copy="#gorev-anahtari" style="margin-top:8px">Kopyala</button></div>` : ''}
${k ? `<p style="margin:0">${k.last_used ? `Son kullanım: ${fmtDateTime(k.last_used)}` : 'Açık, henüz kullanılmadı.'}</p><form method="post" action="/hesabim/gorev-anahtari/sil">${f}<button class="danger">Bağlantıyı kapat</button></form>` : `<form method="post" action="/hesabim/gorev-anahtari">${f}<button class="ghost">Anahtar oluştur</button></form>`}</section>`;
}

async function owner(ctx) {
  const m = /^Bearer (ast_[\w-]{40,50})$/.exec(ctx.req.headers.authorization || ''); if (!m) return null;
  const u = await one(`SELECT u.id, u.workspace_id, u.name, u.email, u.role, u.platform_admin, k.last_used FROM task_keys k JOIN users u ON u.id=k.user_id WHERE k.key_hash=$1 AND u.active AND u.role IN ('owner','editor')`, [sha(m[1])]); if (!u) return null;
  if (!u.last_used || Date.now() - u.last_used > 300_000) await q('UPDATE task_keys SET last_used=now() WHERE user_id=$1', [u.id]);
  ctx.user = u; ctx.ws = await one('SELECT * FROM workspaces WHERE id=$1', [u.workspace_id]); return u;
}
const MINE = `t.workspace_id=$1 AND EXISTS (SELECT 1 FROM task_people p WHERE p.task_id=t.id AND p.user_id=$2 AND p.role='sorumlu')`;
const durum = (res, st) => json(res, 200, { durum: OPEN.includes(st) ? 'acik' : 'bitti' });

export function register() {
  const api = (method, path, fn) => route(method, '/api/gorev-baglantisi' + path, async (ctx, res, p) => await owner(ctx) ? fn(ctx, res, p) : json(res, 401, { error: 'Anahtar geçersiz.' }), { open: true });
  const get = (ctx, id) => one(`SELECT t.*, (SELECT COALESCE(json_agg(json_build_object('id', p.user_id, 'role', p.role)), '[]') FROM task_people p WHERE p.task_id=t.id) people FROM tasks t WHERE ${MINE} AND t.id=$3`, [ctx.ws.id, ctx.user.id, Number(id) <= 2147483647 ? Number(id) : 0]);
  api('GET', '/ben', async (ctx, res) => json(res, 200, { ad: ctx.user.name }));
  api('GET', '/gorevler', async (ctx, res) => {
    const l = await all(`SELECT t.id, t.title, t.due_at, b.name brand FROM tasks t LEFT JOIN brands b ON b.id=t.brand_id WHERE ${MINE} AND t.status = ANY($3) ORDER BY t.id`, [ctx.ws.id, ctx.user.id, OPEN]);
    json(res, 200, { gorevler: l.map(t => ({ id: String(t.id), baslik: t.title, adres: `${base()}/gorev/${t.id}`, son_tarih: t.due_at, proje: t.brand })) });
  });
  api('GET', '/gorevler/:id', async (ctx, res, p) => { const t = await get(ctx, p.id); return t ? durum(res, t.status) : json(res, 404, { error: 'Görev bulunamadı.' }); });
  api('POST', '/gorevler/:id', async (ctx, res, p) => {
    const d = ctx.body.durum; if (d !== 'bitti' && d !== 'acik') return json(res, 400, { error: 'durum "bitti" ya da "acik" olmalı.' });
    const t = await get(ctx, p.id); if (!t) return json(res, 404, { error: 'Görev bulunamadı.' });
    if (!canUse(ctx.ws) && !ctx.user.platform_admin && !ADMINS.includes(ctx.user.email.toLowerCase())) return json(res, 402, { error: 'Arvela Social hesabı salt okunur.' });
    if (OPEN.includes(t.status) === (d === 'acik')) return durum(res, t.status); // aynı istek ikinci kez gelirse yazma
    const st = d === 'bitti' ? 'bitti' : 'yapilacak'; await setStatus(ctx, t, st); durum(res, st);
  });

  // Yönetici başka bir çalışma alanındayken anahtar oluşturamaz
  route('POST', '/hesabim/gorev-anahtari', async (ctx, res) => {
    need(ctx, 'owner', 'editor'); const key = 'ast_' + token(32);
    if (!ctx.home) {
      await q('INSERT INTO task_keys (user_id, key_hash) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET key_hash=EXCLUDED.key_hash, created_at=now(), last_used=NULL', [ctx.user.id, sha(key)]);
      shown.set(ctx.user.id, key); setTimeout(() => { if (shown.get(ctx.user.id) === key) shown.delete(ctx.user.id); }, 600_000).unref(); await audit(ctx, 'task_key.create');
    }
    redirect(res, '/hesabim#gorev-baglantisi');
  });
  route('POST', '/hesabim/gorev-anahtari/sil', async (ctx, res) => { need(ctx); await q('DELETE FROM task_keys WHERE user_id=$1', [ctx.user.id]); await audit(ctx, 'task_key.delete'); redirect(res, '/hesabim#gorev-baglantisi'); });
}
