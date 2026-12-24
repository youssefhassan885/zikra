import { q, kvGet, kvSet } from './db.js';
import { send, edit, ikb, esc } from './tg.js';
import { cj, chunk, norm } from './api.js';
import { getS, saveS } from './settings.js';
import { ayahText, ayahByAbs, ayahLabel, pageData } from './quran.js';
import { AR_NUM } from './api.js';

const HB = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
export const HCOL = { nawawi: ['الأربعون النووية', 'Nawawi 40'], qudsi: ['الأحاديث القدسية', 'Hadith Qudsi'], bukhari: ['صحيح البخاري', 'Sahih al-Bukhari'], muslim: ['صحيح مسلم', 'Sahih Muslim'], abudawud: ['سنن أبي داود', 'Sunan Abi Dawud'], tirmidhi: ['جامع الترمذي', 'Jami at-Tirmidhi'] };
const CONSENSUS = new Set(['bukhari', 'muslim']);
async function fetchH(col, n, section) {
  if (section) { const j = await cj(`${HB}/ara-${col}/sections/${section}.json`); return j; }
  const j = await cj(`${HB}/ara-${col}.min.json`); return { hadiths: j.hadiths };
}
function gradeLine(h, col, lang) {
  const g = (h.grades || []).map(x => `${x.grade} (${x.name})`).join('، ');
  const ar = lang === 'ar';
  if (CONSENSUS.has(col)) return ar ? '✅ من الصحيحين (متفق على صحتها عند أهل العلم)' : '✅ From the Sahihayn';
  if (col === 'nawawi') return ar ? '📌 الأربعون النووية: أحاديث مختارة، ولكل حديث تخريجه في شروحها' : '📌 Nawawi 40: selected hadith; see commentaries for grading';
  return g ? `📌 ${ar ? 'الدرجة' : 'Grade'}: ${esc(g)}` : (ar ? '📌 الدرجة: غير متوفرة في المصدر، راجع أهل الحديث' : '📌 Grade: not available in this source');
}
export function hadithMenu(lang) { const ar = lang === 'ar'; return [ar ? '📜 <b>الأحاديث</b>\nاختار المجموعة:' : '📜 <b>Hadith</b>\nChoose a collection:', ikb([...Object.entries(HCOL).map(([k, v]) => [[v[ar ? 0 : 1], `hd:c:${k}`]]), [[ar ? '🎲 حديث اليوم (الأربعون النووية)' : "🎲 Today's hadith (Nawawi 40)", 'hd:day']], [[ar ? '🏠' : '🏠', 'home']]])]; }
export async function hadithView(u, col, sec, idx) { // nawawi/qudsi: whole-file index; others: section + index
  const ar = u.lang === 'ar'; const whole = col === 'nawawi' || col === 'qudsi';
  const j = whole ? await fetchH(col) : await fetchH(col, 0, sec); const arr = j.hadiths; idx = Math.max(0, Math.min(arr.length - 1, idx));
  const h = arr[idx]; const secName = !whole ? Object.values(j.metadata?.section || {})[0] || '' : '';
  const txt = chunk(`📜 <b>${HCOL[col][ar ? 0 : 1]}</b> · ${ar ? 'حديث' : 'Hadith'} ${h.hadithnumber}${secName ? `\n${ar ? 'الباب' : 'Book'} ${sec}: ${esc(secName)}` : ''}\n\n${esc(h.text)}\n\n${gradeLine(h, col, u.lang)}\n<i>${ar ? 'المصدر: hadith-api (fawazahmed0)' : 'Source: fawazahmed0/hadith-api'}</i>`, 3900)[0];
  const ref = whole ? `${col}:0:` : `${col}:${sec}:`;
  return [txt, ikb([[[idx > 0 ? '▶️' : '·', `hd:v:${ref}${idx - 1}`], [`${idx + 1}/${arr.length}`, 'noop'], [idx < arr.length - 1 ? '◀️' : '·', `hd:v:${ref}${idx + 1}`]], ...(whole ? [] : [[[ar ? '📂 باب تاني' : '📂 Other book', `hd:c:${col}`]]]), [[ar ? '◀️' : '◀️', 'hd:menu']]])];
}
export async function hadithDaily(u) {
  const j = await fetchH('nawawi'); const i = (Math.floor(Date.now() / 86400000)) % j.hadiths.length; return hadithView(u, 'nawawi', 0, i);
}
// ---------- Names of Allah
export async function namesView(u, pg) {
  const ar = u.lang === 'ar'; const from = pg * 11 + 1, to = Math.min(99, from + 10); const j = await cj(`https://api.aladhan.com/v1/asmaAlHusna/${Array.from({ length: to - from + 1 }, (_, k) => from + k).join(',')}`);
  const txt = `🌟 <b>${ar ? 'أسماء الله الحسنى' : 'Names of Allah'}</b> (${from}-${to})\n\n` + j.data.map(n => `${n.number}. <b>${n.name}</b> — ${n.transliteration}${ar ? '' : ` — ${esc(n.en.meaning)}`}`).join('\n') + `\n\n<i>${ar ? 'المصدر: Aladhan API' : 'Source: Aladhan API'}</i>`;
  return [txt, ikb([[[pg > 0 ? '▶️' : '·', `nm:${pg - 1}`], [`${pg + 1}/9`, 'noop'], [to < 99 ? '◀️' : '·', `nm:${pg + 1}`]], [['🏠', 'home']]])];
}
// ---------- Zakat (money). Nisab uses 85g gold or 595g silver per scholarly standard; user supplies prices.
export const ZK_STEPS = [['gp', 'سعر جرام الذهب عيار 24 بالعملة اللي بتحسب بيها (رقم)'], ['cash', 'إجمالي النقد والمدخرات والبنك (رقم)'], ['gold', 'وزن الذهب اللي معاك للادخار/الحلي بالجرام (0 لو مفيش)'], ['trade', 'قيمة عروض التجارة (0 لو مفيش)'], ['debt', 'الديون المستحقة عليك حالًا (0 لو مفيش)']];
export function zakatCalc(v) {
  const nisab = 85 * v.gp; const total = v.cash + v.gold * v.gp + v.trade - v.debt; const due = total >= nisab ? total * 0.025 : 0;
  return { nisab, total, due };
}
export const zakatText = (v, r) => `🧮 <b>حاسبة الزكاة</b>\n\nالنصاب (85 جرام ذهب): <b>${r.nisab.toFixed(2)}</b>\nإجمالي المال الزكوي بعد الديون: <b>${r.total.toFixed(2)}</b>\n${r.due > 0 ? `✅ بلغ النصاب. الزكاة الواجبة (2.5%): <b>${r.due.toFixed(2)}</b>` : '❌ لم يبلغ النصاب (أو لم يحل عليه الحول): لا زكاة'}\n\n<i>الزكاة تجب بعد مرور سنة هجرية على المال وبلوغ النصاب. الحساب تقريبي للمساعدة، ولتفاصيل حالتك اسأل دار الإفتاء أو أهل العلم.</i>`;
export const LINKS = [['🏛 دار الإفتاء المصرية', 'https://www.dar-alifta.org/ar'], ['❓ الإسلام سؤال وجواب', 'https://islamqa.info/ar'], ['📚 إسلام ويب - الفتاوى', 'https://www.islamweb.net/ar/fatwa']];
// ---------- Wird & daily verse
export const WIRD_OPTS = [1, 2, 4, 5, 10, 20];
export function wirdMenu(u) {
  const ar = u.lang === 'ar', s = getS(u); const pos = s.wird_pos || 1;
  const txt = `📆 <b>${ar ? 'الورد اليومي' : 'Daily wird'}</b>\n\n${ar ? 'الحالة' : 'Status'}: ${s.wird ? '✅' : '❌'}\n${ar ? 'عدد الصفحات يوميًا' : 'Pages per day'}: <b>${s.wird_pages}</b> (${ar ? 'ختمة كل' : 'khatma every'} ~${Math.ceil(604 / s.wird_pages)} ${ar ? 'يوم' : 'days'})\n${ar ? 'الوقت' : 'Time'}: ${s.wird_time}\n${ar ? 'وصلت لصفحة' : 'Next page'}: <b>${pos}</b>`;
  return [txt, ikb([[[s.wird ? '❌ ' + (ar ? 'إيقاف' : 'Off') : '✅ ' + (ar ? 'تشغيل' : 'On'), 'wd:t']], WIRD_OPTS.map(n => [`${s.wird_pages === n ? '● ' : ''}${n}`, `wd:n:${n}`]), [['🕘 08:00', 'wd:h:08:00'], ['🕘 14:00', 'wd:h:14:00'], ['🕘 21:00', 'wd:h:21:00']], [[ar ? '📖 افتح ورد النهارده' : '📖 Open today', `q:p:${pos}`]], [[ar ? '◀️' : '◀️', 'q:menu']]])];
}
export async function wirdMessage(u) {
  const ar = u.lang === 'ar', s = getS(u); const a = s.wird_pos || 1, b = Math.min(604, a + s.wird_pages - 1);
  return [`📆 <b>${ar ? 'وردك اليوم' : "Today's wird"}</b>\n\n${ar ? 'من صفحة' : 'Pages'} <b>${a}</b> ${ar ? 'إلى' : 'to'} <b>${b}</b>`, ikb([[[ar ? '📖 افتح' : '📖 Open', `q:p:${a}`], [ar ? 'تم ✅' : 'Done ✅', `wd:done:${b}`]]])];
}
export async function verseOfDay(u) {
  const ar = u.lang === 'ar'; let abs = (Math.floor(Date.now() / 86400000) * 97) % 6236 + 1; let d;
  for (let i = 0; i < 40; i++) { d = await ayahByAbs(((abs + i - 1) % 6236) + 1); if (d.text.length > 60 && d.text.length < 400) break; }
  return [`🌿 <b>${ar ? 'آية اليوم' : 'Verse of the day'}</b>\n\n${esc(ayahText(d))} ﴿${AR_NUM(d.numberInSurah)}﴾\n\n— ${esc(ayahLabel(d, u.lang))}`, ikb([[[ar ? '📚 التفسير' : '📚 Tafsir', `q:tf:${d.number}:mu`], [ar ? '🎧 استمع' : '🎧 Listen', `q:au:${d.number}`]], [[ar ? '📖 افتح الصفحة' : '📖 Page', `q:p:${d.page}`]]])];
}
