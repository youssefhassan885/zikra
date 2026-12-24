import { q } from './db.js';
import { dayTimings, adjusted, hijriShift, PRAYERS } from './prayer.js';
import { getS } from './settings.js';
import { ymd, addDays, weekday, localAt, hhmmOf, inWindow } from './time.js';

async function put(uid, kind, arg, day, at) {
  await q('INSERT OR IGNORE INTO reminders(uid,kind,arg,day,fire_at) VALUES(?,?,?,?,?)', [uid, kind, arg, day, Math.floor(at / 1000)]);
}
// build reminders for local today + tomorrow
export async function planUser(u, now = Date.now(), days = 2) {
  const s = getS(u); const tz = u.tz; const today = ymd(now, tz);
  for (const day of Array.from({ length: days }, (_, i) => addDays(today, i))) {
    const raw = await dayTimings(u, s, day); const t = adjusted(raw.t, s); const hj = hijriShift(raw.hijri, s.hadj);
    const wd = weekday(day);
    for (const p of PRAYERS) {
      if (!s.pray[p]) continue;
      if (s.at) await put(u.id, 'pa', p, day, t[p]);
      if (s.before) await put(u.id, 'pb', p, day, t[p] - s.before * 60000);
    }
    if (s.sunrise) await put(u.id, 'sr', '', day, t.sunrise);
    const quiet = at => inWindow(hhmmOf(at, tz), s.quiet_from, s.quiet_to);
    const opt = async (kind, arg, at) => { if (!quiet(at)) await put(u.id, kind, arg, day, at); };
    if (s.wird) await opt('wd', '', localAt(day, s.wird_time, tz));
    if (s.verse) await opt('vs', '', localAt(day, s.verse_time, tz));
    if (s.morning) await opt('ad', 'm', t.fajr + s.morning_off * 60000);
    if (s.evening) await opt('ad', 'e', t.asr + s.evening_off * 60000);
    if (s.sleep) await put(u.id, 'ad', 's', day, t.isha + s.sleep_off * 60000); // sleep adhkar never held by quiet hours
    if (wd === 5) {
      if (s.kahf) await put(u.id, 'kahf', '', day, t.fajr + 90 * 60000);
      if (s.jumuah) await put(u.id, 'jum', '', day, t.dhuhr - 75 * 60000);
    }
    if (s.periodic > 0) {
      let [h, m] = s.p_from.split(':').map(Number); const end = s.p_to; let i = 0;
      for (let cur = h * 60 + m; cur < 24 * 60 && i < 24; cur += s.periodic * 60, i++) {
        const hh = `${String(Math.floor(cur / 60)).padStart(2, '0')}:${String(cur % 60).padStart(2, '0')}`;
        if (hh >= end) break;
        const at = localAt(day, hh, tz);
        await opt('per', hh, at);
      }
    }
    // fasting: evening-before reminder (sent at Isha + 30 min) for the next local day
    const evAt = t.isha + 30 * 60000; const nxt = hijriShift(hj, 1); const nwd = (wd + 1) % 7;
    let ev = null;
    if (s.fast_mt && nwd === 1) ev = 'fastMon'; else if (s.fast_mt && nwd === 4) ev = 'fastThu';
    if (s.fast_white && [13, 14, 15].includes(nxt.d) && nxt.m !== 9) ev = 'fastWhite'; // (not during Ramadan-adjacent logic; Ramadan fasting is obligatory)
    if (s.fast_special) {
      if (nxt.m === 12 && nxt.d === 9) ev = 'fastArafa';
      if (nxt.m === 1 && nxt.d === 10) ev = 'fastAshura';
      if (nxt.m === 1 && nxt.d === 9) ev = 'fastTasua';
    }
    if (ev) await opt('fast', ev, evAt);
  }
  // replan at the start of tomorrow (local)
  const due = localAt(addDays(today, 1), '00:05', tz);
  await q('UPDATE users SET plan_due=? WHERE id=?', [Math.floor(due / 1000), u.id]);
}
export async function replan(u) {
  await q('DELETE FROM reminders WHERE uid=? AND status=0 AND fire_at>?', [u.id, Math.floor(Date.now() / 1000)]);
  await q('UPDATE users SET plan_due=NULL WHERE id=?', [u.id]);
  if (u.lat != null) await planUser(u);
}
