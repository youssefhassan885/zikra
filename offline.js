// Offline layer: bundled, verified data (Hisn al-Muslim, AlQuran Cloud uthmani text, Aladhan names, Nawawi hadith).
import { Qibla, Coordinates } from './adhan.js';
const cache = {};
const load = async f => cache[f] || (cache[f] = await (await fetch('data/' + f)).json());
const clean = s => s.replace(/^\(\(|\)\)$/g, '').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const SETS = {
  m: { cat: '27', skip: [22], ar: 'أذكار الصباح', en: 'Morning adhkar', icon: '🌅' },
  e: { cat: '27', skip: [18, 19, 20], ar: 'أذكار المساء', en: 'Evening adhkar', icon: '🌇' },
  s: { cat: '28', skip: [], ar: 'أذكار النوم', en: 'Sleep adhkar', icon: '🌙' },
  a: { cat: '25', skip: [], ar: 'أذكار بعد الصلاة', en: 'After-prayer adhkar', icon: '🕌' },
  w: { cat: '1', skip: [], ar: 'أذكار الاستيقاظ', en: 'Waking-up adhkar', icon: '☀️' },
};
const kb = rows => ({ inline: rows.map(r => r.map(([text, callback_data]) => ({ text, callback_data }))) });
const msg = (text, k) => [{ t: 'msg', text, kb: k || null }];
const L = S => S.lang === 'en';
const LSg = (k, d) => { try { const v = localStorage.getItem('z_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const LSs = (k, v) => localStorage.setItem('z_' + k, JSON.stringify(v));
const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const adhkarDone = () => LSg('adDone', {})[dayKey()] || [];
function markDone(k) { const m = LSg('adDone', {}); const t = dayKey(); m[t] = [...new Set([...(m[t] || []), k])]; for (const x of Object.keys(m)) if (x < t && Object.keys(m).length > 120) delete m[x]; LSs('adDone', m); }
async function itemOf(k, idx) { const D = await load('adhkar.json'), s = SETS[k]; const list = D[s.cat].items.map((x, i) => ({ ...x, i })).filter(x => !s.skip.includes(x.i)); const it = list[idx]; if (!it) return null; let txt = clean(it.ar); if (k === 'm') txt = txt.replace(/\s*\[[^\]]*\]/g, ''); return { txt, n: it.n, orig: it.i, k }; }
// share/copy/favorite actions: returns { toast?, text?, events? }
export async function ax(d, S) {
  const en = L(S); let m;
  if ((m = /^ax:f:(\w):(\d+)$/.exec(d))) { const it = await itemOf(m[1], +m[2]); if (!it) return {}; const f = LSg('adFav', []); const j = f.findIndex(x => x.k === it.k && x.o === it.orig); if (j >= 0) { f.splice(j, 1); LSs('adFav', f); return { toast: en ? 'Removed from favorites' : 'اتشالت من المفضلة' }; } f.push({ k: it.k, o: it.orig }); LSs('adFav', f); return { toast: en ? 'Added to favorites' : 'اتضافت للمفضلة' }; }
  if ((m = /^ax:c:(\w):(\d+)$/.exec(d))) { const it = await itemOf(m[1], +m[2]); return it ? { text: it.txt, toast: en ? 'Copied' : 'اتنسخ' } : {}; }
  if ((m = /^ax:s:(\w):(\d+)$/.exec(d))) { const it = await itemOf(m[1], +m[2]); return it ? { text: it.txt + '\n\n— ذكرى', share: true } : {}; }
  if ((m = /^ax:r:(\w):(\d+)$/.exec(d))) { LSs('adFav', LSg('adFav', []).filter(x => !(x.k === m[1] && x.o === +m[2]))); return { events: await favList(S), edit: true }; }
  if (d === 'ax:list') return { events: await favList(S) };
  return null;
}
async function favList(S) {
  const en = L(S), D = await load('adhkar.json'), f = LSg('adFav', []);
  if (!f.length) return msg(`⭐ ${en ? 'No favorites yet. Tap ⭐ on any dhikr.' : 'مفيش مفضلة لسه. اضغط ⭐ على أي ذكر.'}`, kb([[[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
  const out = f.map(x => { const s = SETS[x.k]; const it = D[s.cat].items[x.o]; if (!it) return null; let t = clean(it.ar); if (x.k === 'm') t = t.replace(/\s*\[[^\]]*\]/g, ''); return `${s.icon} ${esc(t.length > 600 ? t.slice(0, 600) + '…' : t)}\n<b>${en ? 'Repeat' : 'تكرار'}: ${it.n}</b>`; }).filter(Boolean);
  return msg(`⭐ <b>${en ? 'Favorite adhkar' : 'الأذكار المفضلة'}</b> (${out.length})\n\n${out.join('\n\n──────\n\n')}`, kb([...f.map((x, i) => [[`🗑 ${i + 1}`, `ax:r:${x.k}:${x.o}`]]), [[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
async function adhkar(k, idx, cnt, S) {
  const D = await load('adhkar.json'), s = SETS[k], en = L(S);
  const list = D[s.cat].items.map((x, i) => ({ ...x, i })).filter(x => !s.skip.includes(x.i));
  if (cnt > 0 && idx < list.length && cnt >= list[idx].n) { idx++; cnt = 0; }
  if (idx >= list.length) { markDone(k); } if (idx >= list.length) return msg(`${s.icon} ${en ? 'Finished, may Allah accept.' : 'تقبّل الله منك، أتممت الأذكار'}`, kb([[[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
  if (idx < 0) idx = 0;
  const it = list[idx]; let txt = clean(en ? it.en : it.ar);
  if (k === 'm') txt = txt.replace(/\s*\[[^\]]*\]/g, '');
  const counter = it.n > 1 ? [[`📿 ${cnt}/${it.n}`, `ad:${k}:${idx}:${cnt + 1}`]] : [[`✅ ${en ? 'Done' : 'تم'}`, `ad:${k}:${idx + 1}:0`]];
  const nav = []; if (idx > 0) nav.push(['◀', `ad:${k}:${idx - 1}:0`]); nav.push([`${idx + 1}/${list.length}`, 'noop']); nav.push(['▶', `ad:${k}:${idx + 1}:0`]);
  return msg(`${s.icon} <b>${en ? s.en : s.ar}</b> (${idx + 1}/${list.length})\n\n${esc(txt.length > 3500 ? txt.slice(0, 3500) + '…' : txt)}\n\n${en ? 'Repeat' : 'تكرار'}: <b>${it.n}</b>`, kb([counter, nav, [['⭐', `ax:f:${k}:${idx}`], ['📋', `ax:c:${k}:${idx}`], ['📤', `ax:s:${k}:${idx}`]], [[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
function adhkarMenu(S) { const en = L(S); return msg(`📿 <b>${en ? 'Adhkar' : 'الأذكار'}</b>`, kb([...Object.entries(SETS).map(([k, s]) => [[`${s.icon} ${en ? s.en : s.ar}`, `ad:${k}:0:0`]]), [[en ? '⭐ Favorites' : '⭐ المفضلة', 'ax:list']], [[en ? 'Home' : '🏠 الرئيسية', 'home']]])); }
async function mushafList(page, S) {
  const Q = await load('quran.json'), en = L(S), per = 20, pages = Math.ceil(114 / per), rows = [];
  for (const s of Q.slice(page * per, page * per + per)) rows.push([[`${s[0]}. ${en ? s[2] : s[1]} (${s[4].length})`, `mq:s:${s[0]}:0`]]);
  const nav = []; if (page > 0) nav.push(['◀', `mq:l:${page - 1}`]); nav.push([`${page + 1}/${pages}`, 'noop']); if (page < pages - 1) nav.push(['▶', `mq:l:${page + 1}`]);
  return msg(`📖 <b>${en ? 'Mushaf (works offline)' : 'المصحف (يعمل بدون إنترنت)'}</b>`, kb([...rows, nav, [[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
async function surah(n, from, S) {
  const Q = await load('quran.json'), s = Q[n - 1], en = L(S), per = 10, to = Math.min(s[4].length, from + per);
  const body = s[4].slice(from, to).map((a, i) => `${a} ﴿${from + i + 1}﴾`).join(' ');
  const nav = []; if (from > 0) nav.push(['◀', `mq:s:${n}:${Math.max(0, from - per)}`]); nav.push([`${to}/${s[4].length}`, 'noop']); if (to < s[4].length) nav.push(['▶', `mq:s:${n}:${to}`]);
  return msg(`📖 <b>${en ? s[2] : 'سورة ' + s[1].replace(/^سُورَةُ\s*/, '')}</b>\n\n${esc(body)}`, kb([nav, [[en ? 'Surahs' : '📚 السور', 'mq:l:0'], [en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
async function names(i, S) {
  const N = await load('names.json'), en = L(S); i = ((i % N.length) + N.length) % N.length; const x = N[i];
  return msg(`🌟 <b>${x[1]}</b> (${x[0]}/99)\n${en ? x[2] + ' , ' + x[3] : x[2]}`, kb([[['◀', `nm:${i - 1}`], [`${i + 1}/99`, 'noop'], ['▶', `nm:${i + 1}`]], [[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
async function hadith(i, S) {
  const H = await load('hadith.json'), en = L(S); i = ((i % H.length) + H.length) % H.length;
  return msg(`📜 <b>${en ? 'Nawawi hadith' : 'الأربعون النووية'}</b> (${i + 1}/${H.length})\n\n${esc(H[i])}`, kb([[['◀', `hd:o:${i - 1}`], [`${i + 1}/${H.length}`, 'noop'], ['▶', `hd:o:${i + 1}`]], [[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
function qibla(S) {
  const u = S.user || {}, en = L(S); if (u.lat == null) return null;
  const b = Qibla(new Coordinates(u.lat, u.lon)); const d = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
  return msg(`🧭 <b>${en ? 'Qibla' : 'القبلة'}</b>\n\n<b>${b.toFixed(1)}°</b> ${en ? 'from North' : 'من الشمال'}\n${d[Math.round(b / 45) % 8]}`, kb([[[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
function times(S) {
  const en = L(S), days = S.days || []; if (!days.length) return null; const tz = S.user.tz;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const d = days.find(x => x.day === today) || days[0]; const nm = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  const f = ms => new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-EG', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(ms));
  const rows = Object.keys(nm).filter(k => d.t[k]).map(k => `${en ? k : nm[k]}: <b>${f(d.t[k])}</b>`).join('\n');
  return msg(`🕌 <b>${en ? 'Prayer times (saved offline)' : 'مواقيت الصلاة (محفوظة بدون إنترنت)'}</b>\n${d.day}\n\n${rows}`, kb([[[en ? 'Home' : '🏠 الرئيسية', 'home']]]));
}
let tbN = 0;
function tasbih(S, n) { const en = L(S); tbN = n; return msg(`🔢 <b>${en ? 'Tasbih' : 'السبحة'}</b>\n\n<b>${n}</b>`, kb([[[`📿 +1`, `ot:${n + 1}`], ['↺', 'ot:0']], [[en ? 'Home' : '🏠 الرئيسية', 'home']]])); }
// force=true: called after a network failure
export async function offline(body, S, force) {
  if (body.op === 'cb' || body.op === 'msg') {
    const d = body.op === 'cb' ? body.data : '';
    let m;
    if ((m = /^ad:(\w):(-?\d+):(\d+)$/.exec(d))) return adhkar(m[1], +m[2], +m[3], S);
    if (d === 'adhkarmenu') return adhkarMenu(S);
    if ((m = /^mq:l:(\d+)$/.exec(d))) return mushafList(+m[1], S);
    if ((m = /^mq:s:(\d+):(\d+)$/.exec(d))) return surah(+m[1], +m[2], S);
    if ((m = /^ot:(\d+)$/.exec(d))) return tasbih(S, +m[1]);
    if ((m = /^hd:o:(-?\d+)$/.exec(d))) return hadith(+m[1], S);
    if (!force && navigator.onLine) return null;
    if (d === 'q:menu') return mushafList(0, S);
    if ((m = /^nm:(-?\d+)$/.exec(d))) return names(+m[1], S);
    if (d === 'hd:menu') return hadith(0, S);
    if (d === 'tb:open') return tasbih(S, 0);
    if (d === 'qibla') return qibla(S);
    if (d === 'times') return times(S);
  }
  return null;
}
