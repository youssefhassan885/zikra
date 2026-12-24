import crypto from 'node:crypto';
import { q, ensure, kvGet, kvSet, logErr } from '../lib/db.js';
const H = x => crypto.createHash('sha256').update(String(x)).digest('hex');
const ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };
export async function makeMagic(actor) { const t = crypto.randomBytes(24).toString('base64url'); await kvSet('adm_mt:' + H(t), JSON.stringify({ actor, exp: Date.now() + 15 * 60000 })); return t; }
async function roleOf(tg) { if (Number(tg) === Number(process.env.ADMIN_ID || -1)) return 'owner'; const r = await q('SELECT role FROM admins WHERE tg_id=?', [Number(tg)]); return r.length ? r[0].role : null; }
const audit = (actor, action, detail) => q('INSERT INTO audit(ts,actor,action,detail) VALUES(?,?,?,?)', [Date.now(), String(actor), action, String(detail || '').slice(0, 400)]);
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const b = req.body || {};
  try {
    await ensure();
    if (b.op === 'login') {
      const k = 'adm_mt:' + H(b.t); const v = await kvGet(k); if (!v) return res.status(401).json({ ok: false, error: 'bad_link' });
      await q('DELETE FROM kv WHERE k=?', [k]); const m = JSON.parse(v); if (m.exp < Date.now()) return res.status(401).json({ ok: false, error: 'expired' });
      const role = await roleOf(m.actor); if (!role) return res.status(403).json({ ok: false, error: 'no_role' });
      const s = crypto.randomBytes(24).toString('base64url'); await kvSet('adm_s:' + H(s), JSON.stringify({ actor: m.actor, exp: Date.now() + 12 * 3600000 }));
      await audit(m.actor, 'login', role); return res.json({ ok: true, s, role });
    }
    const sv = b.s ? await kvGet('adm_s:' + H(b.s)) : null; if (!sv) return res.status(401).json({ ok: false, error: 'auth' });
    const sess = JSON.parse(sv); if (sess.exp < Date.now()) return res.status(401).json({ ok: false, error: 'auth' });
    const role = await roleOf(sess.actor); if (!role) return res.status(403).json({ ok: false, error: 'no_role' });
    const rank = ROLE_RANK[role]; const need = n => { if (rank < n) { const e = new Error('forbidden'); e.code = 403; throw e; } };
    const A = sess.actor;
    switch (b.op) {
      case 'me': return res.json({ ok: true, role, actor: A });
      case 'logout': await q('DELETE FROM kv WHERE k=?', ['adm_s:' + H(b.s)]); return res.json({ ok: true });
      case 'update_get': return res.json({ ok: true, update: JSON.parse(await kvGet('app_update', '{}')) });
      case 'update_set': { need(3); const code = Number(b.code), url = String(b.url || '').trim(), name = String(b.name || '').trim().slice(0, 20), notes = String(b.notes || '').trim().slice(0, 1500); if (!Number.isInteger(code) || code < 0 || code > 100000) return res.json({ ok: false, error: 'code' }); if (code > 0 && !/^https:\/\/[^\s]+$/.test(url)) return res.json({ ok: false, error: 'url' }); await kvSet('app_update', JSON.stringify({ code, name, notes, url, at: Date.now() })); await audit(A, 'update_set', `${code}:${name}`); return res.json({ ok: true }); }
      case 'stats': {
        const one = async (sql, a = []) => (await q(sql, a))[0].c; const d = 86400000, now = Date.now();
        const days = []; for (let i = 6; i >= 0; i--) { const t0 = new Date(); t0.setHours(0, 0, 0, 0); const a = t0.getTime() - i * d; days.push({ day: new Date(a).toISOString().slice(5, 10), active: await one('SELECT COUNT(*) c FROM users WHERE last_seen>=? AND last_seen<?', [a, a + d]), joined: await one('SELECT COUNT(*) c FROM users WHERE created>=? AND created<?', [a, a + d]) }); }
        const countries = await q("SELECT COALESCE(country,'-') c, COUNT(*) n FROM users WHERE active=1 GROUP BY 1 ORDER BY 2 DESC LIMIT 10"); const methods = await q("SELECT json_extract(s,'$.method') m, COUNT(*) n FROM users WHERE active=1 GROUP BY 1 ORDER BY 2 DESC LIMIT 8");
        const lt = JSON.parse(await kvGet('last_tick', '{}'));
        return res.json({ ok: true, total: await one('SELECT COUNT(*) c FROM users'), active: await one('SELECT COUNT(*) c FROM users WHERE active=1'), app: await one('SELECT COUNT(*) c FROM users WHERE id>=9000000000000'), tg: await one('SELECT COUNT(*) c FROM users WHERE id<9000000000000'), d1: await one('SELECT COUNT(*) c FROM users WHERE last_seen>?', [now - d]), d7: await one('SELECT COUNT(*) c FROM users WHERE last_seen>?', [now - 7 * d]), pending: await one('SELECT COUNT(*) c FROM reminders WHERE status=0'), openReports: await one("SELECT COUNT(*) c FROM reports WHERE status='open'"), errors24: await one('SELECT COUNT(*) c FROM errors WHERE ts>?', [now - d]), pendingContent: await one("SELECT COUNT(*) c FROM custom_dhikr WHERE status='pending' AND active=1"), days, countries, methods, tick: lt });
      }
      case 'users': { const qs = String(b.q || '').trim(); const off = Math.max(0, Number(b.off) || 0); const r = qs ? await q("SELECT id,lang,city,country,active,disabled,created,last_seen FROM users WHERE CAST(id AS TEXT) LIKE ? OR city LIKE ? ORDER BY last_seen DESC LIMIT 30 OFFSET ?", [`%${qs}%`, `%${qs}%`, off]) : await q('SELECT id,lang,city,country,active,disabled,created,last_seen FROM users ORDER BY last_seen DESC LIMIT 30 OFFSET ?', [off]); return res.json({ ok: true, users: r }); }
      case 'user_disable': need(3); await q('UPDATE users SET disabled=? WHERE id=?', [b.on ? 1 : 0, Number(b.id)]); await audit(A, b.on ? 'user_disable' : 'user_enable', b.id); return res.json({ ok: true });
      case 'user_delete': need(3); { const id = Number(b.id); for (const tb of ['prayer_log', 'tasbih', 'bookmarks', 'tj_progress', 'ai_usage', 'app_backup', 'link_codes']) await q(`DELETE FROM ${tb} WHERE uid=?`, [id]).catch(() => {}); await q('DELETE FROM reminders WHERE uid=?', [id]); await q('DELETE FROM users WHERE id=?', [id]); await audit(A, 'user_delete', id); return res.json({ ok: true }); }
      case 'content_list': return res.json({ ok: true, items: await q('SELECT id,ar,en,src,status,active FROM custom_dhikr WHERE active=1 ORDER BY id DESC LIMIT 200') });
      case 'content_add': { need(2); const ar = String(b.ar || '').trim(), src = String(b.src || '').trim(); if (!ar || ar.length > 600) return res.json({ ok: false, error: 'text' }); if (src.length < 3) return res.json({ ok: false, error: 'source_required' }); const st = rank >= 3 ? 'approved' : 'pending'; const id = (await q('INSERT INTO custom_dhikr(ar,en,src,status) VALUES(?,?,?,?) RETURNING id', [ar, String(b.en || '').trim() || null, src.slice(0, 300), st]))[0].id; await audit(A, 'content_add', `#${id} ${st}`); return res.json({ ok: true, id, status: st }); }
      case 'content_status': need(3); await q('UPDATE custom_dhikr SET status=? WHERE id=?', [b.status === 'approved' ? 'approved' : 'rejected', Number(b.id)]); await audit(A, 'content_' + b.status, b.id); return res.json({ ok: true });
      case 'content_del': need(2); await q('UPDATE custom_dhikr SET active=0 WHERE id=?', [Number(b.id)]); await audit(A, 'content_del', b.id); return res.json({ ok: true });
      case 'bc_send': { need(3); const text = String(b.text || '').trim(); if (!text || text.length > 3500) return res.json({ ok: false, error: 'text' }); const id = (await q('INSERT INTO bcast(text,created) VALUES(?,?) RETURNING id', [text, Date.now()]))[0].id; const now = Math.floor(Date.now() / 1000); await q("INSERT OR IGNORE INTO reminders(uid,kind,arg,day,fire_at) SELECT id,'bc',?, 'bc', ? FROM users WHERE active=1 AND COALESCE(disabled,0)=0", [String(id), now]); await audit(A, 'broadcast', `#${id} ${text.slice(0, 60)}`); return res.json({ ok: true }); }
      case 'reports': return res.json({ ok: true, items: await q("SELECT id,uid,kind,ref,text,status,note,created FROM reports ORDER BY (status='open') DESC, id DESC LIMIT 100") });
      case 'report_set': need(2); await q('UPDATE reports SET status=?, note=? WHERE id=?', [['open', 'fixed', 'rejected'].includes(b.status) ? b.status : 'open', String(b.note || '').slice(0, 300), Number(b.id)]); await audit(A, 'report_' + b.status, b.id); return res.json({ ok: true });
      case 'errors': return res.json({ ok: true, items: await q('SELECT ts,src,msg FROM errors ORDER BY id DESC LIMIT 100') });
      case 'audit': return res.json({ ok: true, items: await q('SELECT ts,actor,action,detail FROM audit ORDER BY id DESC LIMIT 150') });
      case 'admins_list': need(3); return res.json({ ok: true, items: await q('SELECT tg_id,role,added FROM admins'), owner: Number(process.env.ADMIN_ID || 0) });
      case 'admins_set': need(3); { const id = Number(b.tg_id); if (!Number.isInteger(id) || id <= 0 || !['viewer', 'editor'].includes(b.role)) return res.json({ ok: false, error: 'bad' }); await q('INSERT INTO admins(tg_id,role,added) VALUES(?,?,?) ON CONFLICT(tg_id) DO UPDATE SET role=excluded.role', [id, b.role, Date.now()]); await audit(A, 'admin_set', `${id}:${b.role}`); return res.json({ ok: true }); }
      case 'admins_del': need(3); await q('DELETE FROM admins WHERE tg_id=?', [Number(b.tg_id)]); await audit(A, 'admin_del', b.tg_id); return res.json({ ok: true });
      default: return res.status(400).json({ ok: false, error: 'op' });
    }
  } catch (e) { if (e.code === 403) return res.status(403).json({ ok: false, error: 'forbidden' }); await logErr('admin', e.message); return res.status(500).json({ ok: false, error: 'server' }); }
}
