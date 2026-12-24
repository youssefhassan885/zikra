import { q } from './db.js';
import { defaultMethod } from './prayer.js';
export const DEFAULTS = () => ({
  method: 5, school: 0, pray: { fajr: 1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1 }, sunrise: 0, before: 0, at: 1,
  adj: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  morning: 1, morning_off: 25, evening: 1, evening_off: 15, sleep: 1, sleep_off: 45, after: 1,
  periodic: 3, p_from: '08:00', p_to: '21:00', quiet_from: '23:30', quiet_to: '04:00',
  jumuah: 1, kahf: 1, wird: 0, wird_pages: 4, wird_time: '21:00', wird_pos: 1, verse: 0, verse_time: '07:30', rec: 'af', fast_mt: 1, fast_white: 1, fast_special: 1, hadj: 0,
});
export const getS = u => { const d = DEFAULTS(); let s = {}; try { s = JSON.parse(u.s || '{}'); } catch {} return { ...d, ...s, pray: { ...d.pray, ...s.pray }, adj: { ...d.adj, ...s.adj } }; };
export async function getUser(id) { const r = await q('SELECT * FROM users WHERE id=?', [id]); return r[0] || null; }
export async function saveS(id, s) { await q('UPDATE users SET s=? WHERE id=?', [JSON.stringify(s), id]); }
export { defaultMethod };
