import { q } from './db.js';
// cached JSON fetch for verified public sources (Quran text/tafsir never change)
export async function cj(url, ttl = 0) {
  const k = 'api:' + url; const c = await q('SELECT v FROM day_cache WHERE k=?', [k]);
  if (c.length) return JSON.parse(c[0].v);
  const r = await fetch(url); if (!r.ok) throw new Error('fetch ' + r.status + ' ' + url);
  const j = await r.json(); const s = JSON.stringify(j);
  if (s.length < 400000) await q('INSERT OR REPLACE INTO day_cache(k,v) VALUES(?,?)', [k, s]);
  return j;
}
export const strip = h => h.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();
export const norm = s => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\ufeff]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^\u0621-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
export const AR_NUM = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
export function chunk(text, n = 3800) { const out = []; let rest = text; while (rest.length > n) { let i = rest.lastIndexOf('\n', n); if (i < n / 2) i = rest.lastIndexOf(' ', n); if (i < 1) i = n; out.push(rest.slice(0, i)); rest = rest.slice(i).trim(); } if (rest) out.push(rest); return out; }
