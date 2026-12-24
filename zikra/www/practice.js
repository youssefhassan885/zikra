// Worship tracker, good deeds, personal duas, Ramadan, cards editor, backup. All local, private.
const cap = window.Capacitor, P = (cap && cap.Plugins) || {};
const LS = { get: (k, d) => { try { const v = localStorage.getItem('z_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => localStorage.setItem('z_' + k, JSON.stringify(v)) };
const dc = {}; const loadD = async f => dc[f] || (dc[f] = await (await fetch('data/' + f)).json());
const pad = n => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const shift = (k, n) => { const [y, m, d] = k.split('-').map(Number); return dkey(new Date(y, m - 1, d + n)); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const el = h => { const d = document.createElement('div'); d.innerHTML = h.trim(); const r = d.firstElementChild; if (r.classList.contains('msgc')) r.style.whiteSpace = 'normal'; return r; };
const IN = 'padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit;width:100%;box-sizing:border-box';

async function shareText(text, toast, en) {
  try { if (P.Share) { await P.Share.share({ text }); return; } if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && /cancel|abort/i.test(e.name + e.message)) return; }
  try { await navigator.clipboard.writeText(text); toast(en ? 'Copied' : 'اتنسخ'); } catch { toast(en ? 'Failed' : 'فشل'); }
}
export const shareTxt = shareText;

export async function practiceView(root, en, ctx, view, arg) {
  const { toast, S } = ctx; const T = (a, e) => en ? e : a; const redo = (v, a) => practiceView(root, en, ctx, v, a);
  const back = (v = 'hub') => `<button class="btn" data-back="${v}" style="margin-top:10px">${T('رجوع', 'Back')}</button>`;
  const bb = c => c.querySelectorAll('[data-back]').forEach(b => b.onclick = () => redo(b.dataset.back));
  root.innerHTML = '';
  if (view === 'hub') {
    const c = el(`<div class="msgc"><b>🕋 ${T('عبادتي', 'My worship')}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><button class="btn gold" data-v="wk">✅ ${T('متابعة العبادات', 'Daily tracker')}</button><button class="btn gold" data-v="dd">🌱 ${T('رفيق الخير', 'Good deeds')}</button><button class="btn gold" data-v="du">🤲 ${T('أدعيتي', 'My duas')}</button><button class="btn gold" data-v="rm">🌙 ${T('وضع رمضان', 'Ramadan')}</button><button class="btn gold" data-v="cd">🖼 ${T('بطاقات', 'Cards')}</button><button class="btn gold" data-v="bk">💾 ${T('نسخ احتياطي', 'Backup')}</button><button class="btn gold" data-v="mq">🕌 ${T('مساجد قريبة', 'Nearby mosques')}</button><button class="btn gold" data-v="ab">ℹ ${T('حول التطبيق والمصادر', 'About & credits')}</button><button class="btn gold" data-v="ac">👤 ${T('حسابي والمزامنة', 'Account & sync')}</button></div><p style="color:var(--mut);font-size:12px">${T('كل البيانات محفوظة على جهازك فقط وخاصة بيك. مفيش مقارنة ولا مشاركة للإنجازات.', 'All data stays on your device. No comparison or sharing of achievements.')}</p></div>`);
    c.querySelectorAll('[data-v]').forEach(b => b.onclick = () => redo(b.dataset.v)); root.appendChild(c); return;
  }
  if (view === 'wk') return wk(root, en, ctx, redo, T, back, bb, arg);
  if (view === 'dd') return dd(root, en, ctx, redo, T, back, bb);
  if (view === 'du') return du(root, en, ctx, redo, T, back, bb, arg);
  if (view === 'rm') return rm(root, en, ctx, redo, T, back, bb);
  if (view === 'cd') return cd(root, en, ctx, redo, T, back, bb);
  if (view === 'ab') return ab(root, en, T, back, bb);
  if (view === 'mq') return mq(root, en, ctx, T, back, bb);
  if (view === 'ac') return ac(root, en, ctx, redo, T, back, bb);
  if (view === 'bk') return bk(root, en, ctx, redo, T, back, bb);
}

// ---- worship tracker
const ITEMS = [['fajr', 'صلاة الفجر', 'Fajr prayer'], ['dhuhr', 'صلاة الظهر', 'Dhuhr prayer'], ['asr', 'صلاة العصر', 'Asr prayer'], ['maghrib', 'صلاة المغرب', 'Maghrib prayer'], ['isha', 'صلاة العشاء', 'Isha prayer'], ['am', 'أذكار الصباح', 'Morning adhkar'], ['pm', 'أذكار المساء', 'Evening adhkar'], ['wird', 'الورد القرآني', 'Quran wird'], ['istig', 'الاستغفار', 'Istighfar'], ['tasbih', 'التسبيح', 'Tasbih'], ['sunnah', 'السنن والنوافل', 'Sunnah & nafl'], ['fast', 'صيام تطوع', 'Voluntary fast'], ['sadaqa', 'صدقة', 'Charity'], ['birr', 'بر الوالدين', 'Kindness to parents'], ['rahm', 'صلة الرحم', 'Family ties']];
const wkData = () => LS.get('wk', {}); const wkCfg = () => LS.get('wkCfg', { off: [] });
function wk(root, en, ctx, redo, T, back, bb, day) {
  day = day || dkey(); const D = wkData(); const cfg = wkCfg(); const items = ITEMS.filter(i => !cfg.off.includes(i[0]));
  const auto = {}; const ad = LS.get('adDone', {})[day] || []; if (ad.includes('m')) auto.am = 1; if (ad.includes('e')) auto.pm = 1;
  const rec = D[day] || {}; const done = k => rec[k] || auto[k];
  const cnt = items.filter(i => done(i[0])).length;
  // 14-day overview
  const days = []; for (let i = 13; i >= 0; i--) { const k = shift(dkey(), -i); const r = D[k] || {}; days.push([k, items.filter(x => r[x[0]]).length]); }
  const mx = Math.max(1, items.length);
  const c = el(`<div class="msgc"><div style="display:flex;justify-content:space-between;align-items:center"><button class="icon-btn small" id="pd">‹</button><b>${day === dkey() ? T('النهارده', 'Today') : day}</b><button class="icon-btn small" id="nd">›</button></div><p style="text-align:center;color:var(--mut);margin:4px 0">${cnt}/${items.length}</p><div style="height:7px;border-radius:5px;background:var(--line);overflow:hidden;margin-bottom:8px"><div style="width:${Math.round(cnt / mx * 100)}%;height:100%;background:linear-gradient(90deg,#d4af37,#0f6b4b)"></div></div><div id="L"></div>
  <div style="margin-top:12px"><b style="font-size:13.5px">${T('آخر 14 يوم', 'Last 14 days')}</b><div style="display:flex;align-items:flex-end;gap:3px;height:70px;margin-top:6px">${days.map(([k, v]) => `<div title="${k}" style="flex:1;height:${Math.max(3, Math.round(v / mx * 60))}px;background:linear-gradient(#d4af37,#0f6b4b);border-radius:3px"></div>`).join('')}</div></div>
  <details style="margin-top:10px"><summary style="color:var(--mut)">⚙ ${T('تعديل الأهداف (اختر ما تتابعه)', 'Edit goals (choose what to track)')}</summary><div id="G"></div></details>${back()}</div>`);
  const L = c.querySelector('#L');
  items.forEach(([k, ar, e]) => { const on = done(k); const r = el(`<label style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px;border-top:1px solid var(--line)"><span>${T(ar, e)}${auto[k] && !rec[k] ? ` <small style="color:var(--mut)">(${T('تلقائي', 'auto')})</small>` : ''}</span><input type="checkbox" ${on ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0f6b4b"></label>`); r.querySelector('input').onchange = ev => { const D2 = wkData(); (D2[day] ||= {})[k] = ev.target.checked ? 1 : 0; LS.set('wk', D2); redo('wk', day); }; L.appendChild(r); });
  const G = c.querySelector('#G'); ITEMS.forEach(([k, ar, e]) => { const r = el(`<label style="display:flex;justify-content:space-between;padding:7px 2px"><span>${T(ar, e)}</span><input type="checkbox" ${cfg.off.includes(k) ? '' : 'checked'} style="width:20px;height:20px;accent-color:#0f6b4b"></label>`); r.querySelector('input').onchange = ev => { const c2 = wkCfg(); c2.off = c2.off.filter(x => x !== k); if (!ev.target.checked) c2.off.push(k); LS.set('wkCfg', c2); redo('wk', day); }; G.appendChild(r); });
  c.querySelector('#pd').onclick = () => redo('wk', shift(day, -1)); c.querySelector('#nd').onclick = () => { if (day < dkey()) redo('wk', shift(day, 1)); };
  bb(c); root.appendChild(c);
}

// ---- good deeds
const DEEDS = [['بر الوالدين', 'Kindness to parents'], ['مساعدة الآخرين', 'Helping others'], ['الصدقة', 'Charity'], ['صلة الرحم', 'Family ties'], ['زيارة المريض', 'Visiting the sick'], ['إفشاء السلام', 'Greeting with salaam'], ['إطعام الطعام', 'Feeding others'], ['الكلمة الطيبة', 'A kind word']];
function dd(root, en, ctx, redo, T, back, bb) {
  const log = LS.get('deeds', []); const custom = LS.get('deedsCustom', []); const all = [...DEEDS.map(x => en ? x[1] : x[0]), ...custom]; const today = dkey(); const n = log.filter(x => x.d === today).length;
  const c = el(`<div class="msgc"><b>🌱 ${T('رفيق الخير', 'Good deeds companion')}</b><p style="color:var(--mut);font-size:13px">${T('اضغط على العمل لتسجيله النهارده. السجل خاص بيك فقط.', 'Tap a deed to log it today. The log is private.')} (${T('النهارده', 'today')}: ${n})</p><div id="L" style="display:flex;flex-wrap:wrap;gap:6px"></div>
  <div style="display:flex;gap:6px;margin-top:10px"><input id="nw" placeholder="${T('عمل خير جديد', 'New deed')}" style="${IN}"><button class="btn gold" id="ad">＋</button></div>
  <details style="margin-top:12px"><summary><b>${T('سجلي', 'My log')}</b> (${log.length})</summary><div id="H"></div></details>${back()}</div>`);
  const L = c.querySelector('#L'); all.forEach(name => { const b = el(`<button class="btn" style="padding:8px 14px">${esc(name)}</button>`); b.onclick = () => { const l = LS.get('deeds', []); l.push({ d: today, n: name }); LS.set('deeds', l.slice(-1000)); ctx.toast(T('تقبل الله', 'May Allah accept')); redo('dd'); }; L.appendChild(b); });
  c.querySelector('#ad').onclick = () => { const v = c.querySelector('#nw').value.trim(); if (!v) return; const cu = LS.get('deedsCustom', []); if (!cu.includes(v)) cu.push(v); LS.set('deedsCustom', cu); redo('dd'); };
  const H = c.querySelector('#H'); [...log].reverse().slice(0, 60).forEach((x, i) => { const idx = log.length - 1 - i; const r = el(`<div style="display:flex;justify-content:space-between;padding:6px 2px;border-top:1px solid var(--line)"><span>${esc(x.n)} <small style="color:var(--mut)">${x.d}</small></span><button class="icon-btn small">🗑</button></div>`); r.querySelector('button').onclick = () => { const l = LS.get('deeds', []); l.splice(idx, 1); LS.set('deeds', l); redo('dd'); }; H.appendChild(r); });
  bb(c); root.appendChild(c);
}

// ---- personal duas
function du(root, en, ctx, redo, T, back, bb, arg) {
  arg = arg || {}; const L = LS.get('duas', []); const cats = [...new Set(L.map(x => x.cat).filter(Boolean))]; const q = (arg.q || '').trim(); const cat = arg.cat || '';
  if (arg.edit !== undefined) {
    const x = arg.edit >= 0 ? L[arg.edit] : { title: '', text: '', cat: '', note: '' };
    const c = el(`<div class="msgc"><b>${arg.edit >= 0 ? T('تعديل دعاء', 'Edit dua') : T('دعاء جديد', 'New dua')}</b><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px"><input id="t" placeholder="${T('العنوان', 'Title')}" value="${esc(x.title)}" style="${IN}"><textarea id="x" rows="5" placeholder="${T('نص الدعاء', 'Dua text')}" style="${IN}">${esc(x.text)}</textarea><input id="c" placeholder="${T('التصنيف (مثلًا: رزق، شفاء)', 'Category')}" value="${esc(x.cat || '')}" style="${IN}"><textarea id="n" rows="2" placeholder="${T('ملاحظة خاصة', 'Private note')}" style="${IN}">${esc(x.note || '')}</textarea><button class="btn gold" id="s">${T('حفظ', 'Save')}</button></div>${back('du')}</div>`);
    c.querySelector('#s').onclick = () => { const text = c.querySelector('#x').value.trim(); if (!text) return ctx.toast(T('اكتب نص الدعاء', 'Enter text')); const o = { id: x.id || Date.now(), title: c.querySelector('#t').value.trim() || text.slice(0, 24), text, cat: c.querySelector('#c').value.trim(), note: c.querySelector('#n').value.trim(), fav: x.fav || 0 }; if (arg.edit >= 0) L[arg.edit] = o; else L.push(o); LS.set('duas', L); redo('du'); };
    bb(c); root.appendChild(c); return;
  }
  const c = el(`<div class="msgc"><b>🤲 ${T('أدعيتي', 'My duas')}</b> <small style="color:var(--mut)">${T('خاصة ومحفوظة على جهازك', 'private, on this device')}</small><div style="display:flex;gap:6px;margin:10px 0"><input id="q" placeholder="${T('بحث', 'Search')}" value="${esc(q)}" style="${IN}"><button class="btn gold" id="nw">＋</button></div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px"><button class="btn ${!cat ? 'gold' : ''}" data-c="" style="padding:5px 12px">${T('الكل', 'All')}</button><button class="btn ${cat === '★' ? 'gold' : ''}" data-c="★" style="padding:5px 12px">⭐</button>${cats.map(k => `<button class="btn ${cat === k ? 'gold' : ''}" data-c="${esc(k)}" style="padding:5px 12px">${esc(k)}</button>`).join('')}</div><div id="L"></div>${back()}</div>`);
  c.querySelector('#nw').onclick = () => redo('du', { edit: -1 }); c.querySelector('#q').addEventListener('keydown', e => { if (e.key === 'Enter') redo('du', { q: e.target.value, cat }); });
  c.querySelectorAll('[data-c]').forEach(b => b.onclick = () => redo('du', { q, cat: b.dataset.c }));
  const box = c.querySelector('#L'); let shown = 0;
  L.forEach((x, i) => { if (cat === '★' ? !x.fav : (cat && x.cat !== cat)) return; if (q && !(x.title + x.text + (x.note || '')).includes(q)) return; shown++;
    const r = el(`<div style="border-top:1px solid var(--line);padding:10px 2px"><b>${esc(x.title)}</b> ${x.cat ? `<small style="color:var(--mut)">· ${esc(x.cat)}</small>` : ''}<div style="white-space:pre-wrap;margin:6px 0;line-height:1.9">${esc(x.text)}</div>${x.note ? `<div style="color:var(--mut);font-size:12.5px">📝 ${esc(x.note)}</div>` : ''}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button class="icon-btn small f">${x.fav ? '⭐' : '☆'}</button><button class="icon-btn small cp">📋</button><button class="icon-btn small sh">📤</button><button class="icon-btn small ed">✏️</button><button class="icon-btn small dl">🗑</button></div></div>`);
    r.querySelector('.f').onclick = () => { L[i].fav = L[i].fav ? 0 : 1; LS.set('duas', L); redo('du', { q, cat }); };
    r.querySelector('.cp').onclick = async () => { try { await navigator.clipboard.writeText(x.text); ctx.toast(T('اتنسخ', 'Copied')); } catch { ctx.toast(T('فشل', 'Failed')); } };
    r.querySelector('.sh').onclick = () => shareText(x.text + '\n\n— ذكرى', ctx.toast, en);
    r.querySelector('.ed').onclick = () => redo('du', { edit: i }); r.querySelector('.dl').onclick = () => { if (!confirm(T('تمسح الدعاء؟', 'Delete?'))) return; L.splice(i, 1); LS.set('duas', L); redo('du', { q, cat }); }; box.appendChild(r); });
  if (!shown) box.appendChild(el(`<p style="color:var(--mut)">${L.length ? T('مفيش نتائج', 'No results') : T('لسه مفيش أدعية. اضغط ＋ لإضافة أول دعاء.', 'No duas yet. Tap ＋ to add one.')}</p>`));
  bb(c); root.appendChild(c);
}

// ---- Ramadan
const hij = d => { const p = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d); const g = k => +p.find(x => x.type === k).value; return { d: g('day'), m: g('month'), y: g('year') }; };
function rm(root, en, ctx, redo, T, back, bb) {
  const now = new Date(); const h = hij(now); const R = LS.get('ram', {}); const S = ctx.S; const todayD = (S.days || []).find(x => x.day === dkey()); const fmt = ms => new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-EG', { timeZone: S.user && S.user.tz || undefined, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(ms));
  let body = '';
  if (h.m === 9) {
    const yk = 'y' + h.y; const Y = R[yk] || { fast: {}, tar: {}, itik: {}, last: {}, note: {} }; const save = () => { R[yk] = Y; LS.set('ram', R); };
    const fd = Object.keys(Y.fast).filter(k => Y.fast[k]).length;
    const chk = (grp, d) => `<button class="btn ck" data-g="${grp}" data-d="${d}" style="padding:5px 9px;font-size:12px;${Y[grp][d] ? '' : 'background:var(--line);color:var(--ink)'}">${d}</button>`;
    body = `<p>${T('اليوم', 'Day')} <b>${h.d}</b> ${T('من رمضان', 'of Ramadan')} ${h.y}</p>${todayD ? `<p>🌅 ${T('السحور (الفجر)', 'Suhoor ends (Fajr)')}: <b>${fmt(todayD.t.fajr)}</b> · 🌇 ${T('الإفطار (المغرب)', 'Iftar (Maghrib)')}: <b>${fmt(todayD.t.maghrib)}</b></p>` : `<p style="color:var(--mut)">${T('حدد موقعك من المواقيت عشان تظهر مواعيد السحور والإفطار', 'Set your location in Times to see suhoor/iftar')}</p>`}
    <b>${T('الصيام', 'Fasting')} (${fd})</b><div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px">${Array.from({ length: 30 }, (_, i) => chk('fast', i + 1)).join('')}</div>
    <b>${T('التراويح', 'Taraweeh')}</b><div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px">${Array.from({ length: 30 }, (_, i) => chk('tar', i + 1)).join('')}</div>
    <b>${T('العشر الأواخر (الليالي الوترية 21، 23، 25، 27، 29)', 'Last ten nights (odd: 21,23,25,27,29)')}</b><div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px">${Array.from({ length: 10 }, (_, i) => chk('last', i + 21)).join('')}</div>
    <b>${T('الاعتكاف', 'I\'tikaf')}</b><div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 10px">${Array.from({ length: 10 }, (_, i) => chk('itik', i + 21)).join('')}</div>
    <b>${T('سجلي الرمضاني (اليوم)', 'Ramadan journal (today)')}</b><textarea id="jn" rows="3" style="${IN};margin-top:6px">${esc(Y.note[h.d] || '')}</textarea><button class="btn gold" id="js" style="margin-top:6px">${T('حفظ', 'Save')}</button>`;
    setTimeout(() => { root.querySelectorAll('.ck').forEach(b => b.onclick = () => { Y[b.dataset.g][b.dataset.d] = Y[b.dataset.g][b.dataset.d] ? 0 : 1; save(); redo('rm'); }); const js = root.querySelector('#js'); if (js) js.onclick = () => { Y.note[h.d] = root.querySelector('#jn').value; save(); ctx.toast(T('اتحفظ', 'Saved')); }; }, 0);
  } else {
    let n = 0; const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let found = null;
    for (let i = 0; i < 420; i++) { const d = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i); const x = hij(d); if (x.m === 9 && x.d === 1) { found = i; break; } }
    body = found != null ? `<div style="text-align:center;margin:12px 0"><div style="font-size:48px;font-weight:800;color:#0f6b4b">${found}</div><div>${T('يوم على رمضان', 'days until Ramadan')}</div></div><p style="color:var(--mut);font-size:12.5px">${T('الحساب بالتقويم الهجري (أم القرى) وممكن يختلف يوم عن إعلان دار الإفتاء حسب رؤية الهلال.', 'Based on the Umm al-Qura calendar; the actual start may differ by a day depending on moon sighting.')}</p>` : '';
    body += `<p>${T('يتفعّل التتبع (صيام، تراويح، العشر الأواخر، اعتكاف، سجل) أول يوم في رمضان. تقدر تبدأ خطة ختم من خطط الختم.', 'Tracking (fasting, taraweeh, last ten, i\'tikaf, journal) activates on the first day of Ramadan. Start a khatma plan from Khatma plans.')}</p><button class="btn gold" id="kh">📆 ${T('خطط الختم', 'Khatma plans')}</button>`;
    setTimeout(() => { const b = root.querySelector('#kh'); if (b) b.onclick = () => ctx.go('qr:khatma'); }, 0);
  }
  const c = el(`<div class="msgc"><b>🌙 ${T('وضع رمضان', 'Ramadan')}</b>${body}${back()}</div>`); bb(c); root.appendChild(c);
}

// ---- cards editor (canvas)
const THEMES = [['زمرد', 'Emerald', '#0f6b4b', '#0b4f3a', '#f0d27a'], ['ليلي', 'Night', '#17223b', '#0b1020', '#f0d27a'], ['عاجي', 'Ivory', '#fbf7ec', '#efe6cc', '#0b4f3a'], ['ذهبي', 'Gold', '#d4af37', '#a8841f', '#0b2a20']];
async function cd(root, en, ctx, redo, T, back, bb) {
  const Q = await loadD('quran.json'); const st = LS.get('cardSt', { th: 0, font: 'Amiri', sz: 64, color: '', kind: 'ayah', s: 112, a: 1, text: '' });
  const c = el(`<div class="msgc"><b>🖼 ${T('بطاقات إسلامية', 'Islamic cards')}</b><canvas id="cv" width="1080" height="1080" style="width:100%;border-radius:16px;margin:10px 0;border:1px solid var(--line)"></canvas>
  <div style="display:flex;flex-direction:column;gap:8px"><select id="kd" style="${IN}"><option value="ayah">${T('آية من القرآن (نص موثق)', 'Quran ayah (verified text)')}</option><option value="dhikr">${T('ذكر من حصن المسلم', 'Dhikr (Hisn al-Muslim)')}</option><option value="free">${T('نص حر (تهنئة / تذكير / دعاء)', 'Free text (greeting / reminder / dua)')}</option></select>
  <div id="src"></div><div style="display:flex;gap:6px;flex-wrap:wrap" id="th"></div>
  <div style="display:flex;gap:6px"><select id="fn" style="${IN}"><option value="Amiri">Amiri</option><option value="Cairo">Cairo</option></select><input id="cl" type="color" value="${st.color || '#ffffff'}" style="width:60px;height:42px;border:0;background:none"><label style="display:flex;align-items:center;gap:4px;white-space:nowrap">${T('الحجم', 'Size')}<input id="sz" type="range" min="36" max="96" value="${st.sz}"></label></div>
  <div style="display:flex;gap:8px"><button class="btn gold" id="sh" style="flex:1">📤 ${T('مشاركة / حفظ', 'Share / Save')}</button></div></div>${back()}</div>`);
  const cv = c.querySelector('#cv'), g = cv.getContext('2d'); const sv = () => LS.set('cardSt', st);
  const kd = c.querySelector('#kd'); kd.value = st.kind; c.querySelector('#fn').value = st.font;
  const thBox = c.querySelector('#th'); THEMES.forEach((t, i) => { const b = el(`<button class="btn" style="padding:6px 12px;background:linear-gradient(135deg,${t[2]},${t[3]});color:${t[4]}">${T(t[0], t[1])}</button>`); b.onclick = () => { st.th = i; st.color = ''; c.querySelector('#cl').value = t[4]; sv(); draw(); }; thBox.appendChild(b); });
  const src = c.querySelector('#src'); let dh = null; const D = await loadD('adhkar.json'); const dlist = D['27'].items.filter(x => x.ar.length < 260).map(x => x.ar.replace(/\(\(|\)\)/g, '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim());
  function srcUI() { src.innerHTML = '';
    if (st.kind === 'ayah') { const s = el(`<div style="display:flex;gap:6px"><select id="ss" style="${IN}">${Q.map(x => `<option value="${x[0]}">${x[0]}. ${esc(en ? x[2] : x[1].replace(/^سُورَةُ\s*/, ''))}</option>`).join('')}</select><input id="sa" type="number" min="1" value="${st.a}" style="${IN};width:90px"></div>`); s.querySelector('#ss').value = st.s; const up = () => { st.s = +s.querySelector('#ss').value; st.a = Math.max(1, Math.min(Q[st.s - 1][4].length, +s.querySelector('#sa').value || 1)); sv(); draw(); }; s.querySelector('#ss').onchange = up; s.querySelector('#sa').onchange = up; src.appendChild(s); }
    else if (st.kind === 'dhikr') { const s = el(`<select style="${IN}">${dlist.map((x, i) => `<option value="${i}">${esc(x.slice(0, 60))}</option>`).join('')}</select>`); s.value = st.di || 0; s.onchange = () => { st.di = +s.value; sv(); draw(); }; src.appendChild(s); }
    else { const s = el(`<textarea rows="3" placeholder="${T('اكتب النص هنا', 'Type text')}" style="${IN}">${esc(st.text)}</textarea>`); s.oninput = () => { st.text = s.value; sv(); draw(); }; src.appendChild(s); } }
  function wrap(text, maxW) { const words = text.split(' '); const lines = []; let line = ''; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; } if (line) lines.push(line); return lines; }
  async function draw() { const th = THEMES[st.th]; await document.fonts.load(`40px ${st.font}`).catch(() => {}); const gr = g.createLinearGradient(0, 0, 1080, 1080); gr.addColorStop(0, th[2]); gr.addColorStop(1, th[3]); g.fillStyle = gr; g.fillRect(0, 0, 1080, 1080);
    g.strokeStyle = th[4]; g.globalAlpha = .6; g.lineWidth = 4; g.strokeRect(36, 36, 1008, 1008); g.globalAlpha = .3; g.strokeRect(52, 52, 976, 976); g.globalAlpha = 1;
    let text = '', cap = ''; if (st.kind === 'ayah') { const t = Q[st.s - 1][4][st.a - 1].replace(/^\uFEFF/, ''); text = '﴿' + (st.a === 1 && st.s !== 1 && st.s !== 9 ? t.split(' ').slice(4).join(' ') : t) + '﴾'; cap = `${Q[st.s - 1][1].replace(/^سُورَةُ\s*/, 'سورة ')} : ${st.a}`; } else if (st.kind === 'dhikr') { text = dlist[st.di || 0] || ''; cap = 'حصن المسلم'; } else text = st.text || '...';
    const col = c.querySelector('#cl').value; g.fillStyle = col; g.textAlign = 'center'; g.direction = 'rtl'; let sz = +c.querySelector('#sz').value; let lines;
    for (; sz >= 28; sz -= 4) { g.font = `${sz}px ${c.querySelector('#fn').value}`; lines = wrap(text, 860); if (lines.length * sz * 1.9 <= 700) break; }
    const lh = sz * 1.9; let y = 540 - (lines.length - 1) * lh / 2; lines.forEach(l => { g.fillText(l, 540, y); y += lh; });
    g.font = `34px Cairo`; g.fillStyle = th[4]; if (cap) g.fillText(cap, 540, 940); g.font = `bold 38px Amiri`; g.globalAlpha = .9; g.fillText('ذكرى | ZEKRY', 540, 1000); g.globalAlpha = 1; }
  kd.onchange = () => { st.kind = kd.value; sv(); srcUI(); draw(); }; c.querySelector('#fn').onchange = e => { st.font = e.target.value; sv(); draw(); }; c.querySelector('#cl').oninput = e => { st.color = e.target.value; draw(); }; c.querySelector('#sz').oninput = e => { st.sz = +e.target.value; sv(); draw(); };
  c.querySelector('#sh').onclick = async () => { await draw(); const b64 = cv.toDataURL('image/png').split(',')[1]; const name = `zikra-${Date.now()}.png`;
    try { if (P.Filesystem && P.Share) { const w = await P.Filesystem.writeFile({ path: name, data: b64, directory: 'CACHE' }); await P.Share.share({ title: 'ذكرى', files: [w.uri] }); return; } cv.toBlob(async blob => { const f = new File([blob], name, { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch {} } else { const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = name; a.click(); } }); } catch (e) { if (!/cancel|abort/i.test(String(e && (e.name + e.message)))) ctx.toast(T('تعذر المشاركة', 'Share failed')); } };
  srcUI(); bb(c); root.appendChild(c); await draw();
}

// ---- backup
export const BACKUP_KEYS = ['qr', 'khPlans', 'khHist', 'hifz', 'tb', 'tbLog', 'adFav', 'adDone', 'wk', 'wkCfg', 'deeds', 'deedsCustom', 'duas', 'ram', 'dash', 'adhanPrefs', 'cardSt'];
function bk(root, en, ctx, redo, T, back, bb) {
  const c = el(`<div class="msgc"><b>💾 ${T('نسخة احتياطية واستعادة', 'Backup & restore')}</b><p style="color:var(--mut);font-size:13px">${T('بيانات التطبيق (التتبع، الخطط، الأدعية، العلامات، السبحة...) تتصدّر كملف نصي JSON تقدر تحفظه أو تبعته لنفسك، وتستعيده في أي وقت.', 'Export your app data (tracker, plans, duas, bookmarks, tasbih...) as JSON text you can keep, and restore it any time.')}</p><button class="btn gold" id="ex" style="width:100%">📤 ${T('تصدير نسخة', 'Export')}</button><textarea id="im" rows="4" placeholder="${T('الصق النسخة هنا للاستعادة', 'Paste a backup here to restore')}" style="${IN};margin-top:10px"></textarea><button class="btn" id="rs" style="width:100%;margin-top:6px">♻ ${T('استعادة', 'Restore')}</button>${back()}</div>`);
  c.querySelector('#ex').onclick = () => { const o = { app: 'zikra', v: 1, at: new Date().toISOString(), data: {} }; for (const k of BACKUP_KEYS) { const v = localStorage.getItem('z_' + k); if (v != null) o.data[k] = JSON.parse(v); } shareText(JSON.stringify(o), ctx.toast, en); };
  c.querySelector('#rs').onclick = () => { try { const o = JSON.parse(c.querySelector('#im').value.trim()); if (o.app !== 'zikra' || !o.data) throw 0; if (!confirm(T('هيتم استبدال بياناتك الحالية بالنسخة. تكمل؟', 'This replaces your current data. Continue?'))) return; for (const k of BACKUP_KEYS) if (k in o.data) localStorage.setItem('z_' + k, JSON.stringify(o.data[k])); ctx.toast(T('اتستعادت البيانات', 'Restored')); ctx.resched && ctx.resched(); } catch { ctx.toast(T('النسخة غير صالحة', 'Invalid backup')); } };
  bb(c); root.appendChild(c);
}

// ---- account (anonymous device account + cloud backup + link code + reports + delete)
function collect() { const o = { app: 'zikra', v: 1, at: new Date().toISOString(), data: {} }; for (const k of BACKUP_KEYS) { const v = localStorage.getItem('z_' + k); if (v != null) o.data[k] = JSON.parse(v); } return o; }
function apply(o) { for (const k of BACKUP_KEYS) if (k in o.data) localStorage.setItem('z_' + k, JSON.stringify(o.data[k])); }
function ac(root, en, ctx, redo, T, back, bb) {
  const { toast, api } = ctx; const last = LS.get('cloudAt', null);
  const c = el(`<div class="msgc"><b>👤 ${T('حسابي والمزامنة', 'Account & sync')}</b>
  <p style="color:var(--mut);font-size:13px">${T('التطبيق شغال من غير تسجيل. حسابك مرتبط بجهازك، وتقدر تحفظ بياناتك على السيرفر وتنقلها لجهاز تاني بكود مؤقت. مفيش إيميل أو كلمة سر، فمفيش استعادة لو ضاع الجهاز من غير نسخة أو كود.', 'The app works without signing up. Your account belongs to this device; you can save your data on the server and move it to another device with a temporary code. There is no email or password, so nothing can be recovered if the device is lost without a backup.')}</p>
  <p style="font-size:13px">☁ ${T('آخر نسخة سحابية', 'Last cloud backup')}: <b>${last ? new Date(last).toLocaleString(en ? 'en-GB' : 'ar-EG') : T('لا يوجد', 'none')}</b></p>
  <div style="display:flex;flex-direction:column;gap:8px"><button class="btn gold" id="up">☁ ${T('احفظ نسخة على السيرفر', 'Back up to cloud')}</button><button class="btn" id="dn">⬇ ${T('استعد من السيرفر', 'Restore from cloud')}</button>
  <button class="btn" id="lc">🔗 ${T('كود لنقل الحساب لجهاز آخر', 'Code to move account to another device')}</button><div id="lcOut" style="text-align:center;font-size:22px;letter-spacing:3px;font-weight:700"></div>
  <div style="display:flex;gap:6px"><input id="li" placeholder="${T('أدخل كود النقل', 'Enter link code')}" style="${IN}"><button class="btn" id="lg">${T('ربط', 'Link')}</button></div></div>
  <div style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><b>🚩 ${T('أبلغ عن خطأ أو تصحيح', 'Report an error or correction')}</b><select id="rk" style="${IN};margin:6px 0"><option value="text">${T('نص ديني (آية/حديث/ذكر)', 'Religious text')}</option><option value="times">${T('مواقيت الصلاة', 'Prayer times')}</option><option value="bug">${T('مشكلة في التطبيق', 'App problem')}</option><option value="other">${T('أخرى', 'Other')}</option></select><textarea id="rt" rows="3" placeholder="${T('اشرح الخطأ (مع اسم السورة/الحديث إن وجد)', 'Describe it')}" style="${IN}"></textarea><button class="btn" id="rs" style="margin-top:6px">${T('إرسال', 'Send')}</button></div>
  <div style="margin-top:14px;border-top:1px solid var(--line);padding-top:10px"><button class="btn" id="dl" style="background:#b42318">🗑 ${T('حذف حسابي وبياناتي', 'Delete my account & data')}</button></div>${back()}</div>`);
  const busy = async (b, f) => { b.disabled = true; try { await f(); } catch { toast(T('تعذر الاتصال بالسيرفر', 'Server unreachable')); } b.disabled = false; };
  c.querySelector('#up').onclick = e => busy(e.target, async () => { const r = await api({ op: 'backup_put', data: JSON.stringify(collect()) }); if (r.ok) { LS.set('cloudAt', r.updated); toast(T('اتحفظت النسخة', 'Backed up')); redo('ac'); } else toast(T('فشل الحفظ', 'Failed')); });
  c.querySelector('#dn').onclick = e => busy(e.target, async () => { const r = await api({ op: 'backup_get' }); if (!r.ok || !r.data) return toast(T('مفيش نسخة على السيرفر', 'No cloud backup')); if (!confirm(T('هيتم استبدال بيانات الجهاز بالنسخة السحابية. تكمل؟', 'Replace this device data with the cloud copy?'))) return; apply(JSON.parse(r.data)); ctx.resched && ctx.resched(); toast(T('اتستعادت', 'Restored')); setTimeout(() => location.reload(), 800); });
  c.querySelector('#lc').onclick = e => busy(e.target, async () => { const r = await api({ op: 'link_code' }); if (r.ok) c.querySelector('#lcOut').textContent = r.code; else toast(T('فشل', 'Failed')); });
  c.querySelector('#lg').onclick = e => busy(e.target, async () => { const code = c.querySelector('#li').value.trim(); if (!code) return; if (!confirm(T('الجهاز ده هيتحول للحساب اللي صدر منه الكود. تكمل؟', 'This device will switch to the account that issued the code. Continue?'))) return; const r = await api({ op: 'link', code, nouid: 1 }); if (!r.ok) return toast(T('الكود غلط أو منتهي', 'Invalid or expired code')); ctx.setAuth(r.uid, r.token); const g = await api({ op: 'backup_get' }); if (g.ok && g.data) apply(JSON.parse(g.data)); toast(T('اتربط الحساب', 'Linked')); setTimeout(() => location.reload(), 800); });
  c.querySelector('#rs').onclick = e => busy(e.target, async () => { const text = c.querySelector('#rt').value.trim(); if (!text) return toast(T('اكتب التفاصيل', 'Enter details')); const r = await api({ op: 'report', kind: c.querySelector('#rk').value, text }); if (r.ok) { c.querySelector('#rt').value = ''; toast(T('اتبعت، شكرًا', 'Sent, thank you')); } else toast(r.error === 'rate' ? T('كتير، جرب بعد شوية', 'Too many, try later') : T('فشل الإرسال', 'Failed')); });
  c.querySelector('#dl').onclick = e => busy(e.target, async () => { if (!confirm(T('هيتم حذف حسابك وكل بياناتك من السيرفر ومن الجهاز نهائيًا. متأكد؟', 'This permanently deletes your account and data from the server and this device. Sure?'))) return; if (!confirm(T('تأكيد أخير: الحذف لا يمكن التراجع عنه.', 'Final confirmation: this cannot be undone.'))) return; const r = await api({ op: 'delete_account' }); if (!r.ok) return toast(T('فشل الحذف', 'Delete failed')); Object.keys(localStorage).filter(k => k.startsWith('z_')).forEach(k => localStorage.removeItem(k)); toast(T('اتحذف الحساب', 'Account deleted')); setTimeout(() => location.reload(), 900); });
  bb(c); root.appendChild(c);
}

// ---- nearby mosques: OpenStreetMap data via Overpass (amenity=place_of_worship + religion=muslim)
const dist = (a, b, c, d) => { const R = 6371e3, r = x => x * Math.PI / 180, h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
function mq(root, en, ctx, T, back, bb) {
  const c = el(`<div class="msgc"><b>🕌 ${T('مساجد قريبة', 'Nearby mosques')}</b><p style="color:var(--mut);font-size:13px">${T('البيانات من خريطة OpenStreetMap المفتوحة (قد تكون ناقصة في بعض المناطق). بتحتاج إنترنت وإذن الموقع.', 'Data from OpenStreetMap (may be incomplete in some areas). Needs internet and location permission.')}</p><div id="ml">${T('جارٍ تحديد موقعك...', 'Locating...')}</div>${back()}</div>`);
  bb(c); root.appendChild(c);
  const L = c.querySelector('#ml'); const P = window.Capacitor?.Plugins || {};
  (async () => {
    let pos;
    try { if (P.Geolocation) { await P.Geolocation.requestPermissions(); pos = await P.Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000 }); } else pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 15000 })); } catch { L.textContent = T('تعذر تحديد الموقع. فعّل الموقع وجرب تاني.', 'Could not get location.'); return; }
    const la = pos.coords.latitude, lo = pos.coords.longitude; L.textContent = T('جارٍ البحث...', 'Searching...');
    const q = `[out:json][timeout:20];(node["amenity"="place_of_worship"]["religion"="muslim"](around:3000,${la},${lo});way["amenity"="place_of_worship"]["religion"="muslim"](around:3000,${la},${lo}););out center 40;`;
    let j; for (const u of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) { try { const r = await fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(25000) }); if (r.ok) { j = await r.json(); break; } } catch {} }
    if (!j) { L.textContent = T('تعذر الوصول للخريطة. جرب لاحقًا.', 'Map service unreachable. Try later.'); return; }
    const rows = j.elements.map(e => ({ n: e.tags?.['name:ar'] || e.tags?.name || e.tags?.['name:en'] || T('مسجد', 'Mosque'), la: e.lat ?? e.center?.lat, lo: e.lon ?? e.center?.lon })).filter(x => x.la != null).map(x => ({ ...x, d: dist(la, lo, x.la, x.lo) })).sort((a, b) => a.d - b.d).slice(0, 15);
    if (!rows.length) { L.textContent = T('مفيش مساجد مسجلة في نطاق 3 كم على الخريطة.', 'No mosques mapped within 3 km.'); return; }
    L.innerHTML = '';
    for (const r of rows) { const a = document.createElement('a'); a.className = 'btn'; a.style.cssText = 'display:flex;justify-content:space-between;margin:6px 0;text-decoration:none'; a.href = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${la},${lo};${r.la},${r.lo}`; a.target = '_blank'; a.onclick = ev => { if (P.Browser) { ev.preventDefault(); P.Browser.open({ url: a.href }); } }; const s1 = document.createElement('span'); s1.textContent = r.n; const s2 = document.createElement('span'); s2.textContent = r.d < 1000 ? Math.round(r.d) + (en ? ' m' : ' م') : (r.d / 1000).toFixed(1) + (en ? ' km' : ' كم'); a.append(s1, s2); L.appendChild(a); }
  })();
}

function ab(root, en, T, back, bb) {
  const rows = [
    [T('نص القرآن', 'Quran text'), 'AlQuran Cloud (Uthmani), api.alquran.cloud'],
    [T('التفسير', 'Tafsir'), T('التفسير الميسر، مجمع الملك فهد لطباعة المصحف الشريف (عبر AlQuran Cloud)', 'Al-Tafsir Al-Muyassar, King Fahd Quran Complex (via AlQuran Cloud)')],
    [T('التلاوة', 'Recitation'), T('مشاري راشد العفاسي، بث من cdn.islamic.network', 'Mishary Rashid Alafasy, streamed from cdn.islamic.network')],
    [T('الأذان', 'Adhan'), 'Azan.ogg, Andrewler, CC BY-SA 4.0, Wikimedia Commons'],
    [T('مواقيت الصلاة', 'Prayer times'), T('مكتبة adhan (حساب فلكي) وفق طريقة الحساب المختارة', 'adhan library (astronomical calculation) with the selected method')],
    [T('أصوات الأذان', 'Adhan voices'), T('الأصوات 1 إلى 5: ويكيميديا كومنز بتراخيص CC0 وCC BY-SA (المصادر في شاشة الأذان). أذان الحرم والمدينة والعفاسي والمصري: من Internet Archive، حقوقها غير موثقة وللتجربة الخاصة فقط.', 'Voices 1 to 5: Wikimedia Commons under CC0 and CC BY-SA (sources on the Adhan screen). Makkah, Madinah, Alafasy and Egypt voices: from the Internet Archive, rights unverified, for private testing only.')],
    [T('المساجد', 'Mosques'), T('بيانات OpenStreetMap (ODbL) © مساهمو OpenStreetMap', 'OpenStreetMap data (ODbL) © OpenStreetMap contributors')],
    [T('الأذكار والأحاديث', 'Adhkar & hadith'), T('كما هي مدرجة في التطبيق مع مصدرها. أي محتوى يضيفه المشرفون يلزمه مصدر ومراجعة.', 'As listed in the app with their source. Admin-added content requires a source and review.')]
  ];
  const c = el(`<div class="msgc"><b>ℹ ${T('حول ذكرى', 'About Zikra')}</b><p style="color:var(--mut);font-size:13px">${T('تطبيق مجاني. تم تطويره بواسطة المهندس يوسف حسن (@Jozef_hassan).', 'A free app, developed by Eng. Youssef Hassan (@Jozef_hassan).')}</p><div id="al"></div><button class="btn gold" id="cu" style="margin:8px 0">⬆ ${T('فحص التحديثات', 'Check for updates')}</button><p style="color:var(--mut);font-size:12px">${T('لو لقيت خطأ في نص ديني أو موعد، استخدم "حسابي والمزامنة" ثم "أبلغ عن خطأ".', 'If you find an error in a religious text or time, use Account & sync, then Report an error.')}</p>${back()}</div>`);
  const L = c.querySelector('#al'); for (const [k, v] of rows) { const d = document.createElement('div'); d.style.cssText = 'padding:8px 0;border-top:1px solid var(--line)'; const b = document.createElement('b'); b.textContent = k; const p = document.createElement('div'); p.style.cssText = 'font-size:13.5px;color:var(--mut)'; p.textContent = v; d.append(b, p); L.appendChild(d); }
  c.querySelector('#cu').onclick = () => window.__zkCheckUpdate && window.__zkCheckUpdate(true);
  bb(c); root.appendChild(c);
}
