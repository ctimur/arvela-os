// Arvela Social — veritabanı: Arvela OS ile aynı PostgreSQL sunucusunda ayrı "social" veritabanı.
import pg from 'pg';

const URL = process.env.SOCIAL_DATABASE_URL || process.env.DATABASE_URL || 'postgres://localhost/social';
export let pool;
export const q = (t, p) => pool.query(t, p);
export const all = async (t, p) => (await pool.query(t, p)).rows;
export const one = async (t, p) => (await pool.query(t, p)).rows[0] || null;
export async function withTx(fn) {
  const c = await pool.connect();
  try { await c.query('BEGIN'); const r = await fn((t, p) => c.query(t, p)); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
}

// Veritabanı yoksa oluşturur (aynı kullanıcı, "postgres" veritabanı üzerinden).
export async function ensureDatabase() {
  const u = new globalThis.URL(URL); const name = u.pathname.slice(1);
  if (!/^[a-z_][a-z0-9_]{0,40}$/.test(name)) throw new Error('veritabanı adı geçersiz');
  const admin = new globalThis.URL(URL); admin.pathname = '/postgres';
  const c = new pg.Client({ connectionString: admin.toString() });
  try { await c.connect(); const r = await c.query('SELECT 1 FROM pg_database WHERE datname=$1', [name]); if (!r.rowCount) { await c.query(`CREATE DATABASE ${name}`); console.log('veritabanı oluşturuldu:', name); } }
  catch (e) { console.error('veritabanı denetlenemedi:', e.message); } finally { await c.end().catch(() => {}); }
  pool = new pg.Pool({ connectionString: URL, max: 8 });
  if (typeof pool.on === 'function') pool.on('connect', (c) => { c.query(`SET timezone TO 'Europe/Istanbul'`).catch(() => {}); });
}

// Yarım kalan iş bir kez sürdürülür (resume.mjs); yeniden kesilen ya da eski olan "hata" olur
async function keepOnce(table, ok) {
  await q(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS tries INT NOT NULL DEFAULT 0`);
  await q(`UPDATE ${table} SET status='hata', error='Sunucu yeniden başladı; lütfen tekrar deneyin.', done_at=now() WHERE status='calisiyor' AND NOT (tries = 0 AND ${ok})`);
  await q(`UPDATE ${table} SET tries = tries + 1 WHERE status='calisiyor'`);
}
export async function migrate() {
  // Ay başı ve gün hesapları İstanbul saatine göre (yeni bağlantılarda geçerli)
  await q(`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'Europe/Istanbul'); END $$`);
  await q(`CREATE TABLE IF NOT EXISTS workspaces (id SERIAL PRIMARY KEY, name TEXT NOT NULL, plan TEXT CHECK (plan IN ('solo','business','agency')),
    status TEXT NOT NULL DEFAULT 'deneme' CHECK (status IN ('deneme','aktif','odeme','askida')), trial_ends DATE, paid_until DATE, extra_brands INT NOT NULL DEFAULT 0,
    editor_service BOOLEAN NOT NULL DEFAULT false, requested_plan TEXT, billing JSONB, arvela_client_id INT, note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner','editor','approver')), pass_hash TEXT NOT NULL, active BOOLEAN NOT NULL DEFAULT true,
    invite_hash TEXT, invite_expires TIMESTAMPTZ, last_login TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL)`);
  await q(`CREATE TABLE IF NOT EXISTS brands (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, name TEXT NOT NULL, sector TEXT, website TEXT,
    audience TEXT, offer TEXT, tone TEXT, voice_notes TEXT, banned TEXT, pillars JSONB NOT NULL DEFAULT '[]', colors JSONB NOT NULL DEFAULT '{}', font TEXT NOT NULL DEFAULT 'modern',
    logo_id INT, emoji BOOLEAN NOT NULL DEFAULT true, language TEXT NOT NULL DEFAULT 'tr', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE, platform TEXT NOT NULL, handle TEXT NOT NULL,
    best_times TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS media (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT REFERENCES brands(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'upload' CHECK (kind IN ('upload','render','ai','logo')), mime TEXT NOT NULL, bytes BYTEA NOT NULL, name TEXT, size INT, created_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS posts (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    platforms TEXT[] NOT NULL DEFAULT '{}', scheduled_at TIMESTAMPTZ, status TEXT NOT NULL DEFAULT 'taslak' CHECK (status IN ('fikir','taslak','onay','duzeltme','onaylandi','paylasildi','iptal')),
    title TEXT, caption TEXT, hashtags TEXT, first_comment TEXT, visual_brief TEXT, pillar TEXT, format TEXT NOT NULL DEFAULT 'kare', template TEXT, template_data JSONB NOT NULL DEFAULT '{}',
    media_ids INT[] NOT NULL DEFAULT '{}', notes TEXT, ai BOOLEAN NOT NULL DEFAULT false, created_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), published_at TIMESTAMPTZ, published_by INT REFERENCES users(id) ON DELETE SET NULL, reminded_at TIMESTAMPTZ)`);
  await q(`CREATE INDEX IF NOT EXISTS posts_brand_time ON posts(brand_id, scheduled_at)`);
  await q(`CREATE TABLE IF NOT EXISTS post_notes (id SERIAL PRIMARY KEY, post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id INT REFERENCES users(id) ON DELETE SET NULL,
    author TEXT, kind TEXT NOT NULL DEFAULT 'not', body TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS audit (id SERIAL PRIMARY KEY, workspace_id INT, user_id INT, action TEXT NOT NULL, detail JSONB, at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`);
  // Faz 2 (0.32): yapay zekâ işleri, KVKK açık rızası, müşteri onay bağlantıları, e-posta tercihi
  await q(`CREATE TABLE IF NOT EXISTS ai_jobs (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT REFERENCES brands(id) ON DELETE CASCADE,
    post_id INT REFERENCES posts(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('plan','metin','gorsel')), status TEXT NOT NULL DEFAULT 'calisiyor' CHECK (status IN ('calisiyor','bitti','hata')),
    input JSONB NOT NULL DEFAULT '{}', output JSONB, error TEXT, model TEXT, in_tokens INT, out_tokens INT, created_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), done_at TIMESTAMPTZ)`);
  await q(`CREATE INDEX IF NOT EXISTS ai_jobs_ws_time ON ai_jobs(workspace_id, created_at)`);
  await q(`ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS ai_consent_at TIMESTAMPTZ`);
  await q(`ALTER TABLE workspaces ADD COLUMN IF NOT EXISTS ai_consent_by INT`);
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS mail_off BOOLEAN NOT NULL DEFAULT false`);
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS platform_admin BOOLEAN NOT NULL DEFAULT false`); // 0.10: veritabanındaki platform yöneticisi
  await q(`ALTER TABLE media ADD COLUMN IF NOT EXISTS qc JSONB`); // 0.13: yapay zekâ görselinin kalite kontrolü (puan, sorunlar)
  await q(`CREATE TABLE IF NOT EXISTS approval_links (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE, label TEXT NOT NULL, email TEXT, created_by INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), revoked_at TIMESTAMPTZ, last_used_at TIMESTAMPTZ)`);
  await keepOnce('ai_jobs', `kind IN ('plan','gorsel') AND created_at > now() - interval '3 hours'`); // metin önerisi isteğin içinde beklenir, sonradan sürdürülmez
  // Faz 3 (0.33): insan editör kontrolü (SAAS-06), aylık rapor e-postası
  await q(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS editor_status TEXT CHECK (editor_status IN ('bekliyor','kontrol_edildi'))`);
  await q(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS editor_checked_at TIMESTAMPTZ`);
  await q(`CREATE INDEX IF NOT EXISTS posts_editor_queue ON posts(editor_status) WHERE editor_status='bekliyor'`);
  // Kanallar ve otomatik paylaşım (0.4): bağlı hesaplar, OAuth durumları, kanal başına paylaşım sonucu, etiketler, imzalar, tekrar
  for (const c of ['kind TEXT', 'external_id TEXT', 'name TEXT', 'avatar TEXT', 'token_enc TEXT', 'token_expires TIMESTAMPTZ', `status TEXT NOT NULL DEFAULT 'manuel'`, 'last_error TEXT',
    'followers INT', 'followers_at TIMESTAMPTZ', 'connected_by INT', 'connected_at TIMESTAMPTZ', 'page_id TEXT']) await q(`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS ${c}`);
  await q(`CREATE UNIQUE INDEX IF NOT EXISTS accounts_ext ON accounts(brand_id, kind, external_id) WHERE external_id IS NOT NULL`);
  await q(`CREATE TABLE IF NOT EXISTS oauth_states (id SERIAL PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, payload_enc TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), used_at TIMESTAMPTZ)`);
  await q(`DELETE FROM oauth_states WHERE created_at < now() - interval '1 day'`);
  for (const c of [`account_ids INT[] NOT NULL DEFAULT '{}'`, `publish_mode TEXT NOT NULL DEFAULT 'elle'`, `tags TEXT[] NOT NULL DEFAULT '{}'`, 'repeat_rule TEXT', 'repeat_until DATE', 'repeat_of INT', 'publish_error TEXT', 'locked_at TIMESTAMPTZ'])
    await q(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS ${c}`);
  await q(`CREATE TABLE IF NOT EXISTS post_targets (id SERIAL PRIMARY KEY, post_id INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, account_id INT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'bekliyor' CHECK (status IN ('bekliyor','paylasildi','hata')), external_id TEXT, url TEXT, error TEXT, attempts INT NOT NULL DEFAULT 0, next_try TIMESTAMPTZ,
    published_at TIMESTAMPTZ, metrics JSONB, metrics_at TIMESTAMPTZ, UNIQUE (post_id, account_id))`);
  await q(`CREATE INDEX IF NOT EXISTS posts_due ON posts(scheduled_at) WHERE publish_mode='otomatik' AND status='onaylandi'`);
  await q(`CREATE TABLE IF NOT EXISTS tags (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '#B08433', UNIQUE (workspace_id, name))`);
  await q(`CREATE TABLE IF NOT EXISTS signatures (id SERIAL PRIMARY KEY, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE, name TEXT NOT NULL, body TEXT NOT NULL, is_default BOOLEAN NOT NULL DEFAULT false)`);
  // Otomasyon (0.4): kısa link, webhook, API anahtarı, RSS
  await q(`CREATE TABLE IF NOT EXISTS shortlinks (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, post_id INT REFERENCES posts(id) ON DELETE SET NULL,
    code TEXT NOT NULL UNIQUE, url TEXT NOT NULL, clicks INT NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS webhooks (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, url TEXT NOT NULL, secret_enc TEXT NOT NULL,
    events TEXT[] NOT NULL DEFAULT '{paylasildi,hata}', active BOOLEAN NOT NULL DEFAULT true, last_status INT, last_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS api_keys (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, name TEXT NOT NULL, key_hash TEXT NOT NULL UNIQUE, prefix TEXT NOT NULL,
    created_by INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_used_at TIMESTAMPTZ, revoked_at TIMESTAMPTZ)`);
  await q(`CREATE TABLE IF NOT EXISTS feeds (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    url TEXT NOT NULL, seen TEXT[] NOT NULL DEFAULT '{}', last_checked TIMESTAMPTZ, error TEXT, active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  // Ajans katmanı (0.5): Marka DNA, ajans belgeleri (rapor, strateji, moodboard, istem paketi, içgörü), yapay zekâ ajanları, dersler, otomatik pilot, Canva/Drive
  await q(`CREATE TABLE IF NOT EXISTS brand_dna (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL UNIQUE REFERENCES brands(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'devam' CHECK (status IN ('devam','tamam')), answers JSONB NOT NULL DEFAULT '[]', pending JSONB, profile JSONB, link_hash TEXT, link_label TEXT, link_used_at TIMESTAMPTZ,
    theme JSONB, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), done_at TIMESTAMPTZ)`);
  await q(`CREATE INDEX IF NOT EXISTS brand_dna_link ON brand_dna(link_hash) WHERE link_hash IS NOT NULL`);
  await q(`CREATE TABLE IF NOT EXISTS agent_runs (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT REFERENCES brands(id) ON DELETE CASCADE,
    agent TEXT NOT NULL, task TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'calisiyor' CHECK (status IN ('calisiyor','bitti','hata')), trigger TEXT NOT NULL DEFAULT 'elle',
    input JSONB NOT NULL DEFAULT '{}', output JSONB, score INT, self_review JSONB, human_score INT, feedback TEXT, outcome TEXT, doc_id INT, error TEXT, model TEXT, in_tokens INT, out_tokens INT,
    created_by INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), done_at TIMESTAMPTZ)`);
  await q(`CREATE INDEX IF NOT EXISTS agent_runs_agent ON agent_runs(workspace_id, agent, created_at)`);
  await q(`CREATE INDEX IF NOT EXISTS agent_runs_brand ON agent_runs(brand_id, created_at)`);
  await keepOnce('agent_runs', `created_at > now() - interval '3 hours'`);
  await q(`CREATE TABLE IF NOT EXISTS agency_docs (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    kind TEXT NOT NULL, version INT NOT NULL DEFAULT 1, status TEXT NOT NULL DEFAULT 'onay' CHECK (status IN ('taslak','onay','onaylandi','duzeltme','arsiv')), title TEXT, body JSONB NOT NULL DEFAULT '{}',
    agent TEXT, run_id INT, note TEXT, decided_by INT REFERENCES users(id) ON DELETE SET NULL, decided_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE INDEX IF NOT EXISTS agency_docs_brand ON agency_docs(brand_id, kind, id)`);
  await q(`CREATE TABLE IF NOT EXISTS agent_lessons (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, agent TEXT NOT NULL, brand_id INT REFERENCES brands(id) ON DELETE CASCADE,
    lesson TEXT NOT NULL, source TEXT NOT NULL DEFAULT 'oz', run_id INT, active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS agent_playbooks (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, agent TEXT NOT NULL, version INT NOT NULL, notes TEXT NOT NULL,
    assessment TEXT, score INT, run_id INT, active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE TABLE IF NOT EXISTS autopilot (brand_id INT PRIMARY KEY REFERENCES brands(id) ON DELETE CASCADE, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    active BOOLEAN NOT NULL DEFAULT false, settings JSONB NOT NULL DEFAULT '{}', last_tick TIMESTAMPTZ, last_note TEXT)`);
  await q(`CREATE TABLE IF NOT EXISTS integrations (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, provider TEXT NOT NULL, account TEXT, token_enc TEXT NOT NULL,
    expires_at TIMESTAMPTZ, settings JSONB NOT NULL DEFAULT '{}', connected_by INT REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (workspace_id, provider))`);
  await q(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS canva_design TEXT`);
  // Hazır marka kılavuzu ve ürün kataloğu (social 0.8)
  await q(`ALTER TABLE brands ADD COLUMN IF NOT EXISTS guide TEXT`);
  await q(`ALTER TABLE brands ADD COLUMN IF NOT EXISTS guide_at TIMESTAMPTZ`);
  await q(`CREATE TABLE IF NOT EXISTS products (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    ext_key TEXT NOT NULL, name TEXT NOT NULL, url TEXT, category TEXT, categories JSONB NOT NULL DEFAULT '[]', price TEXT, summary TEXT, sku TEXT, images JSONB NOT NULL DEFAULT '[]', source TEXT,
    thumb BYTEA, thumb_mime TEXT, active BOOLEAN NOT NULL DEFAULT true, seen_at TIMESTAMPTZ NOT NULL DEFAULT now(), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (brand_id, ext_key))`);
  await q(`CREATE INDEX IF NOT EXISTS products_brand_cat ON products(brand_id, category)`);
  await q(`CREATE TABLE IF NOT EXISTS product_scans (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
    site TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'calisiyor' CHECK (status IN ('calisiyor','bitti','hata')), source TEXT, found INT, added INT, images INT, categories JSONB, notes JSONB, progress TEXT, error TEXT,
    trigger TEXT NOT NULL DEFAULT 'elle', created_by INT REFERENCES users(id) ON DELETE SET NULL, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), done_at TIMESTAMPTZ)`);
  await q(`CREATE INDEX IF NOT EXISTS product_scans_brand ON product_scans(brand_id, id)`);
  await q(`UPDATE product_scans SET status='hata', error='Sunucu yeniden başladı; tarama yeniden denenecek.', done_at=now() WHERE status='calisiyor'`);
  await q(`DELETE FROM sessions WHERE expires_at < now()`);
  // Görevler (0.15): ekip içi iş takibi. Bağlandığı kayıt adresle tutulur (ref_url); geçmiş görev silinse de kalır.
  await q(`CREATE TABLE IF NOT EXISTS tasks (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, brand_id INT REFERENCES brands(id) ON DELETE SET NULL,
    title TEXT NOT NULL, notes TEXT, status TEXT NOT NULL DEFAULT 'yapilacak' CHECK (status IN ('yapilacak','yapiliyor','bekliyor','bitti','iptal')), wait_note TEXT,
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('dusuk','normal','yuksek','acil')), due_at TIMESTAMPTZ, remind_at TIMESTAMPTZ, reminded_at TIMESTAMPTZ, overdue_at TIMESTAMPTZ,
    ref_type TEXT, ref_id INT, ref_url TEXT, ref_label TEXT, checklist JSONB NOT NULL DEFAULT '[]', created_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), done_at TIMESTAMPTZ, done_by INT REFERENCES users(id) ON DELETE SET NULL)`);
  await q(`CREATE INDEX IF NOT EXISTS tasks_ws ON tasks(workspace_id, status, due_at)`);
  await q(`CREATE TABLE IF NOT EXISTS task_people (task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('sorumlu','izleyen')), PRIMARY KEY (task_id, user_id, role))`);
  await q(`CREATE INDEX IF NOT EXISTS task_people_user ON task_people(user_id)`);
  await q(`CREATE TABLE IF NOT EXISTS task_comments (id SERIAL PRIMARY KEY, task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INT REFERENCES users(id) ON DELETE SET NULL, author TEXT, body TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE INDEX IF NOT EXISTS task_comments_task ON task_comments(task_id)`);
  await q(`CREATE TABLE IF NOT EXISTS task_files (id SERIAL PRIMARY KEY, task_id INT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, user_id INT REFERENCES users(id) ON DELETE SET NULL, name TEXT NOT NULL, mime TEXT, size INT NOT NULL, bytes BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE INDEX IF NOT EXISTS task_files_task ON task_files(task_id)`);
  await q(`CREATE TABLE IF NOT EXISTS task_history (id SERIAL PRIMARY KEY, workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, task_id INT NOT NULL, task_title TEXT, user_id INT REFERENCES users(id) ON DELETE SET NULL, author TEXT,
    action TEXT NOT NULL, field TEXT, old_v TEXT, new_v TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q(`CREATE INDEX IF NOT EXISTS task_history_ws ON task_history(workspace_id, id DESC)`);
  await q(`CREATE TABLE IF NOT EXISTS task_keys (user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, key_hash TEXT NOT NULL UNIQUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_used TIMESTAMPTZ)`); // görev bağlantısı: kişi başına bir anahtar
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS task_digest DATE`); // günlük görev özeti en son hangi gün gitti
  // 0.19: şifre sıfırlama, ölçüm geçmişi, kopan hesap uyarısı
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_hash TEXT`); await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_expires TIMESTAMPTZ`);
  await q(`CREATE INDEX IF NOT EXISTS users_reset ON users(reset_hash) WHERE reset_hash IS NOT NULL`);
  await q(`CREATE TABLE IF NOT EXISTS metric_log (target_id INT NOT NULL REFERENCES post_targets(id) ON DELETE CASCADE, day DATE NOT NULL, metrics JSONB NOT NULL, PRIMARY KEY (target_id, day))`);
  await q(`CREATE TABLE IF NOT EXISTS follower_log (account_id INT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, day DATE NOT NULL, followers INT NOT NULL, PRIMARY KEY (account_id, day))`);
  await q(`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS warned_at TIMESTAMPTZ`);
  // 0.20: iki adımlı giriş (anahtar şifreli, kurtarma kodları karma) ve küçük görsel önizlemesi
  for (const c of ['totp_enc TEXT', 'totp_at TIMESTAMPTZ', 'totp_step BIGINT', `backup_codes TEXT[] NOT NULL DEFAULT '{}'`]) await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ${c}`);
  await q(`ALTER TABLE media ADD COLUMN IF NOT EXISTS thumb BYTEA`);
  await q(`ALTER TABLE users ADD COLUMN IF NOT EXISTS ui_size TEXT NOT NULL DEFAULT 'kompakt'`); // kompakt | normal | genis
}
