import { q, kvGet } from './db.js';
import { send, ikb, esc, Blocked } from './tg.js';
import { STR, PN, hijriStr } from './i18n.js';
import { getS } from './settings.js';
import { dayTimings, adjusted, hijriShift } from './prayer.js';
import { card, periodicPool, PRAYER_VERSE, setInfo } from './adhkar.js';
import { fmt, ymd } from './time.js';
import { wirdMessage, verseOfDay } from './misc.js';

export const footer = async () => (await kvGet('footer_on', '0')) === '1' ? '\n\n' + esc(await kvGet('footer_text', '')) : '';
export const adhkarKb = (k, idx, c, lang, total, n) => {
  const t = STR[lang]; const row = [];
  const counter = n > 1 ? [[`📿 ${c}/${n}`, `ad:${k}:${idx}:${c + 1}`]] : [[`✅ ${t.doneBtn}`, `ad:${k}:${idx + 1}:0`]];
  const nav = [];
  if (idx > 0) nav.push([t.prev, `ad:${k}:${idx - 1}:0`]);
  nav.push([`${idx + 1}/${total}`, 'noop']);
  nav.push([t.nextB, `ad:${k}:${idx + 1}:0`]);
  return ikb([counter, nav, [[t.home, 'home']]]);
};
export async function sendAdhkarStart(u, k, intro) {
  const lang = u.lang; const c = card(k, 0, lang);
  return send(u.id, `${intro}\n\n${c.text}`, adhkarKb(k, 0, 0, lang, c.total, c.n));
}
// returns after sending; throws Blocked when user blocked the bot
export async function deliver(u, r) {
  const lang = u.lang, t = STR[lang], s = getS(u);
  if (r.kind === 'pa' || r.kind === 'pb') {
    const raw = await dayTimings(u, s, r.day); const tm = adjusted(raw.t, s)[r.arg]; const name = PN[lang][r.arg];
    if (r.kind === 'pb') return send(u.id, lang === 'ar' ? `⏳ باقي ${s.before} دقيقة على صلاة <b>${name}</b> (${fmt(tm, u.tz, lang)})` : `⏳ ${s.before} min until <b>${name}</b> (${fmt(tm, u.tz, lang)})`);
    const kb = ikb([[[t.prayedBtn, `pr:${r.arg}:${r.day}`], [t.snooze, `sn:${r.arg}`]], ...(s.after ? [[[t.afterBtn, 'ad:a:0:0']]] : [])]);
    return send(u.id, `🕌 ${t.itsTime} <b>${name}</b>${lang === 'ar' ? '' : ''} (${esc(u.city || '')} ${fmt(tm, u.tz, lang)})\n\n${PRAYER_VERSE[lang]}`, kb);
  }
  if (r.kind === 'sn') return send(u.id, `🕌 ${t.itsTime} <b>${PN[lang][r.arg.split('@')[0]]}</b> ⏰`, ikb([[[t.prayedBtn, `pr:${r.arg.split('@')[0]}:${r.day}`]]]));
  if (r.kind === 'sr') return send(u.id, t.sunriseMsg);
  if (r.kind === 'ad') return sendAdhkarStart(u, r.arg, { m: t.morningMsg, e: t.eveningMsg, s: t.sleepMsg }[r.arg]);
  if (r.kind === 'kahf') return send(u.id, `${t.kahfMsg}\n\n${t.salawat}`);
  if (r.kind === 'jum') return send(u.id, t.jumuahMsg);
  if (r.kind === 'fast') return send(u.id, `🌙 ${t[r.arg]}`);
  if (r.kind === 'per') {
    const pool = await periodicPool(); const i = (Number(r.day.replace(/-/g, '')) * 7 + Number(r.arg.replace(':', ''))) % pool.length;
    const d = pool[i]; const txt = lang === 'en' ? d.en : d.ar;
    return send(u.id, `📿 ${esc(txt)}${d.n > 1 ? `\n\n×${d.n}` : ''}${await footer()}`, ikb([[[t.tasbihOpen, 'tb:open'], [t.periodicOff, 'per:off']]]));
  }
  if (r.kind === 'wd') { const [x, k] = await wirdMessage(u); return send(u.id, x, k); }
  if (r.kind === 'vs') { const [x, k] = await verseOfDay(u); return send(u.id, x, k); }
  if (r.kind === 'bc') { const b = (await q('SELECT text FROM bcast WHERE id=?', [Number(r.arg)]))[0]; if (b) return send(u.id, b.text); }
}
