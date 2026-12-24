import { createClient } from '@libsql/client';
let c, ready;
export function db() {
  if (!c) c = createClient({ url: process.env.TURSO_DATABASE_URL || 'file:local.db', authToken: process.env.TURSO_AUTH_TOKEN });
  return c;
}
export async function q(sql, args = []) { return (await db().execute({ sql, args })).rows; }
export async function ensure() {
  if (ready) return ready;
  ready = db().batch([
    `CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, lang TEXT DEFAULT 'ar', name TEXT, lat REAL, lon REAL, tz TEXT, city TEXT, country TEXT, s TEXT DEFAULT '{}', state TEXT, active INTEGER DEFAULT 1, created INTEGER, last_seen INTEGER, plan_due INTEGER)`,
    `CREATE TABLE IF NOT EXISTS reminders(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, kind TEXT, arg TEXT, day TEXT, fire_at INTEGER, status INTEGER DEFAULT 0, UNIQUE(uid,kind,arg,day))`,
    `CREATE INDEX IF NOT EXISTS rem_due ON reminders(status,fire_at)`,
    `CREATE TABLE IF NOT EXISTS day_cache(k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS prayer_log(uid INTEGER, day TEXT, prayer TEXT, PRIMARY KEY(uid,day,prayer))`,
    `CREATE TABLE IF NOT EXISTS tasbih(uid INTEGER, day TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(uid,day))`,
    `CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT)`,
    `CREATE TABLE IF NOT EXISTS custom_dhikr(id INTEGER PRIMARY KEY AUTOINCREMENT, ar TEXT, en TEXT, active INTEGER DEFAULT 1)`,
    `CREATE TABLE IF NOT EXISTS bookmarks(uid INTEGER, kind TEXT, page INTEGER, PRIMARY KEY(uid,kind,page))`,
    `CREATE TABLE IF NOT EXISTS tj_progress(uid INTEGER, lesson INTEGER, best INTEGER DEFAULT 0, PRIMARY KEY(uid,lesson))`,
    `CREATE TABLE IF NOT EXISTS ai_usage(uid INTEGER, hour INTEGER, n INTEGER DEFAULT 0, PRIMARY KEY(uid,hour))`,
    `CREATE TABLE IF NOT EXISTS app_backup(uid INTEGER PRIMARY KEY, data TEXT, updated INTEGER)`,
    `CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, kind TEXT, ref TEXT, text TEXT, status TEXT DEFAULT 'open', note TEXT, created INTEGER)`,
    `CREATE TABLE IF NOT EXISTS errors(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, src TEXT, msg TEXT)`,
    `CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, actor TEXT, action TEXT, detail TEXT)`,
    `CREATE TABLE IF NOT EXISTS admins(tg_id INTEGER PRIMARY KEY, role TEXT, added INTEGER)`,
    `CREATE TABLE IF NOT EXISTS link_codes(h TEXT PRIMARY KEY, uid INTEGER, exp INTEGER)`,
    `CREATE TABLE IF NOT EXISTS bcast(id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, created INTEGER)`,
  ], 'write').then(async () => { try { await q("ALTER TABLE custom_dhikr ADD COLUMN status TEXT DEFAULT 'approved'"); } catch {} try { await q('ALTER TABLE custom_dhikr ADD COLUMN src TEXT'); } catch {} try { await q('ALTER TABLE users ADD COLUMN disabled INTEGER DEFAULT 0'); } catch {} });
  return ready;
}
export async function kvGet(k, d = null) { const r = await q('SELECT v FROM kv WHERE k=?', [k]); return r.length ? r[0].v : d; }
export async function kvSet(k, v) { await q('INSERT INTO kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [k, String(v)]); }
export async function logErr(src, msg) { try { await q('INSERT INTO errors(ts,src,msg) VALUES(?,?,?)', [Date.now(), src, String(msg).slice(0, 500)]); await q('DELETE FROM errors WHERE id < (SELECT MAX(id) FROM errors) - 500'); } catch {} }
