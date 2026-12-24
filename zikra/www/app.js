import { offline } from './offline.js';
import { VOICES, voiceFor, channelOf, qiblaScreen, adhanScreen, leaveNative, adhanPrefs, prayerOf, stopAdhan, tasbihScreen, renderDash } from './native.js';
import { ax, adhkarDone } from './offline.js';
import { quranView, extraNotifs, salawatTick } from './quran.js';
import { practiceView } from './practice.js';
const API = 'https://adhkar-bot-rose.vercel.app/api/app';
const $ = s => document.querySelector(s);
const cap = window.Capacitor, P = (cap && cap.Plugins) || {};
const LS = { get: (k, d) => { try { const v = localStorage.getItem('z_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => localStorage.setItem('z_' + k, JSON.stringify(v)) };
let S = { uid: LS.get('uid'), token: LS.get('token'), lang: LS.get('lang', 'ar'), user: LS.get('user', {}), days: LS.get('days', []), notifs: LS.get('notifs', []) };
const T = {
  ar: { app: 'ذكرى', next: 'الصلاة القادمة', fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', nav: ['الرئيسية', 'المواقيت', 'المصحف', 'الأذكار', 'المزيد'], enable: 'حدد مدينتك عشان تظهر مواقيت الصلاة وتوصلك التنبيهات', loc: '📍 تحديد الموقع', ph: 'اكتب هنا...', off: 'مفيش اتصال بالإنترنت', locfail: 'تعذر تحديد الموقع، اكتب اسم مدينتك', start: 'ابدأ', foot: 'تطوير المهندس يوسف حسن · صدقة جارية 🤍', am: 'ص', pm: 'م', hmonths: ['', 'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'], mic: 'اتسجل الصوت وبيتبعت...', micdeny: 'اسمح للتطبيق بالميكروفون' },
  en: { app: 'Zikra', next: 'Next prayer', fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', nav: ['Home', 'Times', 'Mushaf', 'Adhkar', 'More'], enable: 'Set your city to see prayer times and get reminders', loc: '📍 Use my location', ph: 'Type here...', off: 'No internet connection', locfail: 'Could not get location, type your city', start: 'Start', foot: 'By Eng. Youssef Hassan · Sadaqah jariyah 🤍', am: 'AM', pm: 'PM', hmonths: ['', 'Muharram', 'Safar', "Rabi' I", "Rabi' II", 'Jumada I', 'Jumada II', 'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'], mic: 'Recording...', micdeny: 'Allow microphone access' },
};
const t = () => T[S.lang] || T.ar;
const TILES = [['times', '🕌', 'المواقيت', 'Times'], ['adhkarmenu', '📿', 'الأذكار', 'Adhkar'], ['q:menu', '📖', 'المصحف', 'Mushaf'], ['q:rec', '🎧', 'القرآن صوتًا', 'Audio'], ['tj:menu', '🎓', 'التجويد', 'Tajweed'], ['rc:ask', '🎙', 'سمّع', 'Recite'], ['ai:ask', '🤖', 'المساعد', 'Assistant'], ['hd:menu', '📜', 'أحاديث', 'Hadith'], ['tb:open', '🔢', 'السبحة', 'Tasbih'], ['stats', '📊', 'إحصائياتي', 'Stats'], ['pr:hub', '🕋', 'عبادتي', 'My worship'], ['pr:rm', '🌙', 'رمضان', 'Ramadan'], ['pr:cd', '🖼', 'بطاقات', 'Cards'], ['qibla', '🧭', 'القبلة', 'Qibla'], ['adhan', '🔔', 'الأذان', 'Adhan'], ['nm:0', '🌟', 'أسماء الله', 'Names'], ['zk:start', '🧮', 'الزكاة', 'Zakat'], ['ms:menu', '🔁', 'متشابهات', 'Similar'], ['set', '⚙️', 'الإعدادات', 'Settings'], ['contact', '📞', 'تواصل', 'Contact'], ['links', '❓', 'فتاوى', 'Fatwa']];

// ---------- helpers
const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 2600); };
const ALLOW = new Set(['B', 'I', 'U', 'S', 'CODE', 'PRE', 'A', 'EM', 'STRONG', 'BLOCKQUOTE']);
function sanitize(html) {
  const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html'); const out = document.createElement('div');
  const walk = (n, to) => { for (const c of [...n.childNodes]) { if (c.nodeType === 3) to.appendChild(document.createTextNode(c.textContent)); else if (c.nodeType === 1) { if (ALLOW.has(c.tagName)) { const e = document.createElement(c.tagName); if (c.tagName === 'A') { const h = c.getAttribute('href') || ''; if (/^https?:|^tg:/.test(h)) { e.setAttribute('href', h); e.dataset.ext = h; } } walk(c, e); to.appendChild(e); } else walk(c, to); } } };
  walk(doc.body, out);
  // linkify bare urls in text nodes
  const tw = document.createTreeWalker(out, NodeFilter.SHOW_TEXT); const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
  for (const n of nodes) { if (n.parentNode.tagName === 'A') continue; const m = n.textContent.match(/https?:\/\/[^\s<]+/); if (!m) continue; const frag = document.createDocumentFragment(); let txt = n.textContent; while ((m2 = txt.match(/https?:\/\/[^\s<)،]+/))) { frag.appendChild(document.createTextNode(txt.slice(0, m2.index))); const a = document.createElement('a'); a.textContent = m2[0]; a.href = m2[0]; a.dataset.ext = m2[0]; frag.appendChild(a); txt = txt.slice(m2.index + m2[0].length); } frag.appendChild(document.createTextNode(txt)); n.parentNode.replaceChild(frag, n); }
  return out;
}
let m2;
const tashkeel = s => (s.match(/[\u064B-\u0652]/g) || []).length;
const openExt = u => { if (P.Browser) P.Browser.open({ url: u }); else window.open(u, '_blank'); };
const fmtTime = (ms, tz) => { try { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz || undefined, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(new Date(ms)); const g = k => p.find(x => x.type === k)?.value; return `${g('hour')}:${g('minute')} ${g('dayPeriod') === 'AM' ? t().am : t().pm}`; } catch { return ''; } };

// ---------- network
async function api(body) {
  const r = await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ uid: S.uid, token: S.token, lang: S.lang, ...body }), signal: AbortSignal.timeout(58000) });
  return r.json();
}
async function ensureReg() {
  if (S.uid) return true;
  try { const r = await api({ op: 'register' }); if (r.ok) { S.uid = r.uid; S.token = r.token; LS.set('uid', r.uid); LS.set('token', r.token); return true; } } catch {}
  return false;
}

// ---------- rendering
let current = null; // card element of the last interaction (for edits)
const feed = $('#feed'), home = $('#home');
function showScreen(name) { home.hidden = name !== 'home'; feed.hidden = name !== 'feed'; $('#back').hidden = name === 'home'; $('#main').scrollTop = 0; document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', (name === 'home' && b.dataset.go === 'home') || (name === 'feed' && b.dataset.go === S.tab))); $('#composer').hidden = name === 'home'; if (name === 'home') { $('#chips').hidden = true; } }
function kbEl(kb, card) {
  const box = document.createElement('div'); box.className = 'kb';
  for (const row of kb.inline || []) { const r = document.createElement('div'); r.className = 'row'; for (const b of row) { let e; if (b.url) { e = document.createElement('a'); e.className = 'kbtn'; e.href = b.url; e.textContent = b.text; e.onclick = ev => { ev.preventDefault(); openExt(b.url); }; } else { e = document.createElement('button'); e.type = 'button'; e.textContent = b.text; if (b.callback_data === 'noop') e.className = 'noop'; else e.onclick = () => { if (b.callback_data === 'home') return goHome(); act({ op: 'cb', data: b.callback_data, mid: +card.dataset.mid || 1 }, card); }; } r.appendChild(e); } box.appendChild(r); }
  return box;
}
function fillCard(card, ev) {
  card.innerHTML = '';
  if (ev.t === 'photo' && ev.url) { const im = document.createElement('img'); im.src = ev.url; im.alt = ''; card.appendChild(im); }
  if (ev.t === 'audio') { card.className = 'msgc audio'; card.innerHTML = `<div class="at"></div><div class="ap"></div><audio controls preload="none"></audio>`; card.querySelector('.at').textContent = ev.title || ''; card.querySelector('.ap').textContent = ev.performer || ''; const a = card.querySelector('audio'); a.src = ev.url; a.onerror = () => toast(t().off); a.play().catch(() => {}); return; }
  const body = document.createElement('div'); const sn = sanitize(ev.text || ev.caption || ''); const raw = sn.textContent || ''; if (tashkeel(raw) > 10 || raw.includes('﴿')) card.classList.add('quran'); while (sn.firstChild) body.appendChild(sn.firstChild); body.querySelectorAll('a[data-ext]').forEach(a => a.onclick = e => { e.preventDefault(); openExt(a.dataset.ext); }); card.appendChild(body);
  if (ev.kb && ev.kb.inline) card.appendChild(kbEl(ev.kb, card));
}
function renderEvents(events, srcCard) {
  const chips = $('#chips'); chips.hidden = true; chips.innerHTML = '';
  for (const ev of events) {
    if (ev.t === 'edit' && srcCard && srcCard.isConnected) { srcCard.className = 'msgc'; fillCard(srcCard, ev); srcCard.scrollIntoView({ block: 'start' }); continue; }
    const card = document.createElement('div'); card.className = 'msgc'; card.dataset.mid = String(Math.floor(Math.random() * 1e6)); fillCard(card, ev); feed.appendChild(card);
    if (ev.kb && ev.kb.reply) { chips.hidden = false; for (const row of ev.kb.reply) for (const b of row) { const c = document.createElement('button'); c.type = 'button'; c.textContent = b.text; c.onclick = () => { chips.hidden = true; if (b.loc) getLoc(); else act({ op: 'msg', text: b.text }, null, b.text); }; chips.appendChild(c); } }
  }
  if (events.length) { const last = feed.lastElementChild; if (last) last.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
}
const typingEl = () => { const d = document.createElement('div'); d.className = 'msgc'; d.innerHTML = '<div class="typing"><i></i><i></i><i></i></div>'; return d; };
let busy = false;
async function act(body, srcCard, echo) {
  if (!(await ensureReg())) return toast(t().off);
  showScreen('feed'); if (echo) { const me = document.createElement('div'); me.className = 'msgc'; me.style.cssText = 'background:linear-gradient(135deg,#0f6b4b,#0b4f3a);color:#fff;margin-inline-start:30%'; me.textContent = echo; feed.appendChild(me); }
  if (body.op === 'cb' && /^ax:/.test(body.data || '')) {
    const r0 = await ax(body.data, S); if (!r0) return;
    if (r0.text) { if (r0.share && P.Share) { try { await P.Share.share({ text: r0.text }); return; } catch (e) { if (e && /cancel|abort/i.test(String(e.name + e.message))) return; } } if (r0.share && navigator.share) { try { await navigator.share({ text: r0.text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(r0.text); toast(r0.share ? (S.lang === 'en' ? 'Copied (sharing not available)' : 'اتنسخ (المشاركة مش متاحة)') : r0.toast); } catch { toast(S.lang === 'en' ? 'Copy failed' : 'فشل النسخ'); } return; }
    if (r0.toast) toast(r0.toast); if (r0.events) { showScreen('feed'); if (r0.edit && srcCard && srcCard.isConnected) { renderEvents(r0.events.map(e => ({ ...e, t: 'edit' })), srcCard); } else renderEvents(r0.events, srcCard); } return;
  }
  const off = await offline(body, S);
  let r;
  if (off) r = { ok: true, events: off };
  else { const ty = typingEl(); if (!srcCard) feed.appendChild(ty); ty.scrollIntoView({ block: 'end' }); try { r = await api(body); } catch (e) { r = { ok: false, offline: true }; const f = await offline(body, S, true).catch(() => null); if (f) r = { ok: true, events: f }; } ty.remove(); }
  if (!r.ok) { toast(r.offline ? t().off : (r.error === 'auth' ? 'auth' : t().off)); if (r.error === 'auth') { S.uid = null; LS.set('uid', null); } return; }
  renderEvents(r.events || [], srcCard);
  if (/^(loc|msg)$/.test(body.op) || /^(sv:|set|lang|tm:|m:|ms:|per|st:)/.test(body.data || '')) setTimeout(() => sync(true), 2500);
}
function goHome() { leaveNative(); stopAdhan(); showScreen('home'); S.tab = 'home'; renderHome(); }
function startScreen(data) { window.__zkAudio && window.__zkAudio.stop(); leaveNative(); stopAdhan(); feed.innerHTML = ''; if (data === 'q:menu' || /^qr:/.test(data)) { S.tab = data; showScreen('feed'); return quranView(feed, S.lang === 'en', { toast, legacy: () => { feed.innerHTML = ''; act({ op: 'cb', data: 'q:menu', mid: 1 }); }, resched: () => schedule(S.notifs) }, data === 'q:menu' ? 'home' : data.slice(3)); } if (/^pr:/.test(data)) { S.tab = data; showScreen('feed'); return practiceView(feed, S.lang === 'en', { toast, S, go: startScreen, resched: () => schedule(S.notifs), api: async b => { await ensureReg(); return api(b); }, setAuth: (u, t) => { S.uid = u; S.token = t; LS.set('uid', u); LS.set('token', t); } }, data.slice(3)); } if (data === 'tb:open') { S.tab = data; showScreen('feed'); return tasbihScreen(feed, S.lang === 'en', toast); } if (data === 'qibla') { S.tab = data; showScreen('feed'); return qiblaScreen(feed, S.lang === 'en', S); } if (data === 'adhan') { S.tab = data; showScreen('feed'); return adhanScreen(feed, S.lang === 'en', () => schedule(S.notifs), toast); } $('#chips').hidden = true; S.tab = data; showScreen('feed'); act({ op: 'cb', data, mid: 1 }); }

// ---------- location
async function getLoc() {
  try {
    let pos; if (P.Geolocation) { const pm = await P.Geolocation.requestPermissions(); pos = await P.Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000 }); } else pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 15000 }));
    S.tab = 'times'; showScreen('feed'); await act({ op: 'loc', lat: pos.coords.latitude, lon: pos.coords.longitude });
  } catch (e) { toast(t().locfail); showScreen('feed'); await act({ op: 'msg', text: '/start' }); }
}

// ---------- notifications + sync
function pushWidget() {
  try { const W = P.ZikraWidget; if (!W || !S.days || !S.days.length) return; const en = S.lang === 'en'; const nm = en ? { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' } : { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }; const items = []; for (const d of S.days) for (const k of ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']) if (d.t[k] > Date.now() - 3600e3) items.push({ n: nm[k], at: d.t[k] }); W.set({ json: JSON.stringify({ items: items.slice(0, 40), tz: S.user.tz, city: S.user.city || '', lang: en ? 'en' : 'ar', in: en ? 'in' : 'بعد' }) }); } catch (e) { console.log('widget', e && e.message); }
}
// ---------- update check (server announces the latest versionCode, notes and download link)
let updBusy = false;
async function checkUpdate(manual) {
  if (updBusy) return; updBusy = true;
  try {
    let cur = 0; try { if (P.App && P.App.getInfo) cur = parseInt((await P.App.getInfo()).build, 10) || 0; } catch {}
    if (!cur) return;
    const r = await (await fetch(API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'version' }), signal: AbortSignal.timeout(15000) })).json();
    const old = document.getElementById('updBanner'); if (old) old.remove();
    if (!r.ok || !r.code || r.code <= cur || !r.url) { if (manual) toast(S.lang === 'en' ? 'You have the latest version' : 'عندك آخر نسخة'); return; }
    if (!manual && LS.get('updDismiss', 0) >= r.code) return;
    const en = S.lang === 'en'; const b = document.createElement('div'); b.id = 'updBanner'; b.className = 'msgc'; b.style.cssText = 'margin:10px 14px;border:2px solid #d4af37;white-space:normal';
    const h = document.createElement('b'); h.textContent = '⬆ ' + (en ? 'Update available' : 'تحديث جديد متاح') + (r.name ? ' · ' + r.name : '');
    const n = document.createElement('div'); n.style.cssText = 'margin:6px 0;font-size:14px;white-space:pre-line'; n.textContent = r.notes || '';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px';
    const dl = document.createElement('button'); dl.className = 'btn gold'; dl.style.flex = '1'; dl.textContent = en ? 'Download' : 'تحميل التحديث'; dl.onclick = () => openExt(r.url);
    const lt = document.createElement('button'); lt.className = 'btn'; lt.textContent = en ? 'Later' : 'لاحقًا'; lt.onclick = () => { LS.set('updDismiss', r.code); b.remove(); };
    row.append(dl, lt); b.append(h, n, row); home.prepend(b);
  } catch { if (manual) toast(S.lang === 'en' ? 'Could not check' : 'تعذر الفحص'); } finally { updBusy = false; }
}
window.__zkCheckUpdate = checkUpdate;
setInterval(() => { try { salawatTick(toast, S.lang === 'en'); } catch {} }, 60000);
async function schedule(notifs) {
  pushWidget();
  const LN = P.LocalNotifications; if (!LN) return;
  try {
    let pr = await LN.checkPermissions(); if (pr.display !== 'granted') pr = await LN.requestPermissions(); if (pr.display !== 'granted') return;
    for (const v of VOICES) { try { await LN.createChannel({ id: channelOf(v), name: (S.lang === 'ar' ? 'الأذان: ' : 'Adhan: ') + (S.lang === 'ar' ? v.ar : v.en), importance: 5, visibility: 1, vibration: true, lights: true, sound: v.file + '.ogg' }); } catch {} }
    try { await LN.createChannel({ id: 'adhan_v1', name: S.lang === 'ar' ? 'الأذان' : 'Adhan', importance: 5, visibility: 1, vibration: true, lights: true, sound: 'adhan.ogg' }); } catch {}
    try { await LN.createChannel({ id: 'prayer', name: S.lang === 'ar' ? 'الصلاة والأذكار' : 'Prayer & adhkar', importance: 5, visibility: 1, vibration: true, lights: true }); } catch {}
    const pend = await LN.getPending(); if (pend.notifications.length) await LN.cancel({ notifications: pend.notifications });
    notifs = [...notifs, ...extraNotifs(S.lang === 'en')].sort((a, b) => a.at - b.at);
    const now = Date.now(); const list = notifs.filter(n => n.at > now + 5000).slice(0, 400).map((n, i) => ({ id: i + 1, title: n.title, body: n.body || undefined, channelId: (n.title.startsWith('🕌') && n.go === 'times' && adhanPrefs()[prayerOf(n.title)]) ? channelOf(voiceFor(prayerOf(n.title))) : 'prayer', schedule: { at: new Date(n.at), allowWhileIdle: true }, extra: { go: n.go }, smallIcon: 'ic_stat' }));
    if (list.length) await LN.schedule({ notifications: list });
  } catch (e) { console.log('sched', e && e.message); }
}
let lastSync = LS.get('lastSync', 0), syncing = false;
async function sync(force) {
  if (!S.uid || syncing) return; if (!force && Date.now() - lastSync < 3 * 3600 * 1000) return;
  syncing = true;
  try { const r = await api({ op: 'sync' }); if (r.ok) { S.user = r.user; S.days = r.days || []; S.notifs = r.notifs || []; if (r.user.lang && r.user.lang !== S.lang) { S.lang = r.user.lang; LS.set('lang', S.lang); applyLang(); } LS.set('user', S.user); LS.set('days', S.days); LS.set('notifs', S.notifs); lastSync = Date.now(); LS.set('lastSync', lastSync); await schedule(S.notifs); renderHome(); } } catch {} finally { syncing = false; }
}

// ---------- home
function nextPrayer() {
  const now = Date.now(); const order = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  for (const d of S.days) for (const k of order) if (d.t[k] > now) return { k, at: d.t[k], day: d };
  return null;
}
function renderHome() {
  const L = t(), tz = S.user.tz; const has = S.days.length > 0;
  $('#enableLoc').hidden = has; $('#nextCard').hidden = !has; $('#timesRow').hidden = !has;
  $('#enableTxt').textContent = L.enable; $('#enableBtn').textContent = L.loc; $('#ncLabel').textContent = L.next; $('#homeFoot').textContent = L.foot;
  $('#subtitle').textContent = has ? (S.user.city || '') : (S.lang === 'ar' ? 'مواقيت · أذكار · مصحف' : 'Prayer · Adhkar · Quran');
  if (has) { const today = S.days.find(d => d.day === new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())) || S.days[0]; const np = nextPrayer(); const row = $('#timesRow'); row.innerHTML = ''; for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) { const c = document.createElement('div'); c.className = 'tcell' + (np && np.k === k ? ' on' : ''); c.innerHTML = `<b>${L[k]}</b><span>${fmtTime(today.t[k], tz).replace(/\s?(ص|م|AM|PM)/, '')}</span>`; row.appendChild(c); }
    const h = today.hijri; $('#ncDate').textContent = h ? `${h.d} ${L.hmonths[h.m]} ${h.y}` : ''; }
  const g = $('#grid'); g.innerHTML = ''; for (const [d, ic, ar, en] of TILES) { const b = document.createElement('button'); b.className = 'tile'; b.innerHTML = `<i>${ic}</i><span>${S.lang === 'ar' ? ar : en}</span>`; b.onclick = () => startScreen(d); g.appendChild(b); }
  tickClock(); const db = $('#dash'); if (db) renderDash(db, S.lang === 'en', adhkarDone, startScreen);
}
function tickClock() {
  const np = nextPrayer(); const L = t(); if (!np) return; const diff = Math.max(0, np.at - Date.now()); const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), s = Math.floor(diff % 60000 / 1000);
  $('#ncName').textContent = L[np.k]; $('#ncCount').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; $('#ncTime').textContent = fmtTime(np.at, S.user.tz);
}
setInterval(() => { if (!home.hidden) tickClock(); }, 1000);

function applyLang() {
  const L = t(); document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr'; $('#title').textContent = L.app; $('#msg').placeholder = L.ph; $('#langbtn').textContent = S.lang === 'ar' ? 'EN' : 'ع';
  document.querySelectorAll('#nav button span').forEach((s, i) => s.textContent = L.nav[i]); $('#spStart').textContent = L.start; renderHome();
}

// ---------- composer + mic
$('#composer').onsubmit = e => { e.preventDefault(); const v = $('#msg').value.trim(); if (!v) return; $('#msg').value = ''; act({ op: 'msg', text: v }, null, v); };
let rec = null, chunks = [];
$('#mic').onclick = async () => {
  if (rec) { rec.stop(); return; }
  try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); const mt = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : ''; rec = new MediaRecorder(st, mt ? { mimeType: mt } : {}); chunks = []; rec.ondataavailable = e => chunks.push(e.data);
    rec.onstop = async () => { $('#mic').classList.remove('rec'); st.getTracks().forEach(x => x.stop()); const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); rec = null; if (blob.size < 2000) return; const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); }); toast(t().mic); act({ op: 'voice', b64, mime: blob.type.split(';')[0] }); };
    rec.start(); $('#mic').classList.add('rec'); setTimeout(() => { if (rec && rec.state === 'recording') rec.stop(); }, 110000);
  } catch { toast(t().micdeny); }
};

// ---------- nav
document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { const g = b.dataset.go; if (g === 'home') return goHome(); startScreen(g === 'more' ? 'home' : g); S.tab = g; document.querySelectorAll('#nav button').forEach(x => x.classList.toggle('on', x === b)); });
$('#back').onclick = goHome;
$('#langbtn').onclick = () => { S.lang = S.lang === 'ar' ? 'en' : 'ar'; LS.set('lang', S.lang); applyLang(); if (S.uid) api({ op: 'cb', data: 'lang' }).catch(() => {}); };
$('#enableBtn').onclick = () => { S.tab = 'times'; getLoc(); };

// ---------- notification tap + resume
if (P.LocalNotifications) P.LocalNotifications.addListener('localNotificationActionPerformed', ev => { const go = ev.notification?.extra?.go; if (go && go !== 'home') startScreen(go); });
if (P.App) { P.App.addListener('appStateChange', s => { if (s.isActive) { sync(false); renderHome(); checkUpdate(false); } }); P.App.addListener('backButton', () => { if (!feed.hidden) goHome(); else P.App.exitApp(); }); }

// ---------- boot
async function boot() {
  applyLang(); showScreen('home'); S.tab = 'home';
  const first = !LS.get('seen', false); const sp = $('#splash');
  if (first) $('#spStart').hidden = false;
  const hide = () => { sp.classList.add('hide'); LS.set('seen', true); };
  $('#spStart').onclick = () => { hide(); if (!S.days.length) $('#enableBtn').click(); };
  if (!first) setTimeout(hide, 1400);
  await ensureReg(); sync(false); schedule(S.notifs); checkUpdate(false);
}
boot();
