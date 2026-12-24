import { Qibla, Coordinates } from './adhan.js';
const cap = window.Capacitor, P = (cap && cap.Plugins) || {};
const LS = { get: (k, d) => { try { const v = localStorage.getItem('z_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => localStorage.setItem('z_' + k, JSON.stringify(v)) };
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NAMES = { ar: { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' }, en: { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' } };
export const VOICES = [
  { id: 'azan', file: 'adhan', ar: 'أذان 1 (Andrewler)', en: 'Adhan 1 (Andrewler)', lic: 'CC BY-SA 4.0', src: 'Azan.ogg, Wikimedia Commons, Andrewler' },
  { id: 'cc0b', file: 'adhan_cc0b', ar: 'أذان 2 طويل (Adam-synagda)', en: 'Adhan 2, long (Adam-synagda)', lic: 'CC0', src: 'Beautiful adhan.ogg, Wikimedia Commons, Adam-synagda' },
  { id: 'cc0a', file: 'adhan_cc0a', ar: 'أذان 3 قصير (Aishatu98)', en: 'Adhan 3, short (Aishatu98)', lic: 'CC0', src: 'Adhan.ogg, Wikimedia Commons, Aishatu98' },
  { id: 'aaqib', file: 'adhan_aaqib', ar: 'أذان 4 (Aaqib Azeez)', en: 'Adhan 4 (Aaqib Azeez)', lic: 'CC BY-SA 4.0', src: 'The Adhan - Muslim Call to Prayer, Wikimedia Commons, Aaqib Azeez (uploader Atcovi)' },
  { id: 'ramadan', file: 'adhan_ramadan', ar: 'أذان 5 (daSupremo)', en: 'Adhan 5 (daSupremo)', lic: 'CC BY-SA 4.0', src: 'Athan in Ramadan.wav, Wikimedia Commons, daSupremo' },
  { id: 'makkah', file: 'adhan_makkah', ar: 'أذان الحرم المكي (غير موثق الترخيص)', en: 'Makkah Haram adhan (rights unverified)', lic: 'rights unverified, private testing only', src: 'Makkah Azan-Ramadan, Internet Archive item MakkahAzan-ramadan (marked CC0 by the uploader, identity unverified)', unv: 1 },
  { id: 'makkahfajr', file: 'adhan_makkahfajr', ar: 'أذان فجر الحرم المكي، الشيخ يونس خوجه (غير موثق)', en: 'Makkah Fajr, Sheikh Yunus Khoja (unverified)', lic: 'rights unverified, private testing only', src: 'Internet Archive item MakkahAdhanAl-fajr5-9-13SheikhYunusKhoja, no licence stated', unv: 1 },
  { id: 'madinah', file: 'adhan_madinah', ar: 'أذان المدينة، الشيخ الصريحي (غير موثق)', en: 'Madinah, Sheikh Surayhi (unverified)', lic: 'rights unverified, private testing only', src: 'Internet Archive item MadinahAsrAdhan2913SheikhSurayhi, no licence stated', unv: 1 },
  { id: 'alafasy', file: 'adhan_alafasy', ar: 'أذان الشيخ مشاري العفاسي (غير موثق)', en: 'Sheikh Mishary Alafasy (unverified)', lic: 'rights unverified, private testing only', src: 'Internet Archive item VeryBeautifulAdhaanByMisharyAlAfasy, no licence stated', unv: 1 },
  { id: 'egypt', file: 'adhan_egypt', ar: 'أذان مصري، عبد الناصر حارك (غير موثق)', en: 'Egypt, Abdulnasser Harak (unverified)', lic: 'rights unverified, private testing only', src: 'Internet Archive item adhan-from-egypt-abdulnasser-harak (public-domain mark by uploader, unverified)', unv: 1 }
];
export const voiceFor = k => { const g = LS.get('adhanVoice', 'azan'); const f = LS.get('adhanFajrVoice', ''); const id = k === 'fajr' && f ? f : g; return VOICES.find(v => v.id === id) || VOICES[0]; };
export const channelOf = v => v.id === 'azan' ? 'adhan_v1' : 'adhan_' + v.id;
export const adhanPrefs = () => ({ fajr: 1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1, ...LS.get('adhanPrefs', {}) });
export const prayerOf = (title) => { for (const l of ['ar', 'en']) for (const k of PRAYERS) if (title.includes(NAMES[l][k])) return k; return null; };
const KAABA = { lat: 21.4225241, lon: 39.8261818 };
const rad = x => x * Math.PI / 180;
export function distKm(a, b) { const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon); const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2; return 6371.0088 * 2 * Math.asin(Math.sqrt(h)); }
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); const r = d.firstElementChild; if (r.classList.contains('msgc')) r.style.whiteSpace = 'normal'; return r; };
let stopFns = [];
export function leaveNative() { stopFns.forEach(f => { try { f(); } catch {} }); stopFns = []; }
let testAudio = null;
export function stopAdhan() { if (testAudio) { testAudio.pause(); testAudio = null; } }

export function adhanScreen(root, en, schedule, toast) {
  const pr = adhanPrefs(); const N = NAMES[en ? 'en' : 'ar'];
  root.innerHTML = '';
  const card = el(`<div class="msgc"><b>🔔 ${en ? 'Adhan settings' : 'إعدادات الأذان'}</b><p style="color:var(--mut);font-size:13px;margin:6px 0 10px">${en ? 'Plays a recorded adhan when the prayer time arrives. Turn each prayer on or off.' : 'يشغّل صوت الأذان عند دخول وقت الصلاة. تقدر توقف أو تشغل كل صلاة لوحدها.'}</p><div id="adRows"></div></div>`);
  const rows = card.querySelector('#adRows');
  for (const k of PRAYERS) {
    const r = el(`<label style="display:flex;justify-content:space-between;align-items:center;padding:10px 4px;border-top:1px solid var(--line)"><span>${N[k]}</span><input type="checkbox" ${pr[k] ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0f6b4b"></label>`);
    r.querySelector('input').onchange = e => { const p = adhanPrefs(); p[k] = e.target.checked ? 1 : 0; LS.set('adhanPrefs', p); schedule(); toast(en ? 'Saved' : 'اتحفظ'); };
    rows.appendChild(r);
  }
  const vopts = sel => VOICES.map(v => `<option value="${v.id}" ${sel === v.id ? 'selected' : ''}>${en ? v.en : v.ar}</option>`).join('');
  const vbox = el(`<div style="margin-top:12px;border-top:1px solid var(--line);padding-top:10px"><b>${en ? 'Adhan voice' : 'صوت الأذان'}</b><select id="vG" style="width:100%;padding:10px;margin:6px 0;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit">${vopts(LS.get('adhanVoice', 'azan'))}</select><b>${en ? 'Fajr adhan voice' : 'صوت أذان الفجر'}</b><select id="vF" style="width:100%;padding:10px;margin:6px 0;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit"><option value="">${en ? 'Same as the others' : 'نفس الباقي'}</option>${vopts(LS.get('adhanFajrVoice', ''))}</select></div>`);
  vbox.querySelector('#vG').onchange = e => { LS.set('adhanVoice', e.target.value); schedule(); toast(en ? 'Saved' : 'اتحفظ'); };
  vbox.querySelector('#vF').onchange = e => { LS.set('adhanFajrVoice', e.target.value); schedule(); toast(en ? 'Saved' : 'اتحفظ'); };
  card.appendChild(vbox);
  const prev = el(`<div id="vPrev"></div>`); for (const v of VOICES) { const b = el(`<button class="btn" style="margin:4px 4px 0 0;font-size:13px">▶ ${en ? v.en : v.ar}</button>`); b.onclick = () => { stopAdhan(); testAudio = new Audio(`audio/${v.file}.ogg`); testAudio.play().catch(() => toast(en ? 'Cannot play audio' : 'تعذر تشغيل الصوت')); }; prev.appendChild(b); } card.appendChild(prev);
  const btns = el(`<div style="display:flex;gap:8px;margin-top:12px"><button class="btn gold" id="adTest" style="flex:1">▶ ${en ? 'Play adhan' : 'تشغيل الأذان'}</button><button class="btn" id="adStop" style="flex:1">⏹ ${en ? 'Stop' : 'إيقاف'}</button></div>`);
  btns.querySelector('#adTest').onclick = () => { stopAdhan(); testAudio = new Audio(`audio/${voiceFor('dhuhr').file}.ogg`); testAudio.play().catch(() => toast(en ? 'Cannot play audio' : 'تعذر تشغيل الصوت')); };
  btns.querySelector('#adStop').onclick = stopAdhan;
  card.appendChild(btns);
  card.appendChild(el(`<p style="color:var(--mut);font-size:11.5px;margin-top:12px">${en ? 'Recordings: ' : 'التسجيلات: '}${VOICES.map(v => v.src + ' [' + v.lic + ']').join(' · ')}</p>`));
  card.appendChild(el(`<p style="color:var(--mut);font-size:11.5px">${en ? 'Voices marked unverified are recordings whose rights status could not be confirmed. They are included for private testing only and are not claimed as licensed.' : 'الأصوات المكتوب عليها (غير موثق) تسجيلات ماقدرناش نتأكد من حقوقها. موجودة للتجربة الخاصة فقط ومش بنقول إنها مرخصة.'}</p>`));
  card.appendChild(el(`<p style="color:var(--mut);font-size:11.5px">${en ? 'If the adhan is silent: raise the notification volume, and in Android settings allow Zikra notifications with sound and exact alarms.' : 'لو الأذان مش بيشتغل: ارفع صوت الإشعارات، ومن إعدادات أندرويد اسمح لذكرى بالإشعارات بصوت والمنبهات الدقيقة.'}</p>`));
  root.appendChild(card);
}

export function qiblaScreen(root, en, S) {
  root.innerHTML = '';
  const card = el(`<div class="msgc" style="text-align:center"><b>🧭 ${en ? 'Qibla' : 'القبلة'}</b>
  <div id="qbWrap" style="position:relative;width:260px;height:260px;margin:14px auto"><div id="qbDial" style="position:absolute;inset:0;border-radius:50%;border:3px solid var(--gold);background:radial-gradient(circle,var(--card),var(--bg));transition:transform .15s linear"><i style="position:absolute;top:4px;left:50%;transform:translateX(-50%);font-style:normal;font-weight:700;color:var(--mut)">N</i><div id="qbNeedle" style="position:absolute;left:50%;top:14px;width:0;height:0;margin-left:-14px;border-left:14px solid transparent;border-right:14px solid transparent;border-bottom:110px solid #0f6b4b;transform-origin:50% 116px"></div></div><div style="position:absolute;left:50%;top:50%;width:14px;height:14px;margin:-7px;border-radius:50%;background:var(--gold)"></div></div>
  <div id="qbInfo" style="font-size:15px">${en ? 'Getting your location...' : 'بجيب موقعك...'}</div><div id="qbSub" style="color:var(--mut);font-size:13px;margin-top:6px"></div><div id="qbWarn" style="color:#b45309;font-size:12.5px;margin-top:8px"></div>
  <p style="color:var(--mut);font-size:11.5px;margin-top:12px">${en ? 'Hold the phone flat. To calibrate, move it in a figure-8. Stay away from metal and magnets.' : 'امسك الموبايل أفقي. للمعايرة حرّكه على شكل رقم 8، وابعد عن المعادن والمغناطيس.'}</p></div>`);
  root.appendChild(card);
  const info = card.querySelector('#qbInfo'), sub = card.querySelector('#qbSub'), warn = card.querySelector('#qbWarn'), dial = card.querySelector('#qbDial'), needle = card.querySelector('#qbNeedle');
  let bearing = null, heading = null, gotSensor = false, aligned = false, accOk = true;
  const draw = () => { if (bearing == null) return; const h = heading == null ? 0 : heading; dial.style.transform = `rotate(${-h}deg)`; needle.style.transform = `rotate(${bearing}deg)`; if (heading != null) { const d = Math.abs(((bearing - heading + 540) % 360) - 180); const al = d < 3; if (al && !aligned && navigator.vibrate) navigator.vibrate(60); aligned = al; info.style.color = al ? '#0f6b4b' : ''; } };
  const onOri = e => { let h = null; if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; else if (e.alpha != null) h = (360 - e.alpha) % 360; if (h == null) return; gotSensor = true; heading = h; warn.textContent = ''; draw(); };
  const evn = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  window.addEventListener(evn, onOri, true); stopFns.push(() => window.removeEventListener(evn, onOri, true));
  const tm = setTimeout(() => { if (!gotSensor) warn.textContent = en ? 'No compass sensor data. The arrow shows the bearing from north only.' : 'مفيش قراءة من حساس البوصلة. السهم بيعرض الاتجاه من الشمال بس.'; }, 2500); stopFns.push(() => clearTimeout(tm));
  const apply = (lat, lon, acc, src) => { bearing = Qibla(new Coordinates(lat, lon)); const km = distKm({ lat, lon }, KAABA); info.textContent = `${bearing.toFixed(1)}° ${en ? 'from north' : 'من الشمال'}`; sub.textContent = `${en ? 'Distance to the Kaaba' : 'المسافة للكعبة'}: ${Math.round(km).toLocaleString(en ? 'en' : 'ar-EG')} ${en ? 'km' : 'كم'} · ${src}`; if (acc && acc > 100) warn.textContent = en ? 'Low location accuracy, direction may be off.' : 'دقة الموقع ضعيفة، الاتجاه ممكن يكون مش مظبوط.'; draw(); };
  (async () => {
    try {
      let pos; if (P.Geolocation) { await P.Geolocation.requestPermissions(); pos = await P.Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 }); } else pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: true, timeout: 15000 }));
      apply(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, en ? 'GPS' : 'الموقع الحالي');
    } catch {
      const u = S.user || {};
      if (u.lat != null) apply(u.lat, u.lon, 0, (en ? 'saved city: ' : 'المدينة المحفوظة: ') + (u.city || ''));
      else info.textContent = en ? 'Allow location access to find the Qibla anywhere.' : 'اسمح بالوصول للموقع عشان نحدد القبلة في أي مكان.';
    }
  })();
}

// ---------- data + date helpers
const dcache = {};
const loadD = async f => dcache[f] || (dcache[f] = await (await fetch('data/' + f)).json());
const pad = n => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNum = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
const cleanT = s => s.replace(/\(\(|\)\)/g, '').replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// ---------- tasbih (native, saved, with goals/log/stats)
const PRESETS = [['سبحان الله', 'Subhan Allah', 33], ['الحمد لله', 'Alhamdulillah', 33], ['الله أكبر', 'Allahu Akbar', 34], ['لا إله إلا الله', 'La ilaha illa Allah', 100], ['أستغفر الله', 'Astaghfirullah', 100], ['اللهم صل وسلم على نبينا محمد', 'Salawat on the Prophet', 100]];
const tbState = () => LS.get('tb', { cur: 0, list: PRESETS.map(p => ({ ar: p[0], en: p[1], goal: p[2] })), count: {}, vib: 1 });
export function tbLog() { return LS.get('tbLog', {}); }
export function tbToday() { const l = tbLog()[dayKey()]; return l ? Object.values(l).reduce((a, b) => a + b, 0) : 0; }
export function tasbihScreen(root, en, toast) {
  const st = tbState(); const save = () => LS.set('tb', st);
  const view = (mode) => {
    root.innerHTML = '';
    const it = st.list[st.cur] || st.list[0]; const key = it.ar; const c = st.count[key] || 0; const name = en ? it.en : it.ar;
    if (mode === 'stats') {
      const log = tbLog(); const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d); const v = log[k] ? Object.values(log[k]).reduce((a, b) => a + b, 0) : 0; days.push([k.slice(5), v]); }
      const mx = Math.max(1, ...days.map(x => x[1])); const week = days.reduce((a, b) => a + b[1], 0);
      const todayL = log[dayKey()] || {};
      const card = el(`<div class="msgc"><b>📊 ${en ? 'Tasbih statistics' : 'إحصائيات التسبيح'}</b><div style="display:flex;align-items:flex-end;gap:6px;height:110px;margin:14px 0 4px">${days.map(([k, v]) => `<div style="flex:1;text-align:center;font-size:10px"><div style="height:${Math.round(v / mx * 80)}px;background:linear-gradient(#d4af37,#0f6b4b);border-radius:5px 5px 0 0;min-height:2px"></div>${v}<br>${k}</div>`).join('')}</div><p>${en ? 'Last 7 days' : 'آخر 7 أيام'}: <b>${week}</b> · ${en ? 'Today' : 'النهارده'}: <b>${tbToday()}</b></p>${Object.keys(todayL).map(k => `<div style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding:6px 2px"><span>${esc(k)}</span><b>${todayL[k]}</b></div>`).join('')}<div style="margin-top:12px"><button class="btn gold" id="tbBack">${en ? 'Back' : 'رجوع'}</button></div></div>`);
      card.querySelector('#tbBack').onclick = () => view(); root.appendChild(card); return;
    }
    if (mode === 'manage') {
      const card = el(`<div class="msgc"><b>⚙ ${en ? 'My tasbih list' : 'قائمة التسبيحات'}</b><div id="tbL"></div><div style="margin-top:12px;display:flex;flex-direction:column;gap:8px"><input id="tbN" placeholder="${en ? 'New dhikr text' : 'نص التسبيحة الجديدة'}" style="padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit"><input id="tbG" type="number" inputmode="numeric" min="1" placeholder="${en ? 'Goal (e.g. 100)' : 'الهدف (مثلًا 100)'}" style="padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-family:inherit"><button class="btn gold" id="tbAdd">＋ ${en ? 'Add' : 'إضافة'}</button><label style="display:flex;justify-content:space-between;align-items:center"><span>${en ? 'Vibration' : 'اهتزاز'}</span><input type="checkbox" id="tbV" ${st.vib ? 'checked' : ''} style="width:22px;height:22px;accent-color:#0f6b4b"></label><button class="btn" id="tbBack">${en ? 'Back' : 'رجوع'}</button></div></div>`);
      const L = card.querySelector('#tbL');
      st.list.forEach((x, i) => { const r = el(`<div style="display:flex;align-items:center;gap:8px;padding:8px 2px;border-top:1px solid var(--line)"><span style="flex:1">${esc(en ? x.en : x.ar)} · ${x.goal}</span><button class="icon-btn small">✏️</button><button class="icon-btn small">🗑</button></div>`); const [eb, db] = r.querySelectorAll('button'); eb.onclick = () => { const g = parseInt(prompt(en ? 'New goal' : 'الهدف الجديد', x.goal), 10); if (g > 0) { x.goal = g; save(); view('manage'); } }; db.onclick = () => { if (st.list.length < 2) return toast(en ? 'Keep at least one' : 'لازم تفضل تسبيحة واحدة على الأقل'); if (!confirm(en ? 'Delete this dhikr?' : 'تمسح التسبيحة دي؟')) return; st.list.splice(i, 1); st.cur = 0; save(); view('manage'); }; L.appendChild(r); });
      card.querySelector('#tbAdd').onclick = () => { const n = card.querySelector('#tbN').value.trim(), g = parseInt(card.querySelector('#tbG').value, 10) || 100; if (!n) return toast(en ? 'Type the dhikr' : 'اكتب التسبيحة'); if (st.list.some(x => x.ar === n)) return toast(en ? 'Already exists' : 'موجودة بالفعل'); st.list.push({ ar: n, en: n, goal: g, custom: 1 }); st.cur = st.list.length - 1; save(); view(); };
      card.querySelector('#tbV').onchange = e => { st.vib = e.target.checked ? 1 : 0; save(); };
      card.querySelector('#tbBack').onclick = () => view(); root.appendChild(card); return;
    }
    const pct = Math.min(100, Math.round(c / it.goal * 100));
    const card = el(`<div class="msgc" style="text-align:center"><div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px" id="tbTabs"></div><div style="font-size:20px;margin:6px 0">${esc(name)}</div><button id="tbTap" style="width:210px;height:210px;border-radius:50%;border:4px solid var(--gold);background:linear-gradient(160deg,#0f6b4b,#0b4f3a);color:#fff;font-size:60px;font-family:inherit;box-shadow:var(--shadow);-webkit-tap-highlight-color:transparent">${c}</button><div style="margin:12px 0 4px;color:var(--mut)">${en ? 'Goal' : 'الهدف'}: ${it.goal} · ${pct}%</div><div style="height:8px;border-radius:6px;background:var(--line);overflow:hidden"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#d4af37,#0f6b4b)"></div></div><p style="color:var(--mut);font-size:13px">${en ? 'Today total' : 'إجمالي النهارده'}: <b>${tbToday()}</b></p><div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn" id="tbReset">↺ ${en ? 'Reset' : 'تصفير'}</button><button class="btn" id="tbSt">📊 ${en ? 'Stats' : 'إحصائيات'}</button><button class="btn" id="tbMg">⚙ ${en ? 'Manage' : 'إدارة'}</button></div></div>`);
    const tabs = card.querySelector('#tbTabs'); st.list.forEach((x, i) => { const b = el(`<button class="btn ${i === st.cur ? 'gold' : ''}" style="white-space:nowrap;padding:6px 12px">${esc(en ? x.en : x.ar)}</button>`); b.onclick = () => { st.cur = i; save(); view(); }; tabs.appendChild(b); });
    const tap = card.querySelector('#tbTap');
    tap.onclick = () => { st.count[key] = (st.count[key] || 0) + 1; const log = tbLog(); const t = dayKey(); (log[t] ||= {})[key] = (log[t][key] || 0) + 1; const ks = Object.keys(log).sort(); while (ks.length > 120) delete log[ks.shift()]; LS.set('tbLog', log); save(); const n = st.count[key]; tap.textContent = n; if (st.vib && navigator.vibrate) navigator.vibrate(n === it.goal ? [80, 60, 80] : 12); if (n === it.goal) toast(en ? 'Goal reached, may Allah accept' : 'وصلت للهدف، تقبل الله'); view(); };
    card.querySelector('#tbReset').onclick = () => { if (!confirm(en ? 'Reset this counter to 0?' : 'تصفّر العداد ده؟')) return; st.count[key] = 0; save(); view(); };
    card.querySelector('#tbSt').onclick = () => view('stats'); card.querySelector('#tbMg').onclick = () => view('manage');
    root.appendChild(card);
  };
  view();
}

// ---------- home dashboard (daily cards, reorder/hide, adhkar progress)
const DASH = ['date', 'progress', 'ayah', 'hadith', 'dhikr', 'tasbih'];
export async function renderDash(box, en, adhkarDone, go) {
  const prefs = LS.get('dash', { order: DASH, hide: [] }); const order = [...prefs.order.filter(k => DASH.includes(k)), ...DASH.filter(k => !prefs.order.includes(k))];
  const edit = box.dataset.edit === '1'; box.innerHTML = '';
  const now = new Date(); const lc = en ? 'en-GB' : 'ar-EG';
  const done = adhkarDone(); const SETN = { m: ['الصباح', 'Morning'], e: ['المساء', 'Evening'], s: ['النوم', 'Sleep'], a: ['بعد الصلاة', 'After prayer'], w: ['الاستيقاظ', 'Waking'] };
  const make = {
    date: async () => `<b>${now.toLocaleDateString(lc, { weekday: 'long' })}</b> · ${now.toLocaleDateString(lc, { day: 'numeric', month: 'long', year: 'numeric' })}`,
    progress: async () => `<b>${en ? 'Today\'s adhkar' : 'أذكار النهارده'}</b> ${done.length}/5<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">${Object.keys(SETN).map(k => `<span style="padding:4px 10px;border-radius:12px;font-size:12.5px;${done.includes(k) ? 'background:linear-gradient(160deg,#f0d27a,#d4af37);color:#12362b' : 'border:1px solid var(--line);color:var(--mut)'}">${done.includes(k) ? '✓ ' : ''}${SETN[k][en ? 1 : 0]}</span>`).join('')}</div>`,
    ayah: async () => { const Q = await loadD('quran.json'); let n = dayNum() * 7919 % 6236, s = 0; while (n >= Q[s][4].length) { n -= Q[s][4].length; s++; } return `<b>📖 ${en ? 'Verse of the day' : 'آية اليوم'}</b><div class="quran" style="font-size:19px;line-height:2;margin:8px 0">﴿${esc(Q[s][4][n].replace(/^\uFEFF/, ''))}﴾</div><span style="color:var(--mut);font-size:12.5px">${en ? Q[s][2] : Q[s][1]} : ${n + 1}</span>`; },
    hadith: async () => { const H = await loadD('hadith.json'); const i = dayNum() % H.length; return `<b>📜 ${en ? 'Hadith of the day' : 'حديث اليوم'}</b> <span style="color:var(--mut);font-size:12px">(${en ? 'Nawawi' : 'الأربعون النووية'} ${i + 1})</span><div style="margin-top:8px;font-size:14.5px;line-height:1.9">${esc(H[i].length > 420 ? H[i].slice(0, 420) + '…' : H[i])}</div>`; },
    dhikr: async () => { const D = await loadD('adhkar.json'); const pool = D['27'].items.filter(x => x.ar.length < 160 && x.ar.length > 15); const x = pool[dayNum() % pool.length]; return `<b>📿 ${en ? 'Dhikr of the day' : 'ذكر اليوم'}</b><div style="margin-top:8px;line-height:1.9" class="quran">${esc(cleanT(x.ar))}</div><span style="color:var(--mut);font-size:12.5px">${en ? 'Source: Hisn al-Muslim' : 'المصدر: حصن المسلم'}${x.n > 1 ? ' · ×' + x.n : ''}</span>`; },
    tasbih: async () => `<b>🔢 ${en ? 'Tasbih' : 'السبحة'}</b> · ${en ? 'today' : 'النهارده'}: <b>${tbToday()}</b>`,
  };
  const goT = { progress: 'adhkarmenu', ayah: 'q:menu', hadith: 'hd:menu', dhikr: 'adhkarmenu', tasbih: 'tb:open' };
  const bar = el(`<div style="display:flex;justify-content:flex-end"><button class="icon-btn small" style="color:var(--mut)" aria-label="edit">${edit ? '✔' : '⚙'}</button></div>`);
  bar.querySelector('button').onclick = () => { box.dataset.edit = edit ? '0' : '1'; renderDash(box, en, adhkarDone, go); };
  box.appendChild(bar);
  for (const k of order) {
    const hidden = prefs.hide.includes(k); if (hidden && !edit) continue;
    const c = el(`<div class="msgc" style="margin:8px 0;${hidden ? 'opacity:.45' : ''}"><div class="dc"></div></div>`);
    c.querySelector('.dc').innerHTML = await make[k]();
    if (goT[k] && !edit) { c.style.cursor = 'pointer'; c.onclick = () => go(goT[k]); }
    if (edit && k !== 'date') {
      const ctl = el(`<div style="display:flex;gap:8px;margin-top:8px"><button class="icon-btn small">▲</button><button class="icon-btn small">▼</button><button class="icon-btn small">${hidden ? '👁' : '🚫'}</button></div>`); const [u, d, h] = ctl.querySelectorAll('button');
      const mv = dlt => { const i = order.indexOf(k), j = i + dlt; if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; LS.set('dash', { order, hide: prefs.hide }); renderDash(box, en, adhkarDone, go); };
      u.onclick = e => { e.stopPropagation(); mv(-1); }; d.onclick = e => { e.stopPropagation(); mv(1); };
      h.onclick = e => { e.stopPropagation(); const hs = new Set(prefs.hide); hs.has(k) ? hs.delete(k) : hs.add(k); LS.set('dash', { order, hide: [...hs] }); renderDash(box, en, adhkarDone, go); };
      c.appendChild(ctl);
    }
    box.appendChild(c);
  }
}
