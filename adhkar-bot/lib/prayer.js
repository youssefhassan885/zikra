import { q } from './db.js';
import { localAt, addDays, ymd } from './time.js';
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const KEY = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
export const METHODS = [
  [5, 'الهيئة المصرية العامة للمساحة', 'Egyptian General Authority of Survey'],
  [4, 'أم القرى (مكة)', 'Umm Al-Qura, Makkah'],
  [3, 'رابطة العالم الإسلامي', 'Muslim World League'],
  [2, 'أمريكا الشمالية (ISNA)', 'ISNA (North America)'],
  [1, 'كراتشي', 'Univ. of Islamic Sciences, Karachi'],
  [8, 'الخليج', 'Gulf Region'],
  [9, 'الكويت', 'Kuwait'],
  [10, 'قطر', 'Qatar'],
  [16, 'دبي', 'Dubai'],
  [13, 'ديانت (تركيا)', 'Diyanet, Turkey'],
  [15, 'لجنة رؤية الهلال', 'Moonsighting Committee'],
  [12, 'اتحاد المنظمات (فرنسا)', 'UOIF, France'],
  [11, 'سنغافورة', 'Singapore'],
  [17, 'ماليزيا (JAKIM)', 'JAKIM, Malaysia'],
  [18, 'تونس', 'Tunisia'], [19, 'الجزائر', 'Algeria'], [21, 'المغرب', 'Morocco'], [20, 'إندونيسيا', 'Indonesia'],
  [23, 'الأردن', 'Jordan'], [14, 'روسيا', 'Russia'], [22, 'لشبونة', 'Lisbon'], [7, 'طهران', 'Tehran'], [0, 'جعفري (قم)', 'Jafari / Qum'],
];
const BY_COUNTRY = { EG: 5, SA: 4, KW: 9, QA: 10, AE: 16, TR: 13, SG: 11, FR: 12, RU: 14, MY: 17, TN: 18, DZ: 19, ID: 20, MA: 21, PT: 22, JO: 23, PK: 1, IN: 1, BD: 1, AF: 1, US: 2, CA: 2, BH: 8, OM: 8, IR: 7 };
export const defaultMethod = cc => BY_COUNTRY[(cc || '').toUpperCase()] ?? 3;

export async function dayTimings(u, s, day) {
  const k = [u.lat.toFixed(2), u.lon.toFixed(2), s.method, s.school, u.tz, day].join('|');
  const c = await q('SELECT v FROM day_cache WHERE k=?', [k]);
  if (c.length) return JSON.parse(c[0].v);
  const [y, m, d] = day.split('-');
  const p = new URLSearchParams({ latitude: u.lat, longitude: u.lon, method: s.method, school: s.school, timezonestring: u.tz });
  if (Math.abs(u.lat) > 48) p.set('latitudeAdjustmentMethod', 3);
  const r = await fetch(`https://api.aladhan.com/v1/timings/${d}-${m}-${y}?${p}`);
  const j = await r.json();
  if (j.code !== 200) throw new Error('aladhan ' + j.code);
  const t = {};
  for (const [k2, v] of Object.entries(KEY)) t[k2] = localAt(day, v.length ? j.data.timings[v].slice(0, 5) : '00:00', u.tz);
  // isha/fajr after-midnight case is handled by day-local conversion (times are local to `day`)
  const h = j.data.date.hijri;
  const out = { t, hijri: { d: +h.day, m: h.month.number, y: +h.year, mAr: h.month.ar, mEn: h.month.en } };
  await q('INSERT OR REPLACE INTO day_cache(k,v) VALUES(?,?)', [k, JSON.stringify(out)]);
  return out;
}
// apply per-prayer minute adjustments
export function adjusted(t, s) {
  const o = { ...t };
  for (const p of [...PRAYERS, 'sunrise']) o[p] = t[p] + ((s.adj?.[p] || 0) * 60000);
  return o;
}
export function hijriShift(h, adj) { // simple shift of day within month (approx; months have 29/30)
  if (!adj) return h; let d = h.d + adj, m = h.m, y = h.y;
  if (d < 1) { d += 30; m--; if (m < 1) { m = 12; y--; } } else if (d > 30) { d -= 30; m++; if (m > 12) { m = 1; y++; } }
  return { ...h, d, m, y };
}
export const HIJRI_AR = ['', 'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
export const HIJRI_EN = ['', 'Muharram', 'Safar', "Rabi' I", "Rabi' II", 'Jumada I', 'Jumada II', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'];
export function qibla(lat, lon) {
  const r = Math.PI / 180, kl = 21.4225 * r, kn = 39.8262 * r, l = lat * r, dn = kn - lon * r;
  const b = Math.atan2(Math.sin(dn), Math.cos(l) * Math.tan(kl) - Math.sin(l) * Math.cos(dn)) / r;
  return (b + 360) % 360;
}
export async function geocode(name, lang) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&language=${lang}&count=5`);
  const j = await r.json();
  return (j.results || []).map(x => ({ city: x.name, country: x.country || '', cc: x.country_code, admin: x.admin1 || '', lat: x.latitude, lon: x.longitude, tz: x.timezone }));
}
export async function tzFor(lat, lon) {
  const r = await fetch(`https://api.aladhan.com/v1/timings?latitude=${lat}&longitude=${lon}&method=3`);
  const j = await r.json();
  return { tz: j.data.meta.timezone };
}
export const todayLocal = tz => ymd(Date.now(), tz);
export { addDays };
