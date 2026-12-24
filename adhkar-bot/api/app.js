import crypto from 'node:crypto';
import { q, ensure, logErr, kvGet } from '../lib/db.js';
import { handleUpdate } from '../lib/bot.js';
import { als, APP_BASE, isAppUid } from '../lib/appctx.js';
import { getS } from '../lib/settings.js';
import { planUser } from '../lib/planner.js';
import { STR, PN } from '../lib/i18n.js';
import { fmt, ymd, addDays } from '../lib/time.js';
import { hijriStr } from '../lib/i18n.js';
import { dayTimings, adjusted } from '../lib/prayer.js';
import { periodicPool } from '../lib/adhkar.js';

const KEY = () => process.env.WEBHOOK_SECRET || 'dev';
const sign = uid => crypto.createHmac('sha256', KEY()).update('app:' + uid).digest('hex').slice(0, 40);
const plain = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function makeStore(extra = {}) {
  const out = []; let n = 0;
  return {
    out, ...extra,
    handle(method, b) {
      const { chat_id, ...rest } = b;
      if (method === 'sendMessage') { out.push({ t: 'msg', ...rest }); return { message_id: ++n }; }
      if (method === 'editMessageText') { out.push({ t: 'edit', ...rest }); return { message_id: b.message_id }; }
      if (method === 'sendAudio' || method === 'sendVoice') { out.push({ t: 'audio', url: b.audio || b.voice, title: b.title, performer: b.performer, caption: b.caption }); return { message_id: ++n }; }
      if (method === 'sendPhoto') { out.push({ t: 'photo', url: b.photo, text: b.caption, parse_mode: b.parse_mode, reply_markup: b.reply_markup }); return { message_id: ++n }; }
      if (method === 'getFile') return { file_path: 'app/voice' };
      return true;
    },
  };
}
const cleanKb = rm => rm && (rm.inline_keyboard ? { inline: rm.inline_keyboard } : rm.keyboard ? { reply: rm.keyboard.map(r => r.map(b => ({ text: b.text, loc: !!b.request_location }))) } : null);
const pack = ev => ({ t: ev.t, text: ev.text, url: ev.url, title: ev.title, performer: ev.performer, caption: ev.caption, kb: cleanKb(ev.reply_markup), mid: ev.message_id });

async function notifs(u) {
  const s = getS(u), lang = u.lang, t = STR[lang]; const nowS = Math.floor(Date.now() / 1000);
  const rows = await q('SELECT kind,arg,day,fire_at FROM reminders WHERE uid=? AND fire_at>? AND fire_at<? ORDER BY fire_at LIMIT 200', [u.id, nowS, nowS + 8 * 86400]);
  const pool = await periodicPool(); const out = []; const cache = {};
  for (const r of rows) {
    let title = '', body = '', go = 'home';
    if (r.kind === 'pa' || r.kind === 'pb') {
      const raw = (cache[r.day] ||= await dayTimings(u, s, r.day)); const tm = adjusted(raw.t, s)[r.arg]; const name = PN[lang][r.arg];
      if (r.kind === 'pb') { title = lang === 'ar' ? `⏳ باقي ${s.before} دقيقة على صلاة ${name}` : `⏳ ${s.before} min until ${name}`; body = fmt(tm, u.tz, lang); }
      else { title = `🕌 ${t.itsTime} ${name}`; body = `${u.city || ''} ${fmt(tm, u.tz, lang)}`.trim(); go = 'times'; }
    } else if (r.kind === 'sr') { title = plain(t.sunriseMsg); }
    else if (r.kind === 'ad') { title = plain({ m: t.morningMsg, e: t.eveningMsg, s: t.sleepMsg }[r.arg]); go = `ad:${r.arg}:0:0`; }
    else if (r.kind === 'kahf') { title = plain(t.kahfMsg); body = plain(t.salawat); go = 'q:sp:18'; }
    else if (r.kind === 'jum') { title = plain(t.jumuahMsg); }
    else if (r.kind === 'fast') { title = '🌙 ' + plain(t[r.arg]); }
    else if (r.kind === 'per') { const i = (Number(r.day.replace(/-/g, '')) * 7 + Number(r.arg.replace(':', ''))) % pool.length; const d = pool[i]; title = lang === 'ar' ? '📿 ذكر' : '📿 Dhikr'; body = (lang === 'en' ? d.en : d.ar) + (d.n > 1 ? ` ×${d.n}` : ''); go = 'tb:open'; }
    else if (r.kind === 'wd') { title = lang === 'ar' ? '📆 وردك اليومي' : '📆 Your daily wird'; go = 'wd:menu'; }
    else if (r.kind === 'vs') { title = lang === 'ar' ? '📖 آية اليوم' : '📖 Verse of the day'; }
    else continue;
    out.push({ id: Number(String(r.fire_at).slice(-8)) % 2000000000 + out.length, at: r.fire_at * 1000, title: title.slice(0, 120), body: body.slice(0, 300), go });
  }
  return out;
}

async function ensureAppUser(uid, lang, name) {
  const r = await q('SELECT * FROM users WHERE id=?', [uid]);
  if (!r.length) await q('INSERT INTO users(id,lang,name,created,last_seen,s) VALUES(?,?,?,?,?,?)', [uid, lang === 'en' ? 'en' : 'ar', name || 'app', Date.now(), Date.now(), '{}']);
  else await q('UPDATE users SET last_seen=?, active=1 WHERE id=?', [Date.now(), uid]);
  return (await q('SELECT * FROM users WHERE id=?', [uid]))[0];
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Headers', 'content-type'); res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(200).json({ ok: true, app: 'adhkar' });
  const b = req.body || {};
  try {
    await ensure();
    if (b.op === 'version') { const u = JSON.parse(await kvGet('app_update', '{}')); return res.json({ ok: true, code: Number(u.code) || 0, name: u.name || '', notes: String(u.notes || '').slice(0, 1500), url: /^https:\/\//.test(u.url || '') ? u.url : '' }); }
    if (b.op === 'register') {
      const uid = APP_BASE + crypto.randomInt(1, 2 ** 40);
      await ensureAppUser(uid, b.lang, 'app');
      return res.json({ ok: true, uid, token: sign(uid) });
    }
    if (b.op === 'link') {
      const h = crypto.createHash('sha256').update(String(b.code || '').trim().toUpperCase()).digest('hex'); const r = await q('SELECT uid,exp FROM link_codes WHERE h=?', [h]);
      await q('DELETE FROM link_codes WHERE h=? OR exp<?', [h, Date.now()]);
      if (!r.length || r[0].exp < Date.now()) return res.json({ ok: false, error: 'bad_code' });
      return res.json({ ok: true, uid: Number(r[0].uid), token: sign(Number(r[0].uid)) });
    }
    const uid = Number(b.uid);
    if (!isAppUid(uid) || b.token !== sign(uid)) return res.status(401).json({ ok: false, error: 'auth' });
    const u = await ensureAppUser(uid, b.lang, 'app');
    const from = { id: uid, first_name: 'app', language_code: u.lang };
    const st = makeStore();
    if (u.disabled) return res.status(403).json({ ok: false, error: 'disabled' });
    if (b.op === 'backup_put') { const d = String(b.data || ''); if (d.length > 900000) return res.json({ ok: false, error: 'too_big' }); await q('INSERT INTO app_backup(uid,data,updated) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET data=excluded.data, updated=excluded.updated', [uid, d, Date.now()]); return res.json({ ok: true, updated: Date.now() }); }
    if (b.op === 'backup_get') { const r = await q('SELECT data,updated FROM app_backup WHERE uid=?', [uid]); return res.json({ ok: true, data: r.length ? r[0].data : null, updated: r.length ? r[0].updated : null }); }
    if (b.op === 'link_code') { const code = crypto.randomBytes(5).toString('hex').toUpperCase(); const h = crypto.createHash('sha256').update(code).digest('hex'); await q('INSERT INTO link_codes(h,uid,exp) VALUES(?,?,?)', [h, uid, Date.now() + 15 * 60000]); return res.json({ ok: true, code, minutes: 15 }); }
    if (b.op === 'report') { const text = String(b.text || '').slice(0, 1000).trim(); if (!text) return res.json({ ok: false, error: 'empty' }); const n = (await q('SELECT COUNT(*) c FROM reports WHERE uid=? AND created>?', [uid, Date.now() - 3600000]))[0].c; if (n >= 5) return res.json({ ok: false, error: 'rate' }); await q('INSERT INTO reports(uid,kind,ref,text,created) VALUES(?,?,?,?,?)', [uid, String(b.kind || 'other').slice(0, 20), String(b.ref || '').slice(0, 60), text, Date.now()]); return res.json({ ok: true }); }
    if (b.op === 'delete_account') { for (const tb of ['prayer_log', 'tasbih', 'bookmarks', 'tj_progress', 'ai_usage', 'app_backup', 'link_codes']) await q(`DELETE FROM ${tb} WHERE uid=?`, [uid]).catch(() => {}); await q('DELETE FROM reminders WHERE uid=?', [uid]); await q('DELETE FROM reports WHERE uid=?', [uid]); await q('DELETE FROM users WHERE id=?', [uid]); return res.json({ ok: true }); }
    if (b.op === 'sync') {
      const { planUser: _ } = {}; const fresh = (await q('SELECT * FROM users WHERE id=?', [uid]))[0];
      if (fresh.lat != null) { await q('DELETE FROM reminders WHERE uid=? AND status=0 AND fire_at>?', [uid, Math.floor(Date.now() / 1000)]); await planUser(fresh, Date.now(), 7); }
      let days = [];
      if (fresh.lat != null) { const s = getS(fresh); const today = ymd(Date.now(), fresh.tz); for (let i = 0; i < 7; i++) { const day = addDays(today, i); const raw = await dayTimings(fresh, s, day); days.push({ day, t: adjusted(raw.t, s), hijri: raw.hijri }); } }
      return res.json({ ok: true, user: { lang: fresh.lang, city: fresh.city, tz: fresh.tz, hasLoc: fresh.lat != null, lat: fresh.lat, lon: fresh.lon, method: getS(fresh).method }, days, notifs: fresh.lat != null ? await notifs(fresh) : [] });
    }
    await als.run(st, async () => {
      if (b.op === 'msg') await handleUpdate({ message: { chat: { type: 'private', id: uid }, from, text: String(b.text || '').slice(0, 2000) } });
      else if (b.op === 'cb') await handleUpdate({ callback_query: { id: 'a', from, data: String(b.data || ''), message: { chat: { id: uid }, message_id: Number(b.mid) || 1, text: '' } } });
      else if (b.op === 'loc') await handleUpdate({ message: { chat: { type: 'private', id: uid }, from, location: { latitude: Number(b.lat), longitude: Number(b.lon) } } });
      else if (b.op === 'voice') { st.voice = Buffer.from(String(b.b64 || ''), 'base64'); st.mime = b.mime || 'audio/webm'; if (st.voice.length > 6e6) throw new Error('big'); await handleUpdate({ message: { chat: { type: 'private', id: uid }, from, voice: { file_id: 'app' } } }); }
    });
    return res.json({ ok: true, events: st.out.map(pack) });
  } catch (e) { console.error('app', e.message); await logErr('app:' + (b.op || ''), e.message); return res.status(200).json({ ok: false, error: e.message }); }
}
