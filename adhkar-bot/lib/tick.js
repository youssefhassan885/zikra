import { q, kvSet, ensure } from './db.js';
import { planUser } from './planner.js';
import { deliver } from './deliver.js';
import { Blocked } from './tg.js';
import { isAppUid } from './appctx.js';

export async function tick(now = Date.now()) {
  await ensure();
  const nowS = Math.floor(now / 1000); const stats = { planned: 0, sent: 0, failed: 0, skipped: 0 };
  // 1. plan users that need it
  const need = await q('SELECT * FROM users WHERE active=1 AND lat IS NOT NULL AND (plan_due IS NULL OR plan_due<=?) LIMIT 60', [nowS]);
  for (const u of need) { try { await planUser(u, now); stats.planned++; } catch (e) { stats.failed++; console.error('plan', u.id, e.message); } }
  // 2. expire stale (>20 min late) so a downtime never spams
  const st = await q('UPDATE reminders SET status=3 WHERE status=0 AND fire_at<? RETURNING id', [nowS - 20 * 60]);
  stats.skipped = st.length;
  // 3. claim + send due
  const due = await q('SELECT r.id,r.uid,r.kind,r.arg,r.day FROM reminders r WHERE r.status=0 AND r.fire_at<=? ORDER BY r.fire_at LIMIT 400', [nowS]);
  const users = new Map();
  const work = async r => {
    const c = await q('UPDATE reminders SET status=1 WHERE id=? AND status=0 RETURNING id', [r.id]);
    if (!c.length) return;
    let u = users.get(r.uid); if (!u) { u = (await q('SELECT * FROM users WHERE id=?', [r.uid]))[0]; users.set(r.uid, u); }
    if (!u || !u.active || isAppUid(u.id)) { await q('UPDATE reminders SET status=3 WHERE id=?', [r.id]); return; }
    try { await deliver(u, r); stats.sent++; } catch (e) {
      stats.failed++;
      if (e instanceof Blocked || e.name === 'Blocked') await q('UPDATE users SET active=0 WHERE id=?', [u.id]); else { console.error('deliver', r.id, e.message); await q('UPDATE reminders SET status=2 WHERE id=?', [r.id]); }
    }
  };
  for (let i = 0; i < due.length; i += 25) { await Promise.all(due.slice(i, i + 25).map(work)); if (i + 25 < due.length) await new Promise(s => setTimeout(s, 1000)); }
  await q('DELETE FROM reminders WHERE fire_at<?', [nowS - 3 * 86400]);
  await kvSet('last_tick', JSON.stringify({ at: nowS, ...stats }));
  return stats;
}
