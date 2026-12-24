// Native Quran: index, reader, word search, bookmarks, last position, khatma + hifz planners. Text: bundled AlQuran Cloud uthmani; juz/page/hizb starts from AlQuran Cloud.
const LS = { get: (k, d) => { try { const v = localStorage.getItem('z_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => localStorage.setItem('z_' + k, JSON.stringify(v)) };
const dc = {}; const loadD = async f => dc[f] || (dc[f] = await (await fetch('data/' + f)).json());
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (k, n) => { const [y, m, d] = k.split('-').map(Number); const x = new Date(y, m - 1, d + n); return dkey(x); };
const diffDays = (a, b) => { const f = k => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }; return f(a) - f(b); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const el = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); const r = d.firstElementChild; if (r.classList.contains('msgc')) r.style.whiteSpace = 'normal'; return r; };
const BISM = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
let Q = null, IDX = null;
async function init() { if (!Q) { Q = await loadD('quran.json'); IDX = await loadD('index.json'); } }
const ayahText = (s, i) => { let t = Q[s - 1][4][i - 1].replace(/^\uFEFF/, ''); if (i === 1 && s !== 1 && s !== 9) t = t.split(' ').slice(4).join(' '); return t; };
const norm = t => t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
let NQ = null; const normQ = () => NQ || (NQ = Q.map(s => s[4].map((a, i) => norm(ayahText(s[0], i + 1)))));
const sname = (s, en) => en ? Q[s - 1][2] : Q[s - 1][1].replace(/^سُورَةُ\s*/, '');
const pageOf = (s, a) => { let p = 1; IDX.page.forEach((x, i) => { if (x[0] < s || (x[0] === s && x[1] <= a)) p = i + 1; }); return p; };
const juzOf = (s, a) => { let j = 1; IDX.juz.forEach((x, i) => { if (x[0] < s || (x[0] === s && x[1] <= a)) j = i + 1; }); return j; };
const flat = (s, a) => { let n = 0; for (let i = 0; i < s - 1; i++) n += Q[i][4].length; return n + a; };
const unflat = n => { let s = 1; while (n > Q[s - 1][4].length) { n -= Q[s - 1][4].length; s++; } return [s, n]; };

const st = () => LS.get('qr', { fs: 24, night: 0, last: null, bm: [], fav: [] });
const stSave = x => LS.set('qr', x);

export async function quranView(root, en, ctx, view = 'home', arg) {
  await init(); const { toast, legacy } = ctx; const P = st();
  const redo = (v, a) => quranView(root, en, ctx, v, a);
  const T = (a, e) => en ? e : a; const back = (v = 'home') => `<button class="btn" data-back="${v}" style="margin-top:10px">${T('رجوع', 'Back')}</button>`;
  root.innerHTML = '';
  const bindBack = c => c.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { window.__zkAudio && window.__zkAudio.stop(); redo(b.dataset.back); });
  const input = 'padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit;width:100%;box-sizing:border-box';

  if (view === 'home') {
    const last = P.last; const c = el(`<div class="msgc"><b>📖 ${T('المصحف الشريف', 'Holy Quran')}</b>
      ${last ? `<button class="btn gold" id="qCont" style="width:100%;margin:10px 0">▶ ${T('كمّل من آخر موضع', 'Continue')}: ${esc(sname(last.s, en))} ${last.a}</button>` : ''}
      <input id="qSearch" placeholder="${T('ابحث بكلمة أو سورة...', 'Search a word or surah...')}" style="${input};margin:6px 0">
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0"><button class="btn" id="tS">${T('السور', 'Surahs')}</button><button class="btn" id="tJ">${T('الأجزاء', 'Juz')}</button><button class="btn" id="tH">${T('الأحزاب', 'Hizb')}</button><button class="btn" id="tB">🔖 ${T('العلامات', 'Bookmarks')} (${P.bm.length})</button><button class="btn" id="tF">⭐ ${T('المفضلة', 'Favorites')} (${P.fav.length})</button></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn gold" id="tK">📆 ${T('خطط الختم', 'Khatma plans')}</button><button class="btn gold" id="tSal">🤍 ${T('الصلاة على النبي', 'Salawat reminder')}</button><button class="btn gold" id="tDu">🤲 ${T('أدعية قرآنية', 'Quranic duas')}</button><button class="btn gold" id="tHf">🧠 ${T('الحفظ والمراجعة', 'Hifz & review')}</button></div>
      <button class="btn" id="tL" style="margin-top:10px;width:100%">🎧 ${T('تلاوة وتفسير وخدمات أونلاين', 'Audio, tafsir & online services')}</button></div>`);
    c.querySelector('#qCont')?.addEventListener('click', () => redo('read', { s: last.s, a: last.a }));
    c.querySelector('#qSearch').addEventListener('keydown', e => { if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) redo('search', v); } });
    c.querySelector('#tS').onclick = () => redo('surahs'); c.querySelector('#tJ').onclick = () => redo('juz'); c.querySelector('#tH').onclick = () => redo('hizb'); c.querySelector('#tB').onclick = () => redo('bm'); c.querySelector('#tF').onclick = () => redo('fav'); c.querySelector('#tK').onclick = () => redo('khatma'); c.querySelector('#tDu').onclick = () => redo('duas'); c.querySelector('#tSal').onclick = () => redo('sal'); c.querySelector('#tHf').onclick = () => redo('hifz'); c.querySelector('#tL').onclick = () => legacy();
    root.appendChild(c); return;
  }
  if (view === 'sal') {
    const c0 = salCfg(); const save = o => { const n = { ...salCfg(), ...o }; localStorage.setItem('z_sal', JSON.stringify(n)); ctx.resched && ctx.resched(); };
    const c = el(`<div class="msgc"><b>🤍 ${T('تذكير الصلاة على النبي ﷺ', 'Salawat reminder')}</b><p style="color:var(--mut);font-size:13px">${T('تذكير بإشعار كل فترة تحددها، بره أوقات الهدوء ما بيبعتش.', 'A notification at the interval you choose, silent outside your active hours.')}</p>
    <label style="display:flex;justify-content:space-between;padding:10px 4px;border-top:1px solid var(--line)"><span>${T('تفعيل التذكير', 'Enable')}</span><input id="sOn" type="checkbox" ${c0.on ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0f6b4b"></label>
    <label style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px;border-top:1px solid var(--line)"><span>${T('كل', 'Every')}</span><select id="sEv" style="${input}">${[30, 60, 90, 120, 180, 240].map(m => `<option value="${m}" ${c0.every === m ? 'selected' : ''}>${m >= 60 ? m / 60 + T(' ساعة', ' h') : m + T(' دقيقة', ' min')}</option>`).join('')}</select></label>
    <label style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px;border-top:1px solid var(--line)"><span>${T('من الساعة', 'From')}</span><input id="sFr" type="time" value="${c0.from}" style="${input}"></label>
    <label style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px;border-top:1px solid var(--line)"><span>${T('إلى الساعة', 'Until')}</span><input id="sTo" type="time" value="${c0.to}" style="${input}"></label>
    <div style="padding:10px 4px;border-top:1px solid var(--line)"><b>${T('الصيغ', 'Wording')}</b><div id="sV"></div></div>
    <label style="display:flex;justify-content:space-between;padding:10px 4px;border-top:1px solid var(--line)"><span>${T('تنبيه داخل التطبيق كمان (وهو مفتوح)', 'Also show inside the app while open')}</span><input id="sAp" type="checkbox" ${c0.app ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0f6b4b"></label>
    <p style="color:var(--mut);font-size:12px">${T('المصادر: الصيغ المعتادة للصلاة على النبي ﷺ، حديث مسلم (408)، وسورة الأحزاب 56 من نص المصحف المرفق. التنبيهات بتتجدد كل ما تفتح التطبيق (بتتجدول 3 أيام قدام).', 'Sources: the common salawat formulas, Muslim 408, and Al-Ahzab 56 from the bundled text. Notifications refresh whenever you open the app (3 days ahead).')}</p>${back()}</div>`);
    const V = c.querySelector('#sV'); SAL.forEach((v, i) => { const l = document.createElement('label'); l.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:6px 0;font-size:14px'; const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = c0.vars.includes(i); cb.style.cssText = 'width:20px;height:20px;accent-color:#0f6b4b;flex:none'; cb.onchange = () => { const cur = new Set(salCfg().vars); cb.checked ? cur.add(i) : cur.delete(i); if (!cur.size) { cb.checked = true; cur.add(i); toast(T('لازم صيغة واحدة على الأقل', 'Keep at least one')); } save({ vars: [...cur].sort() }); }; const sp = document.createElement('span'); sp.textContent = v.v ? T('آية الأحزاب 56', 'Al-Ahzab 56') : (en ? v.en : v.ar); l.append(cb, sp); V.appendChild(l); });
    c.querySelector('#sOn').onchange = e => { save({ on: e.target.checked ? 1 : 0 }); toast(T('اتحفظ', 'Saved')); };
    c.querySelector('#sEv').onchange = e => { save({ every: +e.target.value }); toast(T('اتحفظ', 'Saved')); };
    c.querySelector('#sFr').onchange = e => { save({ from: e.target.value || '08:00' }); toast(T('اتحفظ', 'Saved')); };
    c.querySelector('#sTo').onchange = e => { save({ to: e.target.value || '22:00' }); toast(T('اتحفظ', 'Saved')); };
    c.querySelector('#sAp').onchange = e => { save({ app: e.target.checked ? 1 : 0 }); toast(T('اتحفظ', 'Saved')); };
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'duas') {
    const DU = [[2,201,201],[3,8,8],[2,286,286],[14,40,41],[7,23,23],[20,25,28],[21,87,87],[25,74,74],[17,24,24],[23,118,118],[59,10,10],[66,8,8],[3,193,193],[2,127,128],[18,10,10],[20,114,114],[28,24,24],[21,83,83],[3,147,147],[3,16,16],[7,126,126],[10,85,86],[23,97,98],[40,7,7],[46,15,15],[60,5,5],[25,65,65],[12,101,101],[27,19,19],[71,28,28]];
    const txt = ([s, a, b]) => { const o = []; for (let i = a; i <= b; i++) o.push(ayahText(s, i) + ` ﴿${i}﴾`); return o.join(' '); };
    const ref = ([s, a, b]) => `${sname(s, en)} ${a}${b > a ? '-' + b : ''}`;
    const day = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000); const today = DU[day % DU.length];
    const c = el(`<div class="msgc"><b>🤲 ${T('أدعية من القرآن', 'Duas from the Quran')}</b><p style="color:var(--mut);font-size:12.5px">${T('كل دعاء هو آية كاملة بسياقها من نص المصحف المرفق، مع اسم السورة ورقم الآية.', 'Each dua is the full verse in context from the bundled Mushaf text, with surah and ayah number.')}</p><div style="border:1px solid var(--gold);border-radius:14px;padding:10px;margin:8px 0"><div style="color:var(--mut);font-size:12.5px">⭐ ${T('دعاء اليوم', 'Dua of the day')} · ${esc(ref(today))}</div><div style="font-family:Amiri,Cairo,serif;font-size:21px;line-height:2.2;margin-top:6px">${esc(txt(today))}</div><button class="btn" id="tdc" style="margin-top:6px">${T('📋 نسخ', '📋 Copy')}</button></div><div id="L"></div>${back()}</div>`);
    const L = c.querySelector('#L'); DU.forEach(d => { const r = el(`<div style="border-top:1px solid var(--line);padding:10px 2px"><div style="color:var(--mut);font-size:12.5px">${esc(ref(d))}</div><div style="font-family:Amiri,Cairo,serif;font-size:19px;line-height:2.1">${esc(txt(d))}</div></div>`); r.querySelector('div:last-child').onclick = () => redo('read', { s: d[0], a: d[1] }); L.appendChild(r); });
    c.querySelector('#tdc').onclick = async () => { try { await navigator.clipboard.writeText(`${txt(today)}\n[${sname(today[0], false)}: ${today[1]}]\n\n— ذكرى`); toast(T('اتنسخ', 'Copied')); } catch { toast(T('فشل النسخ', 'Copy failed')); } };
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'surahs') {
    const c = el(`<div class="msgc"><b>${T('السور', 'Surahs')}</b><div id="L"></div>${back()}</div>`); const L = c.querySelector('#L');
    Q.forEach(s => { const r = el(`<div style="display:flex;justify-content:space-between;padding:10px 4px;border-top:1px solid var(--line);cursor:pointer"><span>${s[0]}. ${esc(sname(s[0], en))}</span><span style="color:var(--mut);font-size:12px">${s[4].length} ${T('آية', 'ayat')} · ${T(s[3] === 'Meccan' ? 'مكية' : 'مدنية', s[3])} · ${T('جزء', 'Juz')} ${juzOf(s[0], 1)}</span></div>`); r.onclick = () => redo('read', { s: s[0], a: 1 }); L.appendChild(r); });
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'juz' || view === 'hizb') {
    const arr = view === 'juz' ? IDX.juz : IDX.hizbq; const c = el(`<div class="msgc"><b>${view === 'juz' ? T('الأجزاء', 'Juz') : T('الأحزاب (أرباع الحزب)', 'Hizb quarters')}</b><div id="L"></div>${back()}</div>`); const L = c.querySelector('#L');
    arr.forEach((x, i) => { const lab = view === 'juz' ? `${T('الجزء', 'Juz')} ${i + 1}` : `${T('الحزب', 'Hizb')} ${Math.floor(i / 4) + 1} · ${T('ربع', 'Q')}${i % 4 + 1}`; const r = el(`<div style="display:flex;justify-content:space-between;padding:9px 4px;border-top:1px solid var(--line);cursor:pointer"><span>${lab}</span><span style="color:var(--mut);font-size:12.5px">${esc(sname(x[0], en))} : ${x[1]}</span></div>`); r.onclick = () => redo('read', { s: x[0], a: x[1] }); L.appendChild(r); });
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'search') {
    const q = norm(String(arg)).trim(); const words = q.split(/\s+/).filter(Boolean); const nq = normQ(); const res = [];
    // surah-name match
    const sm = Q.filter(s => norm(s[1]).includes(q) || s[2].toLowerCase().includes(q.toLowerCase()));
    for (let s = 0; s < 114 && res.length < 200; s++) nq[s].forEach((t, i) => { if (words.every(w => t.includes(w))) res.push([s + 1, i + 1]); });
    const c = el(`<div class="msgc"><b>🔍 ${esc(String(arg))}</b><p style="color:var(--mut);font-size:13px">${res.length >= 200 ? T('أول 200 نتيجة', 'First 200 results') : `${res.length} ${T('نتيجة', 'results')}`} · ${T('البحث بدون تشكيل', 'diacritics ignored')}</p><div id="L"></div>${back()}</div>`); const L = c.querySelector('#L');
    sm.slice(0, 5).forEach(s => { const r = el(`<div style="padding:10px 4px;border-top:1px solid var(--line);cursor:pointer"><b>📚 ${esc(sname(s[0], en))}</b></div>`); r.onclick = () => redo('read', { s: s[0], a: 1 }); L.appendChild(r); });
    if (!res.length && !sm.length) L.appendChild(el(`<p>${T('مفيش نتائج', 'No results')}</p>`));
    res.slice(0, 60).forEach(([s, a]) => { const r = el(`<div style="padding:10px 4px;border-top:1px solid var(--line);cursor:pointer"><div style="font-family:Amiri,Cairo,serif;font-size:19px;line-height:2">${esc(ayahText(s, a))}</div><span style="color:var(--mut);font-size:12px">${esc(sname(s, en))} : ${a}</span></div>`); r.onclick = () => redo('read', { s, a }); L.appendChild(r); });
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'bm' || view === 'fav') {
    const key = view === 'bm' ? 'bm' : 'fav'; const c = el(`<div class="msgc"><b>${view === 'bm' ? '🔖 ' + T('العلامات المرجعية', 'Bookmarks') : '⭐ ' + T('الآيات المفضلة', 'Favorite ayat')}</b><div id="L"></div>${back()}</div>`); const L = c.querySelector('#L');
    if (!P[key].length) L.appendChild(el(`<p style="color:var(--mut)">${T('فاضية. اضغط على أي آية في القراءة لإضافتها.', 'Empty. Tap an ayah while reading to add.')}</p>`));
    P[key].forEach((x, i) => { const r = el(`<div style="padding:10px 4px;border-top:1px solid var(--line)"><div style="font-family:Amiri,Cairo,serif;font-size:18px;line-height:2;cursor:pointer" class="go">${esc(ayahText(x.s, x.a))}</div><div style="display:flex;justify-content:space-between;align-items:center"><span style="color:var(--mut);font-size:12px">${esc(sname(x.s, en))} : ${x.a}</span><button class="icon-btn small">🗑</button></div></div>`); r.querySelector('.go').onclick = () => redo('read', x); r.querySelector('button').onclick = () => { if (!confirm(T('تمسحها؟', 'Remove?'))) return; P[key].splice(i, 1); stSave(P); redo(view); }; L.appendChild(r); });
    bindBack(c); root.appendChild(c); return;
  }
  if (view === 'read') {
    let { s, a } = arg; const PER = 15; const from = Math.floor((a - 1) / PER) * PER + 1; const to = Math.min(Q[s - 1][4].length, from + PER - 1);
    P.last = { s, a: from }; stSave(P);
    const dark = P.night ? 'background:#0a1a15;color:#e8f2ec;border-color:#1f4a3b' : '';
    const c = el(`<div class="msgc" style="${dark}"><div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><b>${esc(sname(s, en))}</b><span style="color:var(--mut);font-size:12px">${T('جزء', 'Juz')} ${juzOf(s, from)} · ${T('صفحة', 'p.')} ${pageOf(s, from)}</span><span><button class="icon-btn small" id="fm">A-</button><button class="icon-btn small" id="fp">A+</button><button class="icon-btn small" id="nt">${P.night ? '☀' : '🌙'}</button></span></div>
      ${from === 1 && s !== 1 && s !== 9 ? `<div style="text-align:center;font-family:Amiri,Cairo,serif;font-size:${P.fs}px;margin:10px 0">${BISM}</div>` : ''}
      <div id="tx" style="font-family:Amiri,Cairo,serif;font-size:${P.fs}px;line-height:2.3;text-align:justify;margin:10px 0"></div>
      <div id="bar" style="display:none;gap:6px;flex-wrap:wrap;position:sticky;bottom:6px;background:var(--card);padding:8px;border-radius:14px;border:1px solid var(--gold);box-shadow:var(--shadow);${P.night ? 'background:#12362b' : ''}"></div>
      <div style="display:flex;justify-content:space-between;margin-top:8px"><button class="btn" id="nx" ${to >= Q[s - 1][4].length && s === 114 ? 'disabled' : ''}>${T('التالي ◀', 'Next ▶')}</button><span style="color:var(--mut);font-size:12.5px;align-self:center">${from}-${to}/${Q[s - 1][4].length}</span><button class="btn" id="pv" ${from === 1 && s === 1 ? 'disabled' : ''}>${T('▶ السابق', '◀ Prev')}</button></div>${back()}</div>`);
    const tx = c.querySelector('#tx'), bar = c.querySelector('#bar');
    for (let i = from; i <= to; i++) { const sp = el(`<span data-a="${i}" style="cursor:pointer;border-radius:8px;padding:0 2px">${esc(ayahText(s, i))} <span style="color:#d4af37">﴿${i}﴾</span> </span>`); if (P.bm.some(x => x.s === s && x.a === i)) sp.style.background = 'rgba(212,175,55,.25)'; sp.onclick = () => select(i); tx.appendChild(sp); }
    const gl = i => { let n = 0; for (let k = 0; k < s - 1; k++) n += Q[k][4].length; return n + i; };
    let au = null; const stopAu = () => { if (au) { au.pause(); au.onended = null; au = null; } };
    const playAy = i => { stopAu(); if (i > to) { toast(T('انتهى المقطع', 'End of page')); return; } select(i); au = new Audio(`https://cdn.islamic.network/quran/audio/128/ar.alafasy/${gl(i)}.mp3`); au.onerror = () => toast(T('تعذر تشغيل الصوت. تأكد من الإنترنت.', 'Audio failed. Check internet.')); au.onended = () => playAy(i + 1); au.play().catch(() => toast(T('تعذر تشغيل الصوت', 'Audio failed'))); window.__zkAudio = { stop: stopAu }; };
    const showTafsir = async i => { let box = c.querySelector('#tf'); if (!box) { box = el(`<div id="tf" style="margin:8px 0;padding:10px;border:1px solid var(--gold);border-radius:14px;font-size:15px;line-height:1.9"></div>`); bar.before(box); } box.textContent = T('جارٍ التحميل...', 'Loading...'); try { const r = await (await fetch(`https://api.alquran.cloud/v1/ayah/${s}:${i}/ar.muyassar`, { signal: AbortSignal.timeout(15000) })).json(); if (r.code !== 200) throw 0; box.replaceChildren(el(`<b>${T('التفسير الميسر', 'Al-Tafsir Al-Muyassar')} · ${s}:${i}</b>`), el(`<p style="margin:6px 0">${esc(r.data.text)}</p>`), el(`<div style="color:var(--mut);font-size:11.5px">${T('المصدر: التفسير الميسر، مجمع الملك فهد لطباعة المصحف الشريف، عبر AlQuran Cloud', 'Source: Al-Tafsir Al-Muyassar, King Fahd Quran Complex, via AlQuran Cloud')}</div>`)); } catch { box.textContent = T('تعذر تحميل التفسير. يحتاج إنترنت.', 'Could not load tafsir. Needs internet.'); } };
    function select(i) {
      tx.querySelectorAll('span[data-a]').forEach(x => x.style.outline = x.dataset.a == i ? '2px solid #d4af37' : ''); bar.style.display = 'flex'; bar.innerHTML = '';
      const isB = P.bm.some(x => x.s === s && x.a === i), isF = P.fav.some(x => x.s === s && x.a === i);
      const mk = (t, f) => { const b = el(`<button class="btn" style="padding:7px 12px;font-size:13.5px">${t}</button>`); b.onclick = f; bar.appendChild(b); };
      mk(`${isB ? '🔖✔' : '🔖'} ${T('علامة', 'Mark')}`, () => { const Q2 = st(); const j = Q2.bm.findIndex(x => x.s === s && x.a === i); j >= 0 ? Q2.bm.splice(j, 1) : Q2.bm.push({ s, a: i }); stSave(Q2); toast(j >= 0 ? T('اتشالت العلامة', 'Removed') : T('اتحطت علامة', 'Bookmarked')); redo('read', { s, a: i }); });
      mk(`${isF ? '⭐✔' : '⭐'} ${T('مفضلة', 'Fav')}`, () => { const Q2 = st(); const j = Q2.fav.findIndex(x => x.s === s && x.a === i); j >= 0 ? Q2.fav.splice(j, 1) : Q2.fav.push({ s, a: i }); stSave(Q2); toast(j >= 0 ? T('اتشالت', 'Removed') : T('اتضافت', 'Added')); redo('read', { s, a: i }); });
      mk(`📍 ${T('آخر موضع', 'Set position')}`, () => { const Q2 = st(); Q2.last = { s, a: i }; stSave(Q2); toast(T('اتحفظ آخر موضع', 'Saved')); });
      const txt = `﴿${ayahText(s, i)}﴾\n[${sname(s, false)}: ${i}]\n\n— ذكرى`;
      mk(`▶ ${T('استماع', 'Listen')}`, () => playAy(i));
      mk(`📖 ${T('التفسير', 'Tafsir')}`, () => showTafsir(i));
      mk(`📋 ${T('نسخ', 'Copy')}`, async () => { try { await navigator.clipboard.writeText(txt); toast(T('اتنسخ', 'Copied')); } catch { toast(T('فشل النسخ', 'Copy failed')); } });
      mk(`📤 ${T('مشاركة', 'Share')}`, async () => { const PP = (window.Capacitor && window.Capacitor.Plugins) || {}; if (PP.Share) { try { await PP.Share.share({ text: txt }); } catch {} } else if (navigator.share) { try { await navigator.share({ text: txt }); } catch {} } else { try { await navigator.clipboard.writeText(txt); toast(T('اتنسخ (المشاركة مش متاحة)', 'Copied')); } catch {} } });
    }
    const fs = d => { const Q2 = st(); Q2.fs = Math.max(16, Math.min(44, Q2.fs + d)); stSave(Q2); redo('read', { s, a: from }); };
    c.querySelector('#fm').onclick = () => fs(-2); c.querySelector('#fp').onclick = () => fs(2);
    c.querySelector('#nt').onclick = () => { const Q2 = st(); Q2.night = Q2.night ? 0 : 1; stSave(Q2); redo('read', { s, a: from }); };
    c.querySelector('#nx').onclick = () => { stopAu(); if (to < Q[s - 1][4].length) redo('read', { s, a: to + 1 }); else if (s < 114) redo('read', { s: s + 1, a: 1 }); };
    c.querySelector('#pv').onclick = () => { stopAu(); if (from > 1) redo('read', { s, a: from - PER }); else if (s > 1) redo('read', { s: s - 1, a: Q[s - 2][4].length }); };
    bindBack(c); root.appendChild(c); window.scrollTo(0, 0); root.parentElement && (root.parentElement.scrollTop = 0); return;
  }
  if (view === 'khatma') return khatmaView(root, en, ctx, redo, T, back, bindBack, input);
  if (view === 'hifz') return hifzView(root, en, ctx, redo, T, back, bindBack, input);
}

// ---------- khatma
const plans = () => LS.get('khPlans', []);
const planSave = x => LS.set('khPlans', x);
const khHist = () => LS.get('khHist', []);
function portion(d, days) { // pages p0..p1 for 0-based day d
  const a = Math.floor(d * 604 / days) + 1, b = Math.floor((d + 1) * 604 / days); const sa = IDX.page[a - 1], eb = b < 604 ? IDX.page[b] : null;
  let end; if (eb) { end = [eb[0], eb[1] - 1]; if (end[1] < 1) { end = [eb[0] - 1, Q[eb[0] - 2][4].length]; } } else end = [114, 6];
  return { a, b, from: sa, to: end };
}
function planStart(p) { return p.paused ? addDays(p.start, diffDays(dkey(), p.pausedAt)) : p.start; }
function todayIdx(p) { return Math.min(p.days - 1, Math.max(0, diffDays(dkey(), planStart(p)))); }
async function khatmaView(root, en, ctx, redo, T, back, bindBack, input) {
  const { toast } = ctx; const L = plans(); const hist = khHist();
  const c = el(`<div class="msgc"><b>📆 ${T('خطط ختم القرآن', 'Khatma plans')}</b><div id="L"></div>
    <div style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px"><b>＋ ${T('خطة جديدة', 'New plan')}</b><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0" id="ch"></div>
    <input id="kd" type="number" inputmode="numeric" min="1" max="365" placeholder="${T('أو عدد أيام مخصص (1-365)', 'Or custom days (1-365)')}" style="${input};margin-bottom:6px"><input id="kn" placeholder="${T('اسم الخطة (اختياري)', 'Plan name (optional)')}" style="${input};margin-bottom:6px"><label style="display:flex;justify-content:space-between;align-items:center;margin:6px 0"><span>${T('تذكير يومي بالورد', 'Daily wird reminder')}</span><input type="time" id="kt" value="" style="padding:6px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></label>
    <button class="btn gold" id="kc" style="width:100%">${T('إنشاء الخطة', 'Create plan')}</button></div>
    ${hist.length ? `<div style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><b>🏁 ${T('سجل الختمات', 'Completed khatmas')} (${hist.length})</b>${hist.map(h => `<div style="color:var(--mut);font-size:13px;padding:4px 0">${esc(h.name)} · ${h.days} ${T('يوم', 'days')} · ${h.end}</div>`).join('')}</div>` : ''}${back()}</div>`);
  let chosen = 30; const ch = c.querySelector('#ch');
  [7, 15, 30, 60].forEach(n => { const b = el(`<button class="btn ${n === chosen ? 'gold' : ''}" data-n="${n}">${n} ${T('يوم', 'days')}</button>`); b.onclick = () => { chosen = n; c.querySelector('#kd').value = ''; ch.querySelectorAll('button').forEach(x => x.classList.toggle('gold', +x.dataset.n === n)); }; ch.appendChild(b); });
  c.querySelector('#kc').onclick = () => { const days = parseInt(c.querySelector('#kd').value, 10) || chosen; if (!(days >= 1 && days <= 365)) return toast(T('عدد الأيام مش صحيح', 'Invalid days')); const L2 = plans(); L2.push({ id: Date.now(), name: c.querySelector('#kn').value.trim() || `${T('ختمة', 'Khatma')} ${days} ${T('يوم', 'days')}`, days, start: dkey(), done: [], paused: 0, time: c.querySelector('#kt').value || null }); planSave(L2); ctx.resched && ctx.resched(); toast(T('اتعملت الخطة', 'Plan created')); redo('khatma'); };
  const box = c.querySelector('#L'); if (!L.length) box.appendChild(el(`<p style="color:var(--mut)">${T('مفيش خطط لسه. اعمل خطة من تحت.', 'No plans yet. Create one below.')}</p>`));
  L.forEach((p, pi) => {
    const ti = todayIdx(p), po = portion(ti, p.days); const doneN = p.done.length; const pct = Math.round(doneN / p.days * 100); const late = Math.max(0, ti - p.done.filter(x => x < ti).length); const isDone = p.done.includes(ti);
    const e = el(`<div style="border:1px solid var(--line);border-radius:16px;padding:12px;margin:10px 0"><div style="display:flex;justify-content:space-between"><b>${esc(p.name)}</b><span style="color:var(--mut);font-size:12.5px">${pct}%</span></div><div style="height:7px;border-radius:5px;background:var(--line);overflow:hidden;margin:8px 0"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#d4af37,#0f6b4b)"></div></div>
      <div style="font-size:14px">${p.paused ? '⏸ ' + T('متوقفة مؤقتًا', 'Paused') : `${T('ورد اليوم', 'Today')} (${T('يوم', 'day')} ${ti + 1}/${p.days})`}: ${esc(sname(po.from[0], en))} ${po.from[1]} → ${esc(sname(po.to[0], en))} ${po.to[1]} <span style="color:var(--mut)">(${T('صفحات', 'pages')} ${po.a}-${po.b})</span></div>
      <div style="color:var(--mut);font-size:12.5px;margin-top:4px">${T('المتبقي', 'Remaining')}: ${p.days - doneN} ${T('يوم', 'days')} · ${T('منجز', 'Done')}: ${doneN}${late > 0 && !p.paused ? ` · <span style="color:#b45309">${T('متأخر', 'Behind')} ${late}</span>` : ''}${p.time ? ` · ⏰ ${p.time}` : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button class="btn gold r">📖 ${T('اقرأ', 'Read')}</button><button class="btn d">${isDone ? '↩ ' + T('إلغاء إنجاز اليوم', 'Undo today') : '✅ ' + T('تم ورد اليوم', 'Done today')}</button><button class="btn pz">${p.paused ? '▶ ' + T('استكمال', 'Resume') : '⏸ ' + T('إيقاف', 'Pause')}</button><button class="btn x">🗑</button></div>
      <details style="margin-top:8px"><summary style="color:var(--mut);font-size:13px">${T('الأيام', 'Days')}</summary><div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${Array.from({ length: p.days }, (_, i) => `<button class="btn dd" data-i="${i}" style="padding:4px 8px;font-size:12px;${p.done.includes(i) ? '' : 'background:var(--line);color:var(--ink)'}">${i + 1}</button>`).join('')}</div></details></div>`);
    const save = () => { const L2 = plans(); L2[pi] = p; planSave(L2); ctx.resched && ctx.resched(); };
    const finishCheck = () => { if (p.done.length >= p.days) { const L2 = plans(); const [x] = L2.splice(pi, 1); planSave(L2); const h = khHist(); h.push({ name: x.name, days: x.days, end: dkey() }); LS.set('khHist', h); toast(T('تقبل الله، ختمت القرآن! 🤍', 'Khatma complete, may Allah accept! 🤍')); ctx.resched && ctx.resched(); return true; } return false; };
    e.querySelector('.r').onclick = () => redo('read', { s: po.from[0], a: po.from[1] });
    e.querySelector('.d').onclick = () => { const i = p.done.indexOf(ti); if (i >= 0) p.done.splice(i, 1); else p.done.push(ti); save(); if (!finishCheck()) redo('khatma'); else redo('khatma'); };
    e.querySelector('.pz').onclick = () => { if (p.paused) { p.start = planStart(p); p.paused = 0; delete p.pausedAt; } else { p.paused = 1; p.pausedAt = dkey(); } save(); redo('khatma'); };
    e.querySelector('.x').onclick = () => { if (!confirm(T('تمسح الخطة؟', 'Delete plan?'))) return; const L2 = plans(); L2.splice(pi, 1); planSave(L2); ctx.resched && ctx.resched(); redo('khatma'); };
    e.querySelectorAll('.dd').forEach(b => b.onclick = () => { const i = +b.dataset.i; const j = p.done.indexOf(i); if (j >= 0) p.done.splice(j, 1); else p.done.push(i); save(); finishCheck(); redo('khatma'); });
    box.appendChild(e);
  });
  bindBack(c); root.appendChild(c);
}

// ---------- hifz (memorization + spaced review)
const INTERVALS = [1, 3, 7, 14, 30, 60];
const hf = () => LS.get('hifz', { items: [], plans: [], time: null, reviews: 0, log: {} });
const hfSave = x => LS.set('hifz', x);
async function hifzView(root, en, ctx, redo, T, back, bindBack, input) {
  const { toast } = ctx; const H = hf(); const today = dkey();
  const due = H.items.filter(x => x.next <= today); const totalAy = H.items.reduce((a, x) => a + (x.to - x.from + 1), 0);
  const c = el(`<div class="msgc"><b>🧠 ${T('الحفظ والمراجعة', 'Memorization & review')}</b>
    <div style="display:flex;gap:10px;margin:10px 0;text-align:center"><div style="flex:1;border:1px solid var(--line);border-radius:14px;padding:8px"><b style="font-size:20px">${totalAy}</b><br><span style="font-size:12px;color:var(--mut)">${T('آية محفوظة', 'ayat memorized')}</span></div><div style="flex:1;border:1px solid var(--line);border-radius:14px;padding:8px"><b style="font-size:20px">${due.length}</b><br><span style="font-size:12px;color:var(--mut)">${T('مراجعات مستحقة', 'due reviews')}</span></div><div style="flex:1;border:1px solid var(--line);border-radius:14px;padding:8px"><b style="font-size:20px">${H.reviews}</b><br><span style="font-size:12px;color:var(--mut)">${T('مراجعات تمت', 'reviews done')}</span></div></div>
    <b>🔁 ${T('مراجعة اليوم', 'Review today')}</b><div id="due"></div>
    <b style="display:block;margin-top:14px">🎯 ${T('خطة الحفظ (جلسات يومية)', 'Memorization plan (daily sessions)')}</b><div id="pl"></div>
    <div style="margin-top:8px;border-top:1px solid var(--line);padding-top:10px"><b>＋ ${T('خطة حفظ جديدة', 'New plan')}</b><select id="ps" style="${input};margin:6px 0">${Q.map(s => `<option value="${s[0]}">${s[0]}. ${esc(sname(s[0], en))} (${s[4].length})</option>`).join('')}</select><input id="pn" type="number" inputmode="numeric" min="1" placeholder="${T('عدد الآيات في الجلسة اليومية', 'Ayat per daily session')}" style="${input};margin-bottom:6px"><button class="btn gold" id="pc" style="width:100%">${T('بدء الخطة', 'Start plan')}</button></div>
    <div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px"><b>✍ ${T('سجّل محفوظ سابق', 'Add already memorized')}</b><select id="as" style="${input};margin:6px 0">${Q.map(s => `<option value="${s[0]}">${s[0]}. ${esc(sname(s[0], en))}</option>`).join('')}</select><div style="display:flex;gap:6px"><input id="af" type="number" inputmode="numeric" min="1" placeholder="${T('من آية', 'From')}" style="${input}"><input id="at" type="number" inputmode="numeric" min="1" placeholder="${T('إلى آية', 'To')}" style="${input}"></div><button class="btn" id="ac" style="width:100%;margin-top:6px">${T('إضافة', 'Add')}</button></div>
    <details style="margin-top:12px"><summary><b>📚 ${T('المحفوظات', 'Memorized')} (${H.items.length})</b></summary><div id="all"></div></details>
    <label style="display:flex;justify-content:space-between;align-items:center;margin-top:12px"><span>${T('تذكير يومي بالمراجعة', 'Daily review reminder')}</span><input type="time" id="ht" value="${H.time || ''}" style="padding:6px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></label>
    <p style="color:var(--mut);font-size:12px">${T('المراجعة المتباعدة: بعد 1، 3، 7، 14، 30، 60 يوم. لو صعبة بترجع خطوة.', 'Spaced review after 1, 3, 7, 14, 30, 60 days. "Hard" moves it back a step.')}</p>${back()}</div>`);
  const save = () => { hfSave(H); ctx.resched && ctx.resched(); };
  const dueBox = c.querySelector('#due'); if (!due.length) dueBox.appendChild(el(`<p style="color:var(--mut)">${T('مفيش مراجعات مستحقة النهارده 👌', 'Nothing due today 👌')}</p>`));
  due.forEach(x => { const r = el(`<div style="border:1px solid var(--line);border-radius:14px;padding:10px;margin:8px 0"><div style="cursor:pointer" class="go"><b>${esc(sname(x.s, en))}</b> ${x.from}-${x.to} <span style="color:var(--mut);font-size:12px">(${T('مرحلة', 'stage')} ${x.stage + 1}/${INTERVALS.length})</span></div><div style="display:flex;gap:6px;margin-top:6px"><button class="btn gold g" style="flex:1">${T('✔ راجعتها كويس', 'Good')}</button><button class="btn h" style="flex:1">${T('✖ محتاجة مراجعة', 'Hard')}</button></div></div>`); r.querySelector('.go').onclick = () => redo('read', { s: x.s, a: x.from });
    const rate = good => { x.stage = good ? Math.min(INTERVALS.length - 1, x.stage + 1) : Math.max(0, x.stage - 1); x.next = addDays(today, good ? INTERVALS[x.stage] : 1); H.reviews++; (H.log[today] = (H.log[today] || 0) + 1); save(); redo('hifz'); };
    r.querySelector('.g').onclick = () => rate(true); r.querySelector('.h').onclick = () => rate(false); dueBox.appendChild(r); });
  const pl = c.querySelector('#pl'); if (!H.plans.length) pl.appendChild(el(`<p style="color:var(--mut)">${T('مفيش خطة حفظ', 'No plan yet')}</p>`));
  H.plans.forEach((p, i) => { const n = Q[p.s - 1][4].length; const from = p.ptr, to = Math.min(n, p.ptr + p.per - 1); const fin = p.ptr > n;
    const r = el(`<div style="border:1px solid var(--line);border-radius:14px;padding:10px;margin:8px 0"><b>${esc(sname(p.s, en))}</b> · ${Math.min(100, Math.round((p.ptr - 1) / n * 100))}%<div style="margin:6px 0;font-size:14px">${fin ? '🎉 ' + T('خلصت السورة', 'Surah complete') : `${T('جلسة اليوم', 'Session')}: ${T('الآيات', 'ayat')} ${from}-${to}`}</div><div style="display:flex;gap:6px;flex-wrap:wrap">${fin ? '' : `<button class="btn gold rd">📖 ${T('اقرأ', 'Read')}</button><button class="btn ok">✅ ${T('حفظتها', 'Memorized')}</button>`}<button class="btn rm">🗑</button></div></div>`);
    r.querySelector('.rd')?.addEventListener('click', () => redo('read', { s: p.s, a: from }));
    r.querySelector('.ok')?.addEventListener('click', () => { H.items.push({ s: p.s, from, to, stage: 0, next: addDays(today, 1), added: today }); p.ptr = to + 1; save(); toast(T('ما شاء الله، اتسجلت وهتتراجع بكرة', 'Saved, review tomorrow')); redo('hifz'); });
    r.querySelector('.rm').onclick = () => { if (!confirm(T('تمسح الخطة؟', 'Delete plan?'))) return; H.plans.splice(i, 1); save(); redo('hifz'); }; pl.appendChild(r); });
  c.querySelector('#pc').onclick = () => { const s = +c.querySelector('#ps').value, per = parseInt(c.querySelector('#pn').value, 10); if (!(per >= 1)) return toast(T('اكتب عدد الآيات', 'Enter ayat count')); if (H.plans.some(p => p.s === s && p.ptr <= Q[s - 1][4].length)) return toast(T('فيه خطة لنفس السورة', 'Plan exists')); H.plans.push({ s, per, ptr: 1 }); save(); redo('hifz'); };
  c.querySelector('#ac').onclick = () => { const s = +c.querySelector('#as').value, f = parseInt(c.querySelector('#af').value, 10), t = parseInt(c.querySelector('#at').value, 10), n = Q[s - 1][4].length; if (!(f >= 1 && t >= f && t <= n)) return toast(T(`الآيات لازم من 1 إلى ${n}`, `Ayat must be within 1-${n}`)); H.items.push({ s, from: f, to: t, stage: 0, next: addDays(today, 1), added: today }); save(); toast(T('اتضافت', 'Added')); redo('hifz'); };
  const all = c.querySelector('#all'); H.items.forEach((x, i) => { const r = el(`<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 2px;border-top:1px solid var(--line)"><span>${esc(sname(x.s, en))} ${x.from}-${x.to} <span style="color:var(--mut);font-size:12px">· ${T('التالية', 'next')} ${x.next}</span></span><button class="icon-btn small">🗑</button></div>`); r.querySelector('button').onclick = () => { if (!confirm(T('تمسحها؟', 'Remove?'))) return; H.items.splice(i, 1); save(); redo('hifz'); }; all.appendChild(r); });
  c.querySelector('#ht').onchange = e => { H.time = e.target.value || null; save(); toast(T('اتحفظ', 'Saved')); };
  bindBack(c); root.appendChild(c);
}

// reminders for local notifications (next 8 days)
export const SAL = [
  { ar: 'اللهم صلِّ وسلِّم وبارك على نبينا محمد', en: 'O Allah, send peace and blessings upon our Prophet Muhammad', src: 'صيغة الصلاة على النبي ﷺ' },
  { ar: 'صلى الله عليه وسلم', en: 'Peace and blessings be upon him', src: 'صيغة الصلاة على النبي ﷺ' },
  { ar: 'قال رسول الله ﷺ: «مَنْ صَلَّى عَلَيَّ صَلاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا»', en: 'The Messenger of Allah ﷺ said: "Whoever sends one blessing upon me, Allah sends ten upon him."', src: 'رواه مسلم (408)' },
  { v: [33, 56], src: 'سورة الأحزاب: 56' }
];
export const salCfg = () => { try { return { on: 0, every: 60, from: '08:00', to: '22:00', vars: [0, 1, 2, 3], app: 0, ...JSON.parse(localStorage.getItem('z_sal') || '{}') }; } catch { return { on: 0, every: 60, from: '08:00', to: '22:00', vars: [0, 1, 2, 3], app: 0 }; } };
const salText = (v, en) => { if (v.v) { try { return `﴿${ayahText(v.v[0], v.v[1])}﴾ [${sname(v.v[0], en)}: ${v.v[1]}]`; } catch { return en ? 'Send blessings upon the Prophet ﷺ' : 'صلِّ على النبي ﷺ'; } } return en ? v.en : v.ar; };
export function salawatNotifs(en) {
  const c = salCfg(); const out = []; if (!c.on || !c.vars.length) return out; const now = Date.now(); const [fh, fm] = c.from.split(':').map(Number), [th, tm] = c.to.split(':').map(Number); const f = fh * 60 + fm, t = th * 60 + tm; let n = 0;
  for (let d = 0; d < 3; d++) { const day = new Date(); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() + d); for (let m = f; m <= (t < f ? 1439 : t); m += c.every) { const at = day.getTime() + m * 60000; if (at <= now + 5000) continue; const v = SAL[c.vars[n++ % c.vars.length]]; const body = v.v ? (en ? 'Send blessings upon the Prophet ﷺ (Al-Ahzab 33:56)' : 'إنّ الله وملائكته يصلون على النبي (الأحزاب: 56)') : salText(v, en); out.push({ at, title: en ? '🤍 Send blessings upon the Prophet ﷺ' : '🤍 صلِّ على النبي ﷺ', body, go: 'qr:sal' }); } }
  return out.slice(0, 120);
}
export function salawatTick(toast, en) { const c = salCfg(); if (!c.on || !c.app) return; const now = new Date(); const mins = now.getHours() * 60 + now.getMinutes(); const [fh, fm] = c.from.split(':').map(Number), [th, tm] = c.to.split(':').map(Number); const f = fh * 60 + fm, t = th * 60 + tm; if (t >= f ? (mins < f || mins > t) : (mins < f && mins > t)) return; const last = +localStorage.getItem('z_salLast') || 0; if (Date.now() - last < c.every * 60000) return; localStorage.setItem('z_salLast', String(Date.now())); const v = SAL[c.vars[Math.floor(Math.random() * c.vars.length)] ?? 0]; toast('🤍 ' + salText(v, en)); }
export function extraNotifs(en) {
  const out = []; const now = Date.now(); const base = dkey();
  const at = (k, hm) => { const [y, m, d] = k.split('-').map(Number); const [h, mi] = hm.split(':').map(Number); return new Date(y, m - 1, d, h, mi).getTime(); };
  try {
    if (Q) {} // data not needed here
    for (const p of plans()) { if (!p.time || p.paused) continue; for (let i = 0; i < 8; i++) { const k = addDays(base, i); const di = diffDays(k, planStart(p)); if (di < 0 || di >= p.days || p.done.includes(di)) continue; const t = at(k, p.time); if (t > now + 5000) out.push({ at: t, title: en ? '📖 Your daily wird' : '📖 وردك اليومي', body: p.name, go: 'qr:khatma' }); } }
    const H = hf(); if (H.time) for (let i = 0; i < 8; i++) { const k = addDays(base, i); if (!H.items.some(x => x.next <= k)) continue; const t = at(k, H.time); if (t > now + 5000) out.push({ at: t, title: en ? '🧠 Review time' : '🧠 وقت المراجعة', body: en ? 'You have Quran review due' : 'عندك مراجعة حفظ مستحقة', go: 'qr:hifz' }); }
  } catch {}
  try { out.push(...salawatNotifs(en)); } catch {}
  return out;
}
