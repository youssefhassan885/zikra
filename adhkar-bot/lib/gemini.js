const KEY = () => process.env.GEMINI_API_KEY;
const MODELS = () => [process.env.GEMINI_MODEL || 'gemini-flash-latest', process.env.GEMINI_FALLBACK || 'gemini-flash-lite-latest', 'gemini-3.5-flash'];
export async function gen(parts, { system, json = false, temperature = 0.2 } = {}) {
  if (!KEY()) throw new Error('GEMINI_API_KEY missing');
  let err;
  for (const m of MODELS()) {
    for (let i = 0; i < 1; i++) {
      let r; try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { signal: AbortSignal.timeout(15000), method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY() }, body: JSON.stringify({ ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}), contents: [{ role: 'user', parts }], generationConfig: { temperature, ...(json ? { responseMimeType: 'application/json' } : {}) } }) }); } catch (e) { err = e.message; continue; }
      const j = await r.json().catch(() => ({}));
      const t = j.candidates?.[0]?.content?.parts?.map(p => p.text).join('');
      if (t) return t;
      err = j.error?.message || `status ${r.status}`;
      if (r.status === 400 || r.status === 403) break;
    }
  }
  throw new Error('gemini: ' + err);
}
