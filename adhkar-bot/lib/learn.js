import { als } from './appctx.js';
import { readFileSync } from 'node:fs';
import { q } from './db.js';
import { send, edit, ikb, esc, call } from './tg.js';
import { cj, strip, norm, chunk } from './api.js';
import { ayahText, ayahByAbs, ayahByRef, parseRef, ayahLabel, tafsirText, TAFSIR } from './quran.js';
import { gen } from './gemini.js';

const MUT = Object.values(JSON.parse(readFileSync(new URL('./mut.json', import.meta.url), 'utf8'))).flat();
// dataset ayah numbers are 0-based absolute indexes (verified: 2:3 = 9); AlQuran Cloud numbers are 1-based
for (const e of MUT) { const inc = x => ({ ayah: [].concat(x.ayah).map(n => n + 1).length === 1 ? [].concat(x.ayah)[0] + 1 : [].concat(x.ayah).map(n => n + 1) }); e.src = inc(e.src); e.muts = e.muts.map(inc); }
const asArr = x => Array.isArray(x) ? x : [x];
const absList = e => ({ src: asArr(e.src.ayah), muts: e.muts.map(m => asArr(m.ayah)) });

// ---------- mutashabihat
export function findMut(abs) {
  const out = [];
  for (const e of MUT) {
    const { src, muts } = absList(e);
    const groups = [src, ...muts];
    const gi = groups.findIndex(g => g.includes(abs));
    if (gi >= 0) out.push(groups.filter((_, i) => i !== gi).map(g => g));
  }
  return out;
}
function diffMark(a, b) { // bold words in `a` not in `b` (word-level LCS)
  const A = a.split(/\s+/), B = b.split(/\s+/); const na = A.map(norm), nb = B.map(norm);
  const dp = Array.from({ length: A.length + 1 }, () => Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = na[i] === nb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const keep = new Set(); let i = 0, j = 0; while (i < A.length && j < B.length) { if (na[i] === nb[j]) { keep.add(i); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++; }
  return A.map((w, k) => keep.has(k) ? esc(w) : `<b>${esc(w)}</b>`).join(' ');
}
export async function mutView(u, abs) {
  const lang = u.lang, ar = lang === 'ar'; const base = await ayahByAbs(abs); const sets = findMut(abs);
  if (!sets.length) return [`${ar ? 'مفيش متشابهات مسجلة للآية دي في قاعدة البيانات.\n(القاعدة تغطي أشهر المتشابهات التي تلتبس على الحفاظ، ليست حصرًا شاملًا.)' : 'No recorded mutashabihat for this ayah (the dataset covers the commonest ones, not an exhaustive list).'}`, ikb([[[ar ? '◀️' : '◀️', `q:ay:${abs}`]]])];
  const seen = new Set([abs]); const blocks = []; const btns = [];
  for (const grp of sets) for (const g of grp) {
    const a0 = g[0]; if (seen.has(a0)) continue; seen.add(a0);
    const d = await ayahByAbs(a0);
    blocks.push(`🔹 <b>${esc(ayahLabel(d, lang))}</b>\n${diffMark(ayahText(d), ayahText(base))}`);
    btns.push([ayahLabel(d, lang), `q:ay:${a0}`]);
    if (blocks.length >= 6) break;
  }
  const txt = `🔁 <b>${ar ? 'متشابهات' : 'Similar to'} ${esc(ayahLabel(base, lang))}</b>\n\n${esc(ayahText(base))}\n\n${blocks.join('\n\n')}\n\n<i>${ar ? 'الكلمات بالخط العريض هي الفروق عن الآية الأصلية. المصدر: Waqar144/Quran_Mutashabihat_Data (CC0)' : 'Bold words differ from the base ayah. Source: Waqar144/Quran_Mutashabihat_Data (CC0)'}</i>`;
  const rows = []; for (let i = 0; i < btns.length; i += 2) rows.push(btns.slice(i, i + 2));
  return [txt, ikb([...rows, [[ar ? '◀️ للآية' : '◀️ Ayah', `q:ay:${abs}`]]])];
}
export function mutMenu(lang) {
  const ar = lang === 'ar';
  return [ar ? '🔁 <b>المتشابهات</b>\nأداة لمراجعة الحفظ: لأي آية، أعرضلك الآيات المتشابهة معها مع إبراز الفروق.' : '🔁 <b>Mutashabihat</b>\nFor memorization: similar ayat with differences highlighted.', ikb([[[ar ? '🔎 ابحث بآية (مثال 2:255)' : '🔎 Look up an ayah (e.g. 2:255)', 'ms:find']], [[ar ? '🎯 اختبرني' : '🎯 Quiz me', 'ms:quiz']], [[ar ? '◀️' : '◀️', 'q:menu']]])];
}
export async function mutQuiz(u) {
  const lang = u.lang, ar = lang === 'ar'; const cands = MUT.filter(e => !Array.isArray(e.src.ayah) && e.muts.every(m => !Array.isArray(m.ayah)));
  const e = cands[Math.floor(Math.random() * cands.length)]; const { src, muts } = absList(e);
  const opts = [src[0], ...muts.map(m => m[0]).slice(0, 3)]; const shuffled = opts.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const d = await ayahByAbs(src[0]); const labels = await Promise.all(shuffled.map(async v => ayahLabel(await ayahByAbs(v), lang)));
  return [`🎯 <b>${ar ? 'اختبار المتشابهات' : 'Mutashabihat quiz'}</b>\n\n${esc(ayahText(d))}\n\n${ar ? 'الآية دي في أنهي موضع؟' : 'Where is this ayah?'}`, ikb([...shuffled.map((v, i) => [[labels[i], `ms:ans:${v}:${src[0]}`]]), [[ar ? '◀️' : '◀️', 'ms:menu']]])];
}

// ---------- recitation check
export function wordDiff(target, said) { // word-level alignment on normalized text
  const T = norm(target).split(' ').filter(Boolean), S = norm(said).split(' ').filter(Boolean);
  const n = T.length, m = S.length; const dp = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = T[i] === S[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && T[i] === S[j]) { ops.push(['ok', T[i]]); i++; j++; }
    else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) { ops.push(['extra', S[j]]); j++; }
    else { ops.push(['miss', T[i]]); i++; }
  }
  // merge adjacent miss+extra into "wrong"
  const out = []; for (let k = 0; k < ops.length; k++) { if (ops[k][0] === 'miss' && ops[k + 1]?.[0] === 'extra') { out.push(['wrong', ops[k][1], ops[k + 1][1]]); k++; } else if (ops[k][0] === 'extra' && ops[k + 1]?.[0] === 'miss') { out.push(['wrong', ops[k + 1][1], ops[k][1]]); k++; } else out.push(ops[k]); }
  return out;
}
export function diffReport(ops, lang) {
  const ar = lang === 'ar'; const bad = ops.filter(o => o[0] !== 'ok'); const total = ops.filter(o => o[0] !== 'extra').length || 1;
  const acc = Math.round(100 * ops.filter(o => o[0] === 'ok').length / total);
  const line = o => o[0] === 'miss' ? `➖ ${ar ? 'كلمة ناقصة' : 'missed'}: <b>${esc(o[1])}</b>` : o[0] === 'extra' ? `➕ ${ar ? 'كلمة زيادة' : 'extra'}: <b>${esc(o[1])}</b>` : `❌ ${ar ? 'اتقالت' : 'said'} <b>${esc(o[2])}</b> ${ar ? 'بدل' : 'instead of'} <b>${esc(o[1])}</b>`;
  return { acc, text: bad.length ? bad.slice(0, 25).map(line).join('\n') : (ar ? '✅ مفيش أخطاء في الكلمات' : '✅ no word errors') };
}
export async function recitationCheck(u, fileId, absFrom, absTo) {
  const lang = u.lang, ar = lang === 'ar';
  const f = await call('getFile', { file_id: fileId });
  let buf; { const st = als.getStore(); if (st && f.file_path.startsWith('app/')) buf = st.voice; else { const r = await fetch(`https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${f.file_path}`); buf = Buffer.from(await r.arrayBuffer()); } }
  if (buf.length > 8 * 1024 * 1024) return ar ? 'الملف الصوتي كبير. ابعت مقطع أقصر (أقل من دقيقتين).' : 'Audio too long. Send under 2 minutes.';
  let target = ''; const ayahs = []; for (let a = absFrom; a <= absTo; a++) { const d = await ayahByAbs(a); ayahs.push(d); target += ' ' + ayahText(d); }
  const prompt = 'You are a Quran recitation transcriber. Transcribe exactly what the reciter says in Arabic, word for word, without diacritics, without correcting mistakes, and without adding anything. Then list possible tajweed or pronunciation issues you actually hear (best effort, may be empty). Return JSON: {"transcript": string, "tajweed": [string]} where tajweed notes are short Arabic sentences.';
  const mime = als.getStore()?.mime || (f.file_path.endsWith('.mp3') ? 'audio/mp3' : 'audio/ogg');
  const out = JSON.parse(await gen([{ text: prompt }, { inlineData: { mimeType: mime, data: buf.toString('base64') } }], { json: true, temperature: 0 }));
  const ops = wordDiff(target, out.transcript || ''); const rep = diffReport(ops, lang);
  const tj = (out.tajweed || []).slice(0, 5).map(x => `• ${esc(x)}`).join('\n');
  return `🎙 <b>${ar ? 'نتيجة التسميع' : 'Recitation check'}</b> — ${esc(ayahLabel(ayahs[0], lang))}${ayahs.length > 1 ? '…' : ''}\n${ar ? 'دقة الكلمات' : 'Word accuracy'}: <b>${rep.acc}%</b>\n\n${rep.text}` + (tj ? `\n\n🧩 <b>${ar ? 'ملاحظات تجويد (تقريبية)' : 'Tajweed notes (best effort)'}</b>\n${tj}` : '') + `\n\n<i>${ar ? 'ده تقييم آلي مساعد وليس بديلًا عن شيخ/معلم متقن. الأخطاء في الكلمات مقارنة بالنص المعتمد، وملاحظات التجويد تقريبية وقد تخطئ.' : 'Automated aid, not a replacement for a qualified teacher. Word errors are compared with the verified text; tajweed notes are best-effort and may be wrong.'}</i>`;
}

// ---------- AI assistant (retrieve then explain)
const SYS = `You are an Islamic study assistant inside a Telegram bot. Rules:
1) Answer ONLY from the SOURCES provided below (Quran ayat and tafsir excerpts). If they do not cover the question, say you could not find it in the available sources and suggest asking a scholar. Never invent ayat, hadith, narrations or tafsir.
2) Cite sources inline like (Surah name ayah:number, Tafsir name).
3) Do NOT issue fatwas or rulings (halal/haram, validity of worship, divorce, inheritance, etc.). For such questions, explain only what the sources say and tell the user to ask Dar al-Ifta or a qualified scholar.
4) Reply in the user's language (Egyptian-friendly Arabic if Arabic). Be concise (under 250 words). Use plain text, no markdown headers.`;
export async function aiLimit(uid, max = 12) {
  const h = Math.floor(Date.now() / 3600000);
  const r = (await q('INSERT INTO ai_usage(uid,hour,n) VALUES(?,?,1) ON CONFLICT(uid,hour) DO UPDATE SET n=n+1 RETURNING n', [uid, h]))[0].n;
  return r <= max;
}
export async function askAI(u, question) {
  const lang = u.lang, ar = lang === 'ar'; const refs = []; const m = question.match(/(\d{1,3})\s*[:：]\s*(\d{1,3})/);
  if (m) refs.push(`${m[1]}:${m[2]}`);
  if (!refs.length) { // keyword search over simple text
    const kw = norm(question).split(' ').filter(w => w.length > 3).slice(0, 4).join(' ');
    if (kw) { try { const j = await cj(`https://api.alquran.cloud/v1/search/${encodeURIComponent(kw.split(' ')[0])}/all/quran-simple`); for (const x of (j.data?.matches || []).slice(0, 3)) refs.push(`${x.surah.number}:${x.numberInSurah}`); } catch {} }
  }
  if (!refs.length) return ar ? 'مقدرتش ألاقي آيات متعلقة بسؤالك في المصادر المتاحة. جرب تكتب رقم الآية (مثال 2:255) أو كلمة مفتاحية من الآية، أو اسأل أهل العلم / دار الإفتاء.' : "I couldn't find relevant ayat in the available sources. Try an ayah number (e.g. 2:255) or a keyword from the ayah, or ask a scholar.";
  const src = [];
  for (const ref of refs.slice(0, 3)) {
    const d = await ayahByRef(ref); const mu = await tafsirText(d.number, 'mu').catch(() => ''); const ik = (await tafsirText(d.number, 'ik').catch(() => '')).slice(0, 2500);
    src.push(`[Ayah ${d.surah.name} ${d.numberInSurah} (${ref})]\n${ayahText(d)}\nTafsir Al-Muyassar: ${mu}\nTafsir Ibn Kathir: ${ik}`);
  }
  const out = await gen([{ text: `SOURCES:\n${src.join('\n\n')}\n\nUSER QUESTION:\n${question}` }], { system: SYS, temperature: 0.2 });
  return `🤖 ${esc(out)}\n\n<i>${ar ? '⚠️ ده شرح آلي مساعد مبني على نصوص التفسير المعروضة، مش فتوى. للأحكام ارجع لدار الإفتاء أو أهل العلم.' : '⚠️ AI aid based on the tafsir texts above, not a fatwa. For rulings ask a scholar.'}</i>\n📚 ${refs.slice(0, 3).join(' · ')}`;
}
