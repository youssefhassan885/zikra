// timezone helpers (Intl based, DST safe)
export function tzOffset(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
// local wall time (y,m,d,h,mi) in tz -> epoch ms
export function zoned(y, m, d, h, mi, tz) {
  const g = Date.UTC(y, m - 1, d, h, mi);
  let t = g - tzOffset(g, tz);
  t = g - tzOffset(t, tz);
  return t;
}
export const ymd = (ms, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
export function addDays(day, n) { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
export function localAt(day, hhmm, tz) { const [y, m, d] = day.split('-').map(Number); const [h, mi] = hhmm.split(':').map(Number); return zoned(y, m, d, h, mi, tz); }
export const weekday = day => new Date(day + 'T12:00:00Z').getUTCDay(); // 0 Sun .. 5 Fri
export function fmt(ms, tz, lang = 'ar') {
  const s = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
  let [h, m] = s.split(':').map(Number); const pm = h >= 12; h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${lang === 'ar' ? (pm ? 'م' : 'ص') : (pm ? 'PM' : 'AM')}`;
}
export function inWindow(hhmm, from, to) { // from may be > to (overnight)
  return from <= to ? hhmm >= from && hhmm < to : hhmm >= from || hhmm < to;
}
export const hhmmOf = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
