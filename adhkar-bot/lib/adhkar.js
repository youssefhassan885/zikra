import { readFileSync } from 'node:fs';
import { q } from './db.js';
const D = JSON.parse(readFileSync(new URL('./adhkar-data.json', import.meta.url), 'utf8'));
const clean = s => s.replace(/^\(\(|\)\)$/g, '').replace(/\s+/g, ' ').trim();
// morning list excludes evening-only items; evening excludes morning-only (indexes checked against Hisn al-Muslim cat 27)
const MORNING_SKIP = new Set([22]), EVENING_SKIP = new Set([18, 19, 20]);
const SETS = {
  m: { cat: '27', skip: MORNING_SKIP, ar: 'أذكار الصباح', en: 'Morning adhkar', icon: '🌅' },
  e: { cat: '27', skip: EVENING_SKIP, ar: 'أذكار المساء', en: 'Evening adhkar', icon: '🌇' },
  s: { cat: '28', skip: new Set(), ar: 'أذكار النوم', en: 'Sleep adhkar', icon: '🌙' },
  a: { cat: '25', skip: new Set(), ar: 'أذكار بعد الصلاة', en: 'After-prayer adhkar', icon: '🕌' },
  w: { cat: '1', skip: new Set(), ar: 'أذكار الاستيقاظ', en: 'Waking-up adhkar', icon: '☀️' },
};
export function setInfo(k) { return SETS[k]; }
export function items(k) {
  const s = SETS[k];
  return D[s.cat].items.map((x, i) => ({ ...x, i })).filter(x => !s.skip.has(x.i));
}
export function card(k, idx, lang) {
  const list = items(k); const it = list[idx]; const s = SETS[k];
  let txt = clean(lang === 'en' ? it.en : it.ar);
  // the source text gives the morning wording followed by the evening wording in [brackets]
  if (k === 'm') txt = txt.replace(/\s*\[[^\]]*\]/g, '');
  const evNote = k === 'e' && /\[/.test(txt) ? (lang === 'en' ? '\n\n<i>Note: in the evening use the wording in [brackets].</i>' : '\n\n<i>تنبيه: في المساء اقرأ الصيغة المسائية المذكورة بين [ ].</i>') : '';
  return { text: `${s.icon} <b>${lang === 'en' ? s.en : s.ar}</b> (${idx + 1}/${list.length})\n\n${txt.length > 3500 ? txt.slice(0, 3500) + '…' : txt}${evNote}\n\n${lang === 'en' ? 'Repeat' : 'التكرار'}: <b>${it.n}</b>`, n: it.n, total: list.length };
}
// periodic pool: short istighfar / tasbih / salawat from Hisn al-Muslim (+ admin custom)
let pool;
export async function periodicPool() {
  if (!pool) {
    pool = [];
    for (const c of ['129', '130', '107']) for (const x of D[c].items) { const a = clean(x.ar); if (a.length < 300) pool.push({ ar: a, en: clean(x.en), n: x.n }); }
  }
  const custom = await q("SELECT ar,en FROM custom_dhikr WHERE active=1 AND COALESCE(status,'approved')='approved'");
  return [...pool, ...custom.map(r => ({ ar: r.ar, en: r.en || r.ar, n: 0 }))];
}
export const PRAYER_VERSE = { ar: '﴿إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا﴾ [النساء: 103]', en: '“Indeed, prayer has been decreed upon the believers at specified times.” (An-Nisa 4:103)' };
