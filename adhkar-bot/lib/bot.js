import { q, kvGet, kvSet } from './db.js';
import { send, edit, answer, ikb, esc, call } from './tg.js';
import { STR, PN, DAYS, hijriStr } from './i18n.js';
import { METHODS, PRAYERS, defaultMethod, dayTimings, adjusted, hijriShift, qibla, geocode, tzFor } from './prayer.js';
import { getS, saveS, getUser } from './settings.js';
import { replan } from './planner.js';
import { card, setInfo, items } from './adhkar.js';
import { adhkarKb } from './deliver.js';
import { fmt, ymd, addDays, weekday } from './time.js';
import * as Q from './quran.js';
import * as L from './learn.js';
import * as TJ from './tajweed.js';
import * as M from './misc.js';
import { makeMagic } from '../api/admin.js';
import { contactView, CONTACT_RE, CONTACT_PHOTO } from './contact.js';
const sendContact = async u => { const [x, k] = contactView(u.lang); try { return await call('sendPhoto', { chat_id: u.id, photo: CONTACT_PHOTO, caption: x, parse_mode: 'HTML', reply_markup: k }); } catch (e) { if (e.name === 'Blocked' || e instanceof Error && /Blocked/.test(e.constructor.name)) throw e; return send(u.id, x, k); } };

const ADMIN = () => Number(process.env.ADMIN_ID || 0);
const mName = (id, lang) => { const m = METHODS.find(x => x[0] === id) || METHODS[0]; return lang === 'en' ? m[2] : m[1]; };

async function ensureUser(from) {
  let u = await getUser(from.id);
  if (!u) { await q('INSERT INTO users(id,lang,name,created,last_seen,s) VALUES(?,?,?,?,?,?)', [from.id, (from.language_code || '').startsWith('ar') ? 'ar' : (from.language_code ? 'en' : 'ar'), from.first_name || '', Date.now(), Date.now(), '{}']); u = await getUser(from.id); }
  else await q('UPDATE users SET last_seen=?, active=1 WHERE id=?', [Date.now(), u.id]);
  return u;
}
const homeKb = lang => { const t = STR[lang], ar = lang === 'ar'; return ikb([
  [[t.menuTimes, 'times'], [t.menuAdhkar, 'adhkarmenu']],
  [[ar ? '📖 المصحف' : '📖 Mushaf', 'q:menu'], [ar ? '🎧 القرآن صوتًا' : '🎧 Audio', 'q:rec']],
  [[ar ? '🎓 التجويد' : '🎓 Tajweed', 'tj:menu'], [ar ? '🎙 سمّع' : '🎙 Recite', 'rc:ask']],
  [[ar ? '🤖 اسأل المساعد' : '🤖 AI assistant', 'ai:ask'], [ar ? '📜 أحاديث' : '📜 Hadith', 'hd:menu']],
  [[t.menuTasbih, 'tb:open'], [t.menuStats, 'stats']],
  [[t.menuQibla, 'qibla'], [ar ? '🌟 أسماء الله' : '🌟 Names', 'nm:0'], [ar ? '🧮 الزكاة' : '🧮 Zakat', 'zk:start']],
  [[ar ? '❓ فتاوى وأسئلة' : '❓ Fatwa links', 'links'], [ar ? '🤲 أدعية' : '🤲 Duas', 'adhkarmenu']],
  [[ar ? '📞 تواصل' : '📞 Contact', 'contact']],
  [[t.menuSet, 'set'], [t.menuLang, 'lang']]]); };
const locKb = lang => ({ keyboard: [[{ text: STR[lang].shareLoc, request_location: true }], [{ text: STR[lang].typeCity }]], resize_keyboard: true, one_time_keyboard: true });

// ---- views
async function timesView(u) {
  const lang = u.lang, t = STR[lang], s = getS(u); const day = ymd(Date.now(), u.tz);
  const raw = await dayTimings(u, s, day); const tm = adjusted(raw.t, s); const hj = hijriShift(raw.hijri, s.hadj);
  const now = Date.now(); let nextP = null;
  for (const p of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) if (tm[p] > now) { nextP = p; break; }
  let nxtT = tm[nextP];
  if (!nextP) { const r2 = await dayTimings(u, s, addDays(day, 1)); nextP = 'fajr'; nxtT = adjusted(r2.t, s).fajr; }
  const diff = Math.round((nxtT - now) / 60000); const hh = Math.floor(diff / 60), mm = diff % 60;
  const dur = lang === 'ar' ? `${hh ? hh + ' ساعة ' + (mm ? 'و ' : '') : ''}${mm ? mm + ' دقيقة' : ''}` : `${hh ? hh + 'h ' : ''}${mm}min`;
  const wd = DAYS[lang][weekday(day)];
  const line = p => `${p === nextP ? '▶️' : '▫️'} ${PN[lang][p]}: <b>${fmt(tm[p], u.tz, lang)}</b>`;
  const txt = `🕌 <b>${t.today}</b>\n📍 ${esc(u.city || '')} · ${wd}\n📅 ${hijriStr(hj, lang)}\n\n` + ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'].map(line).join('\n') + `\n\n⏳ ${t.next}: <b>${PN[lang][nextP]}</b> ${t.after} ${dur}\n🧮 ${mName(s.method, lang)}\n\n<i>${t.disclaimer}</i>`;
  return [txt, ikb([[[t.menuAdhkar, 'adhkarmenu'], [t.menuSet, 'set']], [[t.home, 'home']]])];
}
const toggle = (lang, on) => on ? STR[lang].toggleOn : STR[lang].toggleOff;
function settingsView(u, page = 'main') {
  const lang = u.lang, t = STR[lang], s = getS(u), L = (a, b) => lang === 'ar' ? a : b;
  const back = [[t.back, 'set']];
  if (page === 'main') return [`${t.settings}\n📍 ${esc(u.city || '-')} (${u.tz || '-'})\n🧮 ${mName(s.method, lang)}`, ikb([
    [[t.sPrayers, 'set:pr'], [t.sBefore, 'set:bf']], [[t.sMethod, 'set:me'], [t.sSchool, 'set:sc']], [[t.sAdhkar, 'set:ad'], [t.sPeriodic, 'set:pe']],
    [[t.sAdj, 'set:aj'], [t.sQuiet, 'set:qt']], [[t.sFriday, 'set:fr'], [t.sFast, 'set:fa']], [[t.sHijri, 'set:hj'], [t.sLoc, 'loc']], [[t.home, 'home']]])];
  if (page === 'pr') return [`${t.sPrayers}`, ikb([...PRAYERS.map(p => [[`${toggle(lang, s.pray[p])} ${PN[lang][p]}`, `tg:pray.${p}`]]), [[`${toggle(lang, s.sunrise)} ${PN[lang].sunrise}`, 'tg:sunrise']], [[`${toggle(lang, s.at)} ${t.onTime}`, 'tg:at']], back])];
  if (page === 'bf') return [`${t.sBefore}`, ikb([[...[0, 5, 10, 15, 30].map(m => [`${s.before === m ? '● ' : ''}${m ? m + ' ' + t.minutes : t.off}`, `sv:before:${m}`])], back[0] ? back : []])];
  if (page === 'me') return [`${t.sMethod}`, ikb([...METHODS.map(m => [[`${s.method === m[0] ? '● ' : ''}${lang === 'en' ? m[2] : m[1]}`, `sv:method:${m[0]}`]]), back])];
  if (page === 'sc') return [`${t.sSchool}`, ikb([[[`${s.school === 0 ? '● ' : ''}${t.school0}`, 'sv:school:0']], [[`${s.school === 1 ? '● ' : ''}${t.school1}`, 'sv:school:1']], back])];
  if (page === 'ad') return [`${t.sAdhkar}`, ikb([
    [[`${toggle(lang, s.morning)} ${t.menuAdhkar} ${setInfo('m')[lang]}`, 'tg:morning']], [[`${toggle(lang, s.evening)} ${setInfo('e')[lang]}`, 'tg:evening']],
    [[`${toggle(lang, s.sleep)} ${setInfo('s')[lang]}`, 'tg:sleep']], [[`${toggle(lang, s.after)} ${t.afterBtn}`, 'tg:after']], [[`${toggle(lang, s.verse)} ${L('🌿 آية اليوم', '🌿 Verse of the day')} ${s.verse_time}`, 'tg:verse']], [[`${toggle(lang, s.wird)} ${L('📆 الورد اليومي', '📆 Daily wird')}`, 'wd:menu']], back])];
  if (page === 'pe') return [`${t.sPeriodic}`, ikb([[...[0, 1, 2, 3, 4, 6].map(h => [`${s.periodic === h ? '● ' : ''}${h ? t.every + ' ' + h + 'h' : t.off}`, `sv:periodic:${h}`])], back])];
  if (page === 'qt') return [`${t.sQuiet}\n${s.quiet_from} → ${s.quiet_to}\n<i>${t.quietTxt}</i>`, ikb([
    [['23:00→04:00', 'qv:23:00:04:00'], ['00:00→05:00', 'qv:00:00:05:00']], [['22:00→05:00', 'qv:22:00:05:00'], [t.off, 'qv:00:00:00:00']], back])];
  if (page === 'aj') return [`${t.sAdj}\n(±${t.minPlus})`, ikb([...PRAYERS.map(p => [[`− ${PN[lang][p]}: ${s.adj[p] > 0 ? '+' : ''}${s.adj[p]}`, `aj:${p}:-1`], ['+', `aj:${p}:1`]]), back])];
  if (page === 'fr') return [`${t.sFriday}`, ikb([[[`${toggle(lang, s.kahf)} ${L('سورة الكهف', 'Surah Al-Kahf')}`, 'tg:kahf']], [[`${toggle(lang, s.jumuah)} ${L('تذكير الجمعة', 'Jumuah reminder')}`, 'tg:jumuah']], back])];
  if (page === 'fa') return [`${t.sFast}`, ikb([[[`${toggle(lang, s.fast_mt)} ${L('الاثنين والخميس', 'Mon & Thu')}`, 'tg:fast_mt']], [[`${toggle(lang, s.fast_white)} ${L('الأيام البيض', 'White days')}`, 'tg:fast_white']], [[`${toggle(lang, s.fast_special)} ${L('عرفة وعاشوراء', 'Arafah & Ashura')}`, 'tg:fast_special']], back])];
  if (page === 'hj') return [`${t.sHijri}: ${s.hadj > 0 ? '+' : ''}${s.hadj}`, ikb([[['−1', 'sv:hadj:' + (s.hadj - 1)], ['0', 'sv:hadj:0'], ['+1', 'sv:hadj:' + (s.hadj + 1)]], back])];
}
function adhkarMenu(lang) {
  const t = STR[lang];
  return [t.adhkarMenu, ikb([[[`${setInfo('m').icon} ${setInfo('m')[lang]}`, 'ad:m:0:0'], [`${setInfo('e').icon} ${setInfo('e')[lang]}`, 'ad:e:0:0']], [[`${setInfo('s').icon} ${setInfo('s')[lang]}`, 'ad:s:0:0'], [`${setInfo('a').icon} ${setInfo('a')[lang]}`, 'ad:a:0:0']], [[`${setInfo('w').icon} ${setInfo('w')[lang]}`, 'ad:w:0:0']], [[t.home, 'home']]])];
}
async function statsView(u) {
  const lang = u.lang, t = STR[lang]; const today = ymd(Date.now(), u.tz);
  const rows = await q('SELECT day,COUNT(*) c FROM prayer_log WHERE uid=? AND day>=? GROUP BY day', [u.id, addDays(today, -60)]);
  const m = new Map(rows.map(r => [r.day, Number(r.c)]));
  const done = (await q('SELECT prayer FROM prayer_log WHERE uid=? AND day=?', [u.id, today])).map(r => r.prayer);
  let streak = 0; let d = today; if ((m.get(d) || 0) < 5) d = addDays(d, -1);
  while ((m.get(d) || 0) >= 5) { streak++; d = addDays(d, -1); }
  let week = 0; for (let i = 0; i < 7; i++) week += m.get(addDays(today, -i)) || 0;
  const tb = (await q('SELECT COALESCE((SELECT n FROM tasbih WHERE uid=? AND day=?),0) a, COALESCE((SELECT SUM(n) FROM tasbih WHERE uid=?),0) b', [u.id, today, u.id]))[0];
  const row = PRAYERS.map(p => `${done.includes(p) ? '✅' : '▫️'} ${PN[lang][p]}`).join('\n');
  return [`📊 <b>${t.stats}</b>\n\n${t.todayP}:\n${row}\n\n${t.week}: <b>${week}/35</b>\n🔥 ${t.streak}: <b>${streak}</b>\n📿 ${t.tasbihToday2}: <b>${tb.a}</b> · ${t.total}: <b>${tb.b}</b>`, ikb([[[t.home, 'home']]])];
}
async function tasbihView(u, n = 0) {
  const lang = u.lang, t = STR[lang]; const today = ymd(Date.now(), u.tz);
  const tb = (await q('SELECT COALESCE((SELECT n FROM tasbih WHERE uid=? AND day=?),0) a, COALESCE((SELECT SUM(n) FROM tasbih WHERE uid=?),0) b', [u.id, today, u.id]))[0];
  return [`${t.tasbihTitle}\n\n<b>${n}</b>\n\n${t.tasbihToday}: ${tb.a} · ${t.tasbihTotal}: ${tb.b}`, ikb([[[`${t.tap} (${n})`, `tb:${n + 1}`]], [[t.reset, 'tb:0'], [t.home, 'home']]])];
}
function qiblaView(u) {
  const lang = u.lang, t = STR[lang], b = qibla(u.lat, u.lon);
  const dirs = lang === 'ar' ? ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'] : ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];
  return [`🧭 <b>${t.qiblaTxt}</b> (${esc(u.city || '')})\n\n<b>${b.toFixed(1)}°</b> ${t.deg}\n${dirs[Math.round(b / 45) % 8]}`, ikb([[[t.open, '', `https://www.google.com/maps/dir/?api=1&origin=${u.lat},${u.lon}&destination=21.4225,39.8262`]], [[t.home, 'home']]])];
}

// ---- location setup
async function setLocation(u, loc) {
  const s = getS(u); const meth = loc.cc ? defaultMethod(loc.cc) : s.method;
  const tz = loc.tz || (await tzFor(loc.lat, loc.lon)).tz;
  const s2 = { ...s, method: u.lat == null || loc.cc ? meth : s.method };
  await q('UPDATE users SET lat=?, lon=?, tz=?, city=?, country=?, state=NULL, s=? WHERE id=?', [loc.lat, loc.lon, tz, loc.city || null, loc.country || null, JSON.stringify(s2), u.id]);
  const nu = await getUser(u.id); await replan(nu); return nu;
}
async function afterLoc(u) {
  const [txt, kb] = await timesView(u); const t = STR[u.lang];
  await send(u.id, `${t.done} ${t.locSaved}: ${esc(u.city || '')}`, { remove_keyboard: true });
  await send(u.id, txt, ikb([[[t.menuSet, 'set'], [t.menuAdhkar, 'adhkarmenu']], [[t.home, 'home']]]));
}

// ---- admin
async function adminHome(u, mid) {
  const [a, b] = [(await q('SELECT COUNT(*) c FROM users WHERE active=1'))[0].c, (await q('SELECT COUNT(*) c FROM users'))[0].c];
  const on = (await kvGet('footer_on', '0')) === '1';
  const txt = `🛠 <b>Admin</b>\nUsers: ${a} active / ${b} total`;
  const kb = ikb([[['📊 Stats', 'adm:stats'], ['📢 Broadcast', 'adm:bc']], [[`Footer: ${on ? 'ON' : 'OFF'}`, 'adm:ft'], ['✏️ Footer text', 'adm:fte']], [['➕ Add dhikr', 'adm:add'], ['🗑 Custom dhikr', 'adm:list']], [['❤️ Health', 'adm:health']]]);
  return mid ? edit(u.id, mid, txt, kb) : send(u.id, txt, kb);
}
async function adminAction(u, d, mid) {
  const v = (txt, kb) => edit(u.id, mid, txt, kb || ikb([[['◀️', 'adm:home']]]));
  if (d === 'home') return adminHome(u, mid);
  if (d === 'stats') {
    const byC = await q("SELECT COALESCE(country,'-') c, COUNT(*) n FROM users WHERE active=1 GROUP BY 1 ORDER BY 2 DESC LIMIT 8");
    const byM = await q("SELECT json_extract(s,'$.method') m, COUNT(*) n FROM users WHERE active=1 GROUP BY 1 ORDER BY 2 DESC LIMIT 5");
    const n24 = (await q('SELECT COUNT(*) c FROM users WHERE last_seen>?', [Date.now() - 86400000]))[0].c;
    const pr = (await q('SELECT COUNT(*) c FROM reminders WHERE status=0'))[0].c;
    return v(`📊 Active last 24h: ${n24}\nPending reminders: ${pr}\n\nCountries:\n${byC.map(r => `${r.c}: ${r.n}`).join('\n')}\n\nMethods:\n${byM.map(r => `${r.m}: ${r.n}`).join('\n')}`);
  }
  if (d === 'health') { const lt = JSON.parse(await kvGet('last_tick', '{}')); return v(`Last tick: ${lt.at ? new Date(lt.at * 1000).toISOString() : 'never'}\nsent ${lt.sent ?? '-'}, failed ${lt.failed ?? '-'}, planned ${lt.planned ?? '-'}, skipped ${lt.skipped ?? '-'}`); }
  if (d === 'ft') { const on = (await kvGet('footer_on', '0')) === '1'; await kvSet('footer_on', on ? '0' : '1'); return adminHome(u, mid); }
  if (d === 'fte') { await q('UPDATE users SET state=? WHERE id=?', ['adm_footer', u.id]); return v('Send the new footer text now.'); }
  if (d === 'bc') { await q('UPDATE users SET state=? WHERE id=?', ['adm_bc', u.id]); return v('Send the broadcast message text now (HTML allowed). It goes to all active users after you confirm.'); }
  if (d === 'bcgo') { const text = await kvGet('bc_draft', ''); if (!text) return v('No draft.'); const id = (await q('INSERT INTO bcast(text,created) VALUES(?,?) RETURNING id', [text, Date.now()]))[0].id; const now = Math.floor(Date.now() / 1000); await q("INSERT OR IGNORE INTO reminders(uid,kind,arg,day,fire_at) SELECT id,'bc',?, 'bc', ? FROM users WHERE active=1", [String(id), now]); await kvSet('bc_draft', ''); return v('Queued. Delivered by the next ticks (about a minute).'); }
  if (d === 'add') { await q('UPDATE users SET state=? WHERE id=?', ['adm_add', u.id]); return v('Send the dhikr text (Arabic). Optionally add a line starting with EN: for English.'); }
  if (d === 'list') { const r = await q('SELECT id,ar FROM custom_dhikr WHERE active=1 LIMIT 20'); return v(r.length ? 'Tap to delete:' : 'No custom dhikr.', ikb([...r.map(x => [[`🗑 ${x.ar.slice(0, 40)}`, `adm:del:${x.id}`]]), [['◀️', 'adm:home']]])); }
  if (d.startsWith('del:')) { await q('UPDATE custom_dhikr SET active=0 WHERE id=?', [Number(d.slice(4))]); return adminAction(u, 'list', mid); }
}

// ---- main entry
export async function handleUpdate(upd) {
  if (upd.callback_query) return onCb(upd.callback_query);
  if (upd.message) return onMsg(upd.message);
}
async function onMsg(m) {
  if (m.chat.type !== 'private') return;
  const u = await ensureUser(m.from); const lang = u.lang, t = STR[lang];
  const text = (m.text || '').trim(); const cmd = text.startsWith('/') ? text.split(/[ @]/)[0].toLowerCase() : null;
  if (m.location) { const nu = await setLocation(u, { lat: m.location.latitude, lon: m.location.longitude }); return afterLoc(nu); }
  if (cmd === '/start') { await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); if (u.lat == null) { return send(u.id, t.welcome, locKb(lang)); } return send(u.id, `${t.welcome.split('\n')[0]}\n`, homeKb(lang)); }
  if (cmd === '/admin' && u.id === ADMIN()) return adminHome(u);
  if (cmd === '/adminweb') { const isA = u.id === ADMIN() || (await q('SELECT 1 x FROM admins WHERE tg_id=?', [u.id])).length; if (isA) { const t = await makeMagic(u.id); return send(u.id, `🛠 Admin dashboard (one-time link, valid 15 min):\nhttps://adhkar-bot-rose.vercel.app/admin/#t=${t}`); } }
  if (cmd === '/contact' || cmd === '/about') return sendContact(u);
  if (cmd === '/help') return send(u.id, t.helpTxt);
  if (cmd === '/lang') { const nl = lang === 'ar' ? 'en' : 'ar'; await q('UPDATE users SET lang=? WHERE id=?', [nl, u.id]); return send(u.id, STR[nl].saved, homeKb(nl)); }
  if (cmd === '/delete') { for (const tb of ['prayer_log', 'tasbih']) await q(`DELETE FROM ${tb} WHERE uid=?`, [u.id]); await q('DELETE FROM reminders WHERE uid=?', [u.id]); await q('DELETE FROM users WHERE id=?', [u.id]); return send(u.id, t.deleted, { remove_keyboard: true }); }
  if (cmd && ['/times', '/next', '/settings', '/adhkar', '/tasbih', '/qibla', '/stats'].includes(cmd)) {
    if (u.lat == null && cmd !== '/adhkar' && cmd !== '/tasbih') return send(u.id, t.needLoc, locKb(lang));
    if (cmd === '/times' || cmd === '/next') { const [x, k] = await timesView(u); return send(u.id, x, k); }
    if (cmd === '/settings') { const [x, k] = settingsView(u); return send(u.id, x, k); }
    if (cmd === '/adhkar') { const [x, k] = adhkarMenu(lang); return send(u.id, x, k); }
    if (cmd === '/tasbih') { const [x, k] = await tasbihView(u); return send(u.id, x, k); }
    if (cmd === '/qibla') { const [x, k] = qiblaView(u); return send(u.id, x, k); }
    if (cmd === '/stats') { const [x, k] = await statsView(u); return send(u.id, x, k); }
  }
  if (m.voice || m.audio) { if (u.state?.startsWith('rc:')) { const [, a, b] = u.state.split(':'); await call('sendChatAction', { chat_id: u.id, action: 'typing' }).catch(() => {}); try { const res = await L.recitationCheck(u, (m.voice || m.audio).file_id, +a, +b); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return send(u.id, res, ikb([[[lang === 'ar' ? '🔁 تسميع تاني' : '🔁 Again', 'rc:ask'], [t.home, 'home']]])); } catch (e) { console.error('rc', e.message); return send(u.id, lang === 'ar' ? 'معرفتش أحلل التسجيل دلوقتي. جرب تاني بعد شوية.' : 'Could not analyse the recording now.'); } } return send(u.id, lang === 'ar' ? 'لو عايز تسميع: اضغط 🎙 سمّع من القائمة وحدد الآية الأول.' : 'For recitation check tap 🎙 Recite first.', homeKb(lang)); }
  if (cmd === '/quran' || cmd === '/mushaf') { const [x, k] = Q.qMenu(lang); return send(u.id, x, k); }
  if (cmd === '/ask') return send(u.id, lang === 'ar' ? '🤖 اكتب سؤالك أو رقم آية (مثال 2:255) وأشرحلك من التفسير.' : '🤖 Send your question or an ayah number (e.g. 2:255).');
  if (cmd === '/ayah') { const r = Q.parseRef(text.split(' ').slice(1).join(' ')); if (!r) return send(u.id, '/ayah 2:255'); const [x, k] = await Q.ayahView(u, await Q.absOf(r.s, r.a)); return send(u.id, x, k); }
  if (cmd === '/hadith') { const [x, k] = M.hadithMenu(lang); return send(u.id, x, k); }
  // free text by state
  if (u.state === 'adm_footer' && u.id === ADMIN()) { await kvSet('footer_text', text); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return send(u.id, 'Footer updated.'); }
  if (u.state === 'adm_bc' && u.id === ADMIN()) { await kvSet('bc_draft', text); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return send(u.id, `Preview:\n\n${text}`, ikb([[['✅ Send to all', 'adm:bcgo'], ['✖️ Cancel', 'adm:home']]])); }
  if (u.state === 'adm_add' && u.id === ADMIN()) { const [ar, en] = text.split(/\nEN:\s*/i); await q('INSERT INTO custom_dhikr(ar,en) VALUES(?,?)', [ar.trim(), (en || '').trim() || null]); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return send(u.id, 'Added.'); }
  if (text === STR.ar.typeCity || text === STR.en.typeCity) { await q('UPDATE users SET state=? WHERE id=?', ['city', u.id]); return send(u.id, t.askCity, { remove_keyboard: true }); }
  if (u.state === 'city' || (u.lat == null && text && !cmd)) {
    const res = await geocode(text, lang);
    if (!res.length) return send(u.id, t.noCity);
    await q('UPDATE users SET state=NULL WHERE id=?', [u.id]);
    if (res.length === 1) { const nu = await setLocation(u, res[0]); return afterLoc(nu); }
    await kvSet('geo:' + u.id, JSON.stringify(res));
    return send(u.id, t.pickCity, ikb(res.map((r, i) => [[`${r.city}, ${r.admin ? r.admin + ', ' : ''}${r.country}`, `geo:${i}`]])));
  }
  if (u.state?.startsWith('qrg:')) { const r = Q.parseRange(text); if (!r) return send(u.id, lang === 'ar' ? 'اكتب رقمين بالشكل 5-12 (من آية لآية).' : 'Send a range like 5-12.'); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return Q.playRange(u, +u.state.split(':')[1], r[0], r[1], getS(u).rec || 'af'); }
  if (u.state?.startsWith('qgoto')) { await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); const r = Q.parseRef(text); if (r) { const abs = await Q.absOf(r.s, r.a); const [x, k] = await Q.ayahView(u, abs); return send(u.id, x, k); } const n = parseInt(text); if (n >= 1 && n <= 604) { const [x, k] = await Q.pageView(u, n); return send(u.id, x, k); } return send(u.id, lang === 'ar' ? 'اكتب رقم صفحة (1-604) أو آية بالشكل 2:255' : 'Send a page number (1-604) or an ayah like 2:255'); }
  if (u.state === 'qfind') { await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); const [x, k] = await Q.search(u, text, 0); return send(u.id, x, k); }
  if (u.state === 'msfind') { await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); const r = Q.parseRef(text); if (!r) return send(u.id, 'مثال: 2:255'); const [x, k] = await L.mutView(u, await Q.absOf(r.s, r.a)); return send(u.id, x, k); }
  if (u.state?.startsWith('rc_ref')) { const r = Q.parseRef(text); if (!r) return send(u.id, lang === 'ar' ? 'اكتب الآية بالشكل 1:1 أو مدى 1:1-7 (حتى 10 آيات)' : 'Send like 1:1 or a range 1:1-7 (max 10)'); const a = await Q.absOf(r.s, r.a); const b = r.to ? a + Math.min(9, r.to - r.a) : a; await q('UPDATE users SET state=? WHERE id=?', [`rc:${a}:${b}`, u.id]); return send(u.id, lang === 'ar' ? '🎙 تمام. ابعت دلوقتي تسجيل صوتي (Voice) لتلاوتك (أقل من دقيقتين).' : '🎙 Now send a voice note of your recitation (under 2 min).'); }
  if (u.state?.startsWith('zk:')) { const [, step, ...vals] = u.state.split(':'); const n = Number(text.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/,/g, '')); if (!isFinite(n) || n < 0) return send(u.id, 'اكتب رقم صحيح'); const i = M.ZK_STEPS.findIndex(x => x[0] === step); const nv = [...vals, n]; if (i + 1 < M.ZK_STEPS.length) { await q('UPDATE users SET state=? WHERE id=?', [`zk:${M.ZK_STEPS[i + 1][0]}:${nv.join(':')}`, u.id]); return send(u.id, M.ZK_STEPS[i + 1][1]); } await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); const v = { gp: nv[0], cash: nv[1], gold: nv[2], trade: nv[3], debt: nv[4] }; return send(u.id, M.zakatText(v, M.zakatCalc(v)), ikb([[['🏠', 'home']]])); }
  if (u.state?.startsWith('hdsec:')) { const col = u.state.split(':')[1]; await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); const n = parseInt(text); if (!(n > 0)) return send(u.id, 'اكتب رقم الباب'); try { const [x, k] = await M.hadithView(u, col, n, 0); return send(u.id, x, k); } catch { return send(u.id, 'الباب ده مش موجود. جرب رقم تاني.'); } }
  if (text.length <= 80 && CONTACT_RE.test(text)) return sendContact(u);
  if (u.lat != null || u.state === 'ai' || true) { // AI assistant for free text
    if (text.length < 3) return send(u.id, t.helpTxt, homeKb(lang));
    if (!(await L.aiLimit(u.id))) return send(u.id, lang === 'ar' ? 'وصلت للحد الأقصى من أسئلة المساعد في الساعة دي. جرب بعد شوية.' : 'AI assistant limit reached for this hour.');
    await call('sendChatAction', { chat_id: u.id, action: 'typing' }).catch(() => {});
    try { return send(u.id, await L.askAI(u, text), ikb([[[t.home, 'home']]])); } catch (e) { console.error('ai', e.message); return send(u.id, lang === 'ar' ? 'المساعد مشغول دلوقتي، جرب بعد شوية.' : 'The assistant is busy, try again shortly.', homeKb(lang)); }
  }
  return send(u.id, t.helpTxt, homeKb(lang));
}
async function onCb(cb) {
  const u = await ensureUser(cb.from); const lang = u.lang, t = STR[lang]; const d = cb.data || ''; const cid = cb.message.chat.id, mid = cb.message.message_id;
  const show = async (x, k) => { await edit(cid, mid, x, k); };
  if (d === 'noop') return answer(cb.id);
  if (d === 'home') { await answer(cb.id); return show(`🏠 ${t.menuSet.split(' ')[0]}`.length ? (lang === 'ar' ? '🌙 القائمة الرئيسية' : '🌙 Main menu') : '', homeKb(lang)); }
  if (d.startsWith('adm:') && u.id === ADMIN()) { await answer(cb.id); return adminAction(u, d.slice(4), mid); }
  if (d === 'lang') { const nl = lang === 'ar' ? 'en' : 'ar'; await q('UPDATE users SET lang=? WHERE id=?', [nl, u.id]); await answer(cb.id, STR[nl].saved); return show(nl === 'ar' ? '🌙 القائمة الرئيسية' : '🌙 Main menu', homeKb(nl)); }
  if (d === 'loc') { await answer(cb.id); await q('UPDATE users SET state=NULL WHERE id=?', [u.id]); return send(u.id, t.welcome, locKb(lang)); }
  if (d.startsWith('geo:')) { await answer(cb.id); const res = JSON.parse(await kvGet('geo:' + u.id, '[]')); const r = res[Number(d.slice(4))]; if (!r) return; const nu = await setLocation(u, r); return afterLoc(nu); }
  if (u.lat == null && !d.startsWith('ad:') && !d.startsWith('tb:')) { await answer(cb.id, t.needLoc, true); return; }
  if (d === 'times') { await answer(cb.id); const [x, k] = await timesView(u); return show(x, k); }
  if (d === 'stats') { await answer(cb.id); const [x, k] = await statsView(u); return show(x, k); }
  if (d === 'qibla') { await answer(cb.id); const [x, k] = qiblaView(u); return show(x, k); }
  if (d === 'adhkarmenu') { await answer(cb.id); const [x, k] = adhkarMenu(lang); return show(x, k); }
  if (d === 'set') { await answer(cb.id); const [x, k] = settingsView(u); return show(x, k); }
  if (d.startsWith('set:')) { await answer(cb.id); const [x, k] = settingsView(u, d.slice(4)); return show(x, k); }
  if (d.startsWith('ad:')) { // ad:<k>:<idx>:<c>
    const [, k, i, c] = d.split(':'); let idx = +i, cnt = +c; const list = items(k);
    if (cnt > 0 && idx < list.length) { const need = list[idx].n; if (cnt >= need) { idx++; cnt = 0; } }
    await answer(cb.id);
    if (idx >= list.length) return show(`${setInfo(k).icon} ${t.finished}`, ikb([[[t.home, 'home']]]));
    if (idx < 0) idx = 0;
    const cd = card(k, idx, lang); return show(cd.text, adhkarKb(k, idx, cnt, lang, cd.total, cd.n));
  }
  if (d === 'tb:open') { await answer(cb.id); const [x, k] = await tasbihView(u); return send(u.id, x, k); }
  if (d.startsWith('tb:')) {
    const n = Number(d.slice(3)); const today = ymd(Date.now(), u.tz || 'UTC');
    const prev = Number((cb.message.text.match(/\n\n(\d+)\n/) || [])[1] || 0);
    if (n > prev) await q('INSERT INTO tasbih(uid,day,n) VALUES(?,?,1) ON CONFLICT(uid,day) DO UPDATE SET n=n+1', [u.id, today]);
    await answer(cb.id, (n && n % 33 === 0) ? t.done2 : ''); const [x, k] = await tasbihView(u, n); return show(x, k);
  }
  if (d.startsWith('pr:')) { const [, p, day] = d.split(':'); const ex = await q('SELECT 1 FROM prayer_log WHERE uid=? AND day=? AND prayer=?', [u.id, day, p]);
    if (ex.length) { await q('DELETE FROM prayer_log WHERE uid=? AND day=? AND prayer=?', [u.id, day, p]); await answer(cb.id, t.unprayed); }
    else { await q('INSERT INTO prayer_log(uid,day,prayer) VALUES(?,?,?)', [u.id, day, p]); await answer(cb.id, t.prayedDone); } return; }
  if (d.startsWith('sn:')) { const p = d.slice(3); const day = ymd(Date.now(), u.tz); await q('INSERT OR IGNORE INTO reminders(uid,kind,arg,day,fire_at) VALUES(?,?,?,?,?)', [u.id, 'sn', `${p}@${Date.now()}`, day, Math.floor(Date.now() / 1000) + 600]); return answer(cb.id, '⏳ 10', false); }
  if (d === 'per:off') { const s = getS(u); s.periodic = 0; await saveS(u.id, s); await replan(await getUser(u.id)); return answer(cb.id, t.saved); }
  if (d.startsWith('q:')) { await answer(cb.id); const p = d.split(':'); const a = p[1]; const cur = getS(u).rec || 'af';
    if (a === 'menu') { const [x, k] = Q.qMenu(lang); return show(x, k); }
    if (a === 's') { const [x, k] = await Q.surahList(u, +p[2]); return show(x, k); }
    if (a === 'j') { const [x, k] = Q.juzList(lang); return show(x, k); }
    if (a === 'sp') { const [x, k] = await Q.pageView(u, await Q.pageOfSurah(+p[2])); return show(x, k); }
    if (a === 'jp') { const [x, k] = await Q.pageView(u, await Q.pageOfJuz(+p[2])); return show(x, k); }
    if (a === 'p') { const [x, k] = await Q.pageView(u, +p[2]); return show(x, k); }
    if (a === 'last') { const r = await q("SELECT page FROM bookmarks WHERE uid=? AND kind='last'", [u.id]); const [x, k] = await Q.pageView(u, r.length ? r[0].page : 1); return show(x, k); }
    if (a === 'ay') { const [x, k] = await Q.ayahView(u, +p[2]); return show(x, k); }
    if (a === 'tf') return Q.sendTafsir(u, +p[2], p[3]);
    if (a === 'au') { try { await Q.sendAyahAudio(u, +p[2], cur); } catch (e) { await send(u.id, lang === 'ar' ? 'مقدرتش أبعت الصوت دلوقتي.' : 'Audio unavailable.'); } return; }
    if (a === 'sa') { try { await Q.sendSurahAudio(u, +p[2], p[3] || cur); } catch { await send(u.id, 'تعذر إرسال الصوت'); } return; }
    if (a === 'bm') { const n = +p[2]; const ex = await q("SELECT 1 FROM bookmarks WHERE uid=? AND kind='bm' AND page=?", [u.id, n]); if (ex.length) await q("DELETE FROM bookmarks WHERE uid=? AND kind='bm' AND page=?", [u.id, n]); else await q("INSERT INTO bookmarks(uid,kind,page) VALUES(?,'bm',?)", [u.id, n]); const [x, k] = await Q.pageView(u, n); return show(x, k); }
    if (a === 'bms') { const [x, k] = await Q.bookmarks(u); return show(x, k); }
    if (a === 'goto') { await q('UPDATE users SET state=? WHERE id=?', ['qgoto', u.id]); return send(u.id, lang === 'ar' ? 'اكتب رقم الصفحة (1-604) أو الآية بالشكل 2:255' : 'Send a page (1-604) or an ayah like 2:255'); }
    if (a === 'find') { await q('UPDATE users SET state=? WHERE id=?', ['qfind', u.id]); return send(u.id, lang === 'ar' ? '🔍 اكتب كلمة أو جزء من آية للبحث:' : '🔍 Type a word to search:'); }
    if (a === 'rg') { const [x, k] = await Q.surahList(u, +p[2] || 0, 'rg'); return show(x, k); }
    if (a === 'rgp') { const sr = (await Q.surahs())[+p[2] - 1]; await q('UPDATE users SET state=? WHERE id=?', [`qrg:${+p[2]}`, u.id]); return send(u.id, lang === 'ar' ? `🎯 ${sr.name} (${sr.numberOfAyahs} آية)\nاكتب الآيات اللي عايز تسمعها: من كذا لكذا\nمثال: 5-12 أو 5 12 (أو رقم واحد لآية واحدة).\nالحد ${Q.RANGE_MAX} آية في المرة، وتقدر تكمل بعدها.` : `🎯 ${sr.englishName} (${sr.numberOfAyahs} ayahs)\nSend the range, e.g. 5-12 (max ${Q.RANGE_MAX} per go).`); }
    if (a === 'rgn') { return Q.playRange(u, +p[2], +p[3], +p[4], cur); }
    if (a === 'rec') { const [x, k] = Q.recMenu(lang, cur); return show(x, k); }
    if (a === 'rs') { const s = getS(u); s.rec = p[2]; await saveS(u.id, s); const [x, k] = Q.recMenu(lang, p[2]); return show(x, k); } return; }
  if (d.startsWith('wd:')) { await answer(cb.id); const p = d.split(':'); const s = getS(u);
    if (p[1] === 'menu') { const [x, k] = M.wirdMenu(u); return show(x, k); }
    if (p[1] === 't') s.wird = s.wird ? 0 : 1; if (p[1] === 'n') s.wird_pages = +p[2]; if (p[1] === 'h') s.wird_time = `${p[2]}:${p[3]}`;
    if (p[1] === 'done') { s.wird_pos = +p[2] >= 604 ? 1 : +p[2] + 1; await saveS(u.id, s); await send(u.id, lang === 'ar' ? 'تقبل الله منك 🤍' : 'May Allah accept 🤍'); return; }
    await saveS(u.id, s); const nu = await getUser(u.id); await replan(nu); const [x, k] = M.wirdMenu(nu); return show(x, k); }
  if (d.startsWith('ms:')) { await answer(cb.id); const p = d.split(':');
    if (p[1] === 'menu') { const [x, k] = L.mutMenu(lang); return show(x, k); }
    if (p[1] === 'find') { await q('UPDATE users SET state=? WHERE id=?', ['msfind', u.id]); return send(u.id, lang === 'ar' ? 'اكتب الآية بالشكل 2:255' : 'Send an ayah like 2:255'); }
    if (p[1] === 'of') { const [x, k] = await L.mutView(u, +p[2]); return send(u.id, x, k); }
    if (p[1] === 'quiz') { const [x, k] = await L.mutQuiz(u); return show(x, k); }
    if (p[1] === 'ans') { const ok = p[2] === p[3]; const dd = await Q.ayahByAbs(+p[3]); await send(u.id, `${ok ? '✅ صح!' : '❌ لأ.'} الآية في: <b>${esc(Q.ayahLabel(dd, lang))}</b>`, ikb([[[lang === 'ar' ? '🎯 سؤال تاني' : '🎯 Next', 'ms:quiz'], ['🔁', `ms:of:${p[3]}`]]])); return; } }
  if (d === 'rc:ask') { await answer(cb.id); await q('UPDATE users SET state=? WHERE id=?', ['rc_ref', u.id]); return send(u.id, lang === 'ar' ? '🎙 <b>التسميع</b>\nاكتب الآية أو المدى اللي هتسمّعه (مثال: 1:1-7 أو 112:1-4)، بعدها ابعت تسجيل صوتي.' : '🎙 Send the ayah range (e.g. 1:1-7), then a voice note.'); }
  if (d.startsWith('rc:')) { await answer(cb.id); await q('UPDATE users SET state=? WHERE id=?', [`rc:${d.slice(3)}:${d.slice(3)}`, u.id]); return send(u.id, lang === 'ar' ? '🎙 ابعت تسجيل صوتي لتلاوة الآية دي.' : '🎙 Send a voice note reciting this ayah.'); }
  if (d === 'ai:ask') { await answer(cb.id); return send(u.id, lang === 'ar' ? '🤖 اكتب سؤالك أو رقم آية (مثال 2:255) وأشرحلك من كتب التفسير.\n<i>مساعد آلي، مش مصدر فتوى.</i>' : '🤖 Send your question or an ayah number.'); }
  if (d.startsWith('tj:')) { await answer(cb.id); const p = d.split(':');
    if (p[1] === 'menu') { const [x, k] = await TJ.tjMenu(u); return show(x, k); }
    if (p[1] === 'l') { const [x, k] = await TJ.lessonView(+p[2]); return show(x, k); }
    if (p[1] === 'au') { const r = Q.parseRef(p[2] + ':' + p[3]); const abs = await Q.absOf(r.s, r.a); try { await Q.sendAyahAudio(u, abs, getS(u).rec || 'af'); } catch {} return; }
    if (p[1] === 'q') { const [x, k] = TJ.quizView(+p[2], +p[3], +p[4]); return show(x, k); }
    if (p[1] === 'a') { const i = +p[2], k = +p[3], ch = +p[4]; let sc = +p[5]; const ok = TJ.LESSONS[i].qz[k][2] === ch; if (ok) sc++; await answer(cb.id, ok ? '✅' : '❌ ' + TJ.LESSONS[i].qz[k][1][TJ.LESSONS[i].qz[k][2]], !ok);
      const [x, k2, pct] = TJ.quizView(i, k + 1, sc); if (pct != null) await q('INSERT INTO tj_progress(uid,lesson,best) VALUES(?,?,?) ON CONFLICT(uid,lesson) DO UPDATE SET best=MAX(best,excluded.best)', [u.id, i, pct]); return show(x, k2); } }
  if (d.startsWith('hd:')) { await answer(cb.id); const p = d.split(':');
    if (p[1] === 'menu') { const [x, k] = M.hadithMenu(lang); return show(x, k); }
    if (p[1] === 'day') { const [x, k] = await M.hadithDaily(u); return show(x, k); }
    if (p[1] === 'c') { const col = p[2]; if (col === 'nawawi' || col === 'qudsi') { const [x, k] = await M.hadithView(u, col, 0, 0); return show(x, k); } await q('UPDATE users SET state=? WHERE id=?', [`hdsec:${col}`, u.id]); return send(u.id, lang === 'ar' ? 'اكتب رقم الباب (مثال 1)' : 'Send the book number (e.g. 1)'); }
    if (p[1] === 'v') { const [x, k] = await M.hadithView(u, p[2], +p[3] || 0, +p[4]); return show(x, k); } }
  if (d.startsWith('nm:')) { await answer(cb.id); const [x, k] = await M.namesView(u, Math.max(0, Math.min(8, +d.slice(3)))); return show(x, k); }
  if (d === 'zk:start') { await answer(cb.id); await q('UPDATE users SET state=? WHERE id=?', [`zk:${M.ZK_STEPS[0][0]}`, u.id]); return send(u.id, '🧮 <b>حاسبة الزكاة</b>\n' + M.ZK_STEPS[0][1]); }
  if (d === 'contact') { await answer(cb.id); return sendContact(u); }
  if (d === 'links') { await answer(cb.id); return show('❓ <b>اسأل أهل العلم</b>\nللأحكام والفتاوى ارجع لجهات معتمدة:', ikb([...M.LINKS.map(([a, b]) => [[a, '', b]]), [[t.home, 'home']]])); }
  // settings mutations
  const s = getS(u); let page = null;
  if (d.startsWith('tg:')) { const key = d.slice(3); if (key.startsWith('pray.')) { const p = key.slice(5); s.pray[p] = s.pray[p] ? 0 : 1; page = 'pr'; } else { s[key] = s[key] ? 0 : 1; page = { sunrise: 'pr', at: 'pr', morning: 'ad', evening: 'ad', sleep: 'ad', after: 'ad', kahf: 'fr', jumuah: 'fr', fast_mt: 'fa', fast_white: 'fa', fast_special: 'fa', verse: 'ad' }[key]; } }
  else if (d.startsWith('sv:')) { const [, k, v] = d.split(':'); s[k] = Number(v); page = { before: 'bf', method: 'me', school: 'sc', periodic: 'pe', hadj: 'hj' }[k]; }
  else if (d.startsWith('qv:')) { const [, a, b, c, e] = d.split(':'); s.quiet_from = `${a}:${b}`; s.quiet_to = `${c}:${e}`; page = 'qt'; }
  else if (d.startsWith('aj:')) { const [, p, v] = d.split(':'); s.adj[p] = Math.max(-30, Math.min(30, s.adj[p] + Number(v))); page = 'aj'; }
  if (page) { await saveS(u.id, s); const nu = await getUser(u.id); await replan(nu); await answer(cb.id, t.saved); const [x, k] = settingsView(nu, page); return show(x, k); }
  return answer(cb.id);
}
