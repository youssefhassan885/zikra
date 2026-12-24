import { q } from './db.js';
import { send, edit, answer, ikb, esc, call } from './tg.js';
import { cj, strip, AR_NUM, chunk, norm } from './api.js';

const A = 'https://api.alquran.cloud/v1';
export const RECITERS = {
  af: { ar: 'مشاري العفاسي', en: 'Mishary Alafasy', srv: 'mishary-alafasy/r1', ayah: ['isl', 'ar.alafasy'] },
  hu: { ar: 'محمود خليل الحصري', en: 'Mahmoud Al-Husary', srv: 'mahmoud-husary/r1', ayah: ['isl', 'ar.husary'] },
  mi: { ar: 'محمد صديق المنشاوي', en: 'Al-Minshawi', srv: 'muhammad-minshawi/r1', ayah: ['isl', 'ar.minshawi'] },
  su: { ar: 'عبدالرحمن السديس', en: 'Abdurrahman As-Sudais', srv: 'abdulrahman-sudais/r1', ayah: ['ea', 'Abdurrahmaan_As-Sudais_192kbps'] },
  ab: { ar: 'عبدالباسط عبدالصمد', en: 'Abdul Basit', srv: 'abdulbasit-abdulsamad/r3', ayah: ['ea', 'Abdul_Basit_Murattal_192kbps'] },
  ma: { ar: 'ماهر المعيقلي', en: 'Maher Al-Muaiqly', srv: 'maher-muaiqly/r1', ayah: ['ea', 'MaherAlMuaiqly128kbps'] },
};
export const TAFSIR = {
  mu: { ar: 'الميسر', en: 'Al-Muyassar', t: 'a', id: 'ar.muyassar' }, ja: { ar: 'الجلالين', en: 'Al-Jalalayn', t: 'a', id: 'ar.jalalayn' },
  ik: { ar: 'ابن كثير', en: 'Ibn Kathir (Ar)', t: 'q', id: 14 }, qu: { ar: 'القرطبي', en: 'Al-Qurtubi', t: 'a', id: 'ar.qurtubi' },
  ba: { ar: 'البغوي', en: 'Al-Baghawi', t: 'a', id: 'ar.baghawi' }, wa: { ar: 'الوسيط', en: 'Al-Waseet', t: 'a', id: 'ar.waseet' },
  ie: { ar: 'Ibn Kathir (English)', en: 'Ibn Kathir (English)', t: 'q', id: 169 },
};
const BASM = 'بسم الله الرحمن الرحيم';
export function ayahText(d) { // API prepends the basmala to ayah 1 of each surah (except Al-Fatiha, At-Tawbah): show the ayah itself
  let t = d.text.replace(/^\ufeff/, '');
  if (d.numberInSurah === 1 && d.surah.number !== 1 && d.surah.number !== 9) { const w = t.split(' '); if (norm(w.slice(0, 4).join(' ')) === BASM) t = w.slice(4).join(' '); }
  return t;
}
export const BASM_TXT = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
export async function surahs() { return (await cj(`${A}/surah`)).data; }
export async function pageData(n) { return (await cj(`${A}/page/${n}/quran-uthmani`)).data; }
export async function ayahByAbs(n) { return (await cj(`${A}/ayah/${n}/quran-uthmani`)).data; }
export async function ayahByRef(ref) { return (await cj(`${A}/ayah/${ref}/quran-uthmani`)).data; }
export function parseRef(t) { const m = t.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/^(\d{1,3})\s*[:\-.\s]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/); return m ? { s: +m[1], a: +m[2], to: m[3] ? +m[3] : null } : null; }
export async function absOf(s, a) { return (await ayahByRef(`${s}:${a}`)).number; }
export const ayahLabel = (d, lang) => `${lang === 'en' ? d.surah.englishName : d.surah.name.replace('سُورَةُ ', '')} ${d.numberInSurah}`;

function pageText(d, lang) {
  let out = ''; let cur = 0;
  for (const a of d.ayahs) {
    if (a.surah.number !== cur) { cur = a.surah.number; out += `\n<b>﴿ ${esc(a.surah.name)} ﴾</b>\n`; if (a.numberInSurah === 1 && cur !== 1 && cur !== 9) out += `${BASM_TXT}\n`; }
    out += `${esc(ayahText(a))} ﴿${AR_NUM(a.numberInSurah)}﴾ `;
  }
  return out.trim();
}
export async function pageView(u, n) {
  const lang = u.lang; n = Math.max(1, Math.min(604, n)); const d = await pageData(n);
  const bm = await q("SELECT 1 FROM bookmarks WHERE uid=? AND kind='bm' AND page=?", [u.id, n]);
  await q("INSERT INTO bookmarks(uid,kind,page) VALUES(?,'last',?) ON CONFLICT(uid,kind,page) DO NOTHING", [u.id, n]);
  await q("DELETE FROM bookmarks WHERE uid=? AND kind='last' AND page<>?", [u.id, n]);
  const juz = d.ayahs[0].juz;
  const txt = `📖 <b>${lang === 'ar' ? 'صفحة' : 'Page'} ${n}</b> · ${lang === 'ar' ? 'الجزء' : 'Juz'} ${juz}\n\n${pageText(d, lang)}`;
  const nums = d.ayahs.map(a => [`${a.numberInSurah}`, `q:ay:${a.number}`]);
  const rows = []; for (let i = 0; i < nums.length; i += 6) rows.push(nums.slice(i, i + 6));
  const kb = ikb([
    [[lang === 'ar' ? '👆 اضغط رقم آية للتفسير والاستماع' : '👆 tap an ayah number', 'noop']], ...rows,
    [[n > 1 ? '▶️' : '·', `q:p:${n - 1}`], [bm.length ? '🔖✅' : '🔖', `q:bm:${n}`], [n < 604 ? '◀️' : '·', `q:p:${n + 1}`]].map(x => lang === 'ar' ? x : x),
    [[lang === 'ar' ? '🔢 اذهب لصفحة/آية' : '🔢 Go to page/ayah', 'q:goto'], [lang === 'ar' ? '📚 القائمة' : '📚 Menu', 'q:menu']],
  ]);
  return [txt.length > 4000 ? txt.slice(0, 3990) + '…' : txt, kb];
}
export async function ayahView(u, abs) {
  const lang = u.lang; const d = await ayahByAbs(abs);
  const tf = Object.entries(TAFSIR).map(([k, v]) => [v[lang], `q:tf:${abs}:${k}`]); const trows = []; for (let i = 0; i < tf.length; i += 3) trows.push(tf.slice(i, i + 3));
  const txt = `📖 <b>${esc(d.surah.name)}</b> · ${lang === 'ar' ? 'آية' : 'ayah'} ${d.numberInSurah}\n\n${esc(ayahText(d))} ﴿${AR_NUM(d.numberInSurah)}﴾`;
  return [txt, ikb([
    [[lang === 'ar' ? '📚 التفسير:' : '📚 Tafsir:', 'noop']], ...trows,
    [[lang === 'ar' ? '🎧 استمع' : '🎧 Listen', `q:au:${abs}`], [lang === 'ar' ? '🔁 متشابهات' : '🔁 Similar', `ms:of:${abs}`], [lang === 'ar' ? '🎙 سمّع' : '🎙 Recite', `rc:${abs}`]],
    [[`📄 ${lang === 'ar' ? 'للصفحة' : 'Page'} ${d.page}`, `q:p:${d.page}`], [abs > 1 ? '▶️' : '·', `q:ay:${abs - 1}`], [abs < 6236 ? '◀️' : '·', `q:ay:${abs + 1}`]],
  ])];
}
export async function tafsirText(abs, key) {
  const T = TAFSIR[key];
  if (T.t === 'a') { const j = await cj(`${A}/ayah/${abs}/${T.id}`); return strip(j.data.text); }
  const d = await ayahByAbs(abs); const j = await cj(`https://api.quran.com/api/v4/tafsirs/${T.id}/by_ayah/${d.surah.number}:${d.numberInSurah}`);
  return strip(j.tafsir.text);
}
export async function sendTafsir(u, abs, key) {
  const lang = u.lang, T = TAFSIR[key]; const d = await ayahByAbs(abs);
  const body = await tafsirText(abs, key);
  const parts = chunk(`📚 <b>${lang === 'ar' ? 'تفسير' : 'Tafsir'} ${T[lang]}</b>\n${esc(d.surah.name)} · ${d.numberInSurah}\n\n${esc(body)}`, 3800);
  for (const p of parts.slice(0, 3)) await send(u.id, p);
  if (parts.length > 3) await send(u.id, lang === 'ar' ? '… (النص طويل، اختصرناه. راجع الكتاب الأصلي للتفصيل)' : '… (long text, truncated)');
  await send(u.id, lang === 'ar' ? 'المصدر: AlQuran Cloud / Quran.com' : 'Source: AlQuran Cloud / Quran.com', ikb([[[lang === 'ar' ? '◀️ للآية' : '◀️ Back to ayah', `q:ay:${abs}`]]]));
}
export function ayahAudioUrl(abs, d, rec) {
  const [src, id] = RECITERS[rec].ayah;
  if (src === 'isl') return `https://cdn.islamic.network/quran/audio/128/${id}/${abs}.mp3`;
  return `https://everyayah.com/data/${id}/${String(d.surah.number).padStart(3, '0')}${String(d.numberInSurah).padStart(3, '0')}.mp3`;
}
export const surahAudioUrl = (s, rec) => `https://cdn.mp3quran.net/audio/${RECITERS[rec].srv}/${String(s).padStart(3, '0')}.mp3`;
// NOTE: cdn base is derived from mp3quran server field: https://cdn.mp3quran.net/audio/<slug>/rN/NNN.mp3

export function qMenu(lang) {
  const ar = lang === 'ar';
  return [ar ? '📖 <b>المصحف</b>\nاختار طريقة التصفح:' : '📖 <b>Mushaf</b>\nChoose how to browse:', ikb([
    [[ar ? '📚 السور' : '📚 Surahs', 'q:s:0'], [ar ? '🔟 الأجزاء' : '🔟 Juz', 'q:j']],
    [[ar ? '🔢 اذهب لصفحة/آية' : '🔢 Go to page/ayah', 'q:goto'], [ar ? '🔍 بحث' : '🔍 Search', 'q:find']],
    [[ar ? '🔖 العلامات' : '🔖 Bookmarks', 'q:bms'], [ar ? '▶️ أكمل من آخر قراءة' : '▶️ Continue', 'q:last']],
    [[ar ? '🎧 القارئ' : '🎧 Reciter', 'q:rec'], [ar ? '🔁 المتشابهات' : '🔁 Mutashabihat', 'ms:menu']],
    [[ar ? '📆 الورد اليومي' : '📆 Daily wird', 'wd:menu'], [ar ? '🏠' : '🏠', 'home']],
  ])];
}
export async function surahList(u, pg, mode) {
  const rg = mode === 'rg'; const pick = n => rg ? `q:rgp:${n}` : `q:sp:${n}`; const navp = n => rg ? `q:rg:${n}` : `q:s:${n}`;
  const lang = u.lang; const S = await surahs(); const per = 24; const slice = S.slice(pg * per, pg * per + per);
  const rows = []; for (let i = 0; i < slice.length; i += 2) rows.push(slice.slice(i, i + 2).map(s => [`${s.number}. ${lang === 'ar' ? s.name.replace('سُورَةُ ', '') : s.englishName}`, pick(s.number)]));
  const nav = []; if (pg > 0) nav.push(['▶️', navp(pg - 1)]); nav.push([`${pg + 1}/5`, 'noop']); if ((pg + 1) * per < 114) nav.push(['◀️', navp(pg + 1)]);
  return [rg ? (lang === 'ar' ? '🎯 اختار السورة اللي عايز تسمعها:' : '🎯 Choose the surah to play:') : (lang === 'ar' ? '📚 اختار السورة:' : '📚 Choose a surah:'), ikb([...rows, nav, [[lang === 'ar' ? '◀️ رجوع' : '◀️ Back', rg ? 'q:rec' : 'q:menu']]])];
}
export function juzList(lang) {
  const rows = []; for (let i = 1; i <= 30; i += 5) rows.push(Array.from({ length: 5 }, (_, k) => [`${i + k}`, `q:jp:${i + k}`]));
  return [lang === 'ar' ? '🔟 اختار الجزء:' : '🔟 Choose a juz:', ikb([...rows, [[lang === 'ar' ? '◀️ رجوع' : '◀️ Back', 'q:menu']]])];
}
export async function pageOfSurah(s) { return (await cj(`${A}/ayah/${s}:1/quran-uthmani`)).data.page; }
export async function pageOfJuz(j) { return (await cj(`${A}/juz/${j}/quran-uthmani`)).data.ayahs[0].page; }
export async function search(u, kw, pg = 0) {
  const lang = u.lang; const j = await cj(`${A}/search/${encodeURIComponent(kw)}/all/quran-simple`);
  const m = j.data?.matches || []; if (!m.length) return [lang === 'ar' ? 'مفيش نتائج.' : 'No results.', ikb([[[lang === 'ar' ? '◀️' : '◀️', 'q:menu']]])];
  const per = 5; const sl = m.slice(pg * per, pg * per + per);
  const txt = `🔍 <b>${esc(kw)}</b> (${m.length})\n\n` + sl.map(x => `• <b>${esc(x.surah.name.replace('سُورَةُ ', ''))} ${x.numberInSurah}</b>: ${esc(x.text)}`).join('\n\n');
  const kb = [...sl.map(x => [[`${x.surah.name.replace('سُورَةُ ', '')} ${x.numberInSurah}`, `q:ay:${x.number}`]])];
  return [txt, ikb([...kb, [[lang === 'ar' ? '◀️' : '◀️', 'q:menu']]])];
}
export async function bookmarks(u) {
  const r = await q("SELECT page FROM bookmarks WHERE uid=? AND kind='bm' ORDER BY page", [u.id]);
  const lang = u.lang; if (!r.length) return [lang === 'ar' ? 'مفيش علامات. اضغط 🔖 على أي صفحة.' : 'No bookmarks yet. Tap 🔖 on any page.', ikb([[[lang === 'ar' ? '◀️' : '◀️', 'q:menu']]])];
  return [lang === 'ar' ? '🔖 علاماتك:' : '🔖 Your bookmarks:', ikb([...r.map(x => [[`${lang === 'ar' ? 'صفحة' : 'Page'} ${x.page}`, `q:p:${x.page}`]]), [[lang === 'ar' ? '◀️' : '◀️', 'q:menu']]])];
}
export function recMenu(lang, cur) { return [lang === 'ar' ? '🎧 اختار القارئ:' : '🎧 Choose a reciter:', ikb([...Object.entries(RECITERS).map(([k, v]) => [[`${cur === k ? '● ' : ''}${v[lang]}`, `q:rs:${k}`]]), [[lang === 'ar' ? '🎯 سورة وآيات محددة' : '🎯 Surah + ayah range', 'q:rg:0']], [[lang === 'ar' ? '◀️' : '◀️', 'q:menu']]])]; }
export async function sendAyahAudio(u, abs, rec) {
  const d = await ayahByAbs(abs);
  await call('sendAudio', { chat_id: u.id, audio: ayahAudioUrl(abs, d, rec), title: `${d.surah.name} ${d.numberInSurah}`, performer: RECITERS[rec][u.lang] });
}
export async function sendSurahAudio(u, s, rec) {
  const S = await surahs(); const sr = S[s - 1];
  await call('sendAudio', { chat_id: u.id, audio: surahAudioUrl(s, rec), title: sr.name, performer: RECITERS[rec][u.lang] });
}

export const RANGE_MAX = 15;
export function parseRange(t) {
  const n = (t || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).match(/\d{1,3}/g);
  if (!n || n.length > 2) return null; const a = +n[0], b = n.length === 2 ? +n[1] : a; return a >= 1 && b >= a ? [a, b] : null;
}
export async function playRange(u, s, from, to, rec) {
  const lang = u.lang, S = await surahs(); const sr = S[s - 1]; if (!sr) return;
  if (from > sr.numberOfAyahs) return send(u.id, lang === 'ar' ? `السورة فيها ${sr.numberOfAyahs} آية بس.` : `This surah has only ${sr.numberOfAyahs} ayahs.`);
  to = Math.min(to, sr.numberOfAyahs); const end = Math.min(to, from + RANGE_MAX - 1); const abs0 = await absOf(s, from);
  const name = sr.name.replace('سُورَةُ ', '');
  await send(u.id, lang === 'ar' ? `🎧 ${name} من آية ${from} إلى ${end}${end < to ? ` (من ${from} لـ ${to}، بعت أول ${RANGE_MAX})` : ''}\nالقارئ: ${RECITERS[rec][lang]}` : `🎧 ${sr.englishName} ayah ${from} to ${end}`);
  for (let a = from; a <= end; a++) {
    try { await call('sendAudio', { chat_id: u.id, audio: ayahAudioUrl(abs0 + a - from, { surah: { number: s }, numberInSurah: a }, rec), title: `${name} ${a}`, performer: RECITERS[rec][lang] }); }
    catch { await send(u.id, lang === 'ar' ? `تعذر إرسال آية ${a}.` : `Could not send ayah ${a}.`); break; }
  }
  const rows = []; if (end < to) rows.push([[lang === 'ar' ? `▶️ كمل (${end + 1} - ${to})` : `▶️ Continue (${end + 1}-${to})`, `q:rgn:${s}:${end + 1}:${to}`]]);
  rows.push([[lang === 'ar' ? '🎯 اختيار تاني' : '🎯 Another', 'q:rg:0'], [lang === 'ar' ? '🏠' : '🏠', 'home']]);
  return send(u.id, lang === 'ar' ? 'خلصت ✅' : 'Done ✅', ikb(rows));
}
