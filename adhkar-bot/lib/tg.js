import { als } from './appctx.js';
const API = () => `https://api.telegram.org/bot${process.env.BOT_TOKEN}`;
export class Blocked extends Error {}
export async function call(method, body = {}, retry = 2) {
  const st = als.getStore(); if (st) return st.handle(method, body);
  const r = await fetch(`${API()}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (j.ok) return j.result;
  if (j.error_code === 429 && retry > 0) { await new Promise(s => setTimeout(s, (j.parameters?.retry_after || 1) * 1000 + 100)); return call(method, body, retry - 1); }
  if (j.error_code === 403 || (j.error_code === 400 && /chat not found|user is deactivated/i.test(j.description || ''))) throw new Blocked(j.description);
  if (j.description && /message is not modified/i.test(j.description)) return null;
  throw new Error(`${method}: ${j.description || r.status}`);
}
export const send = (chat_id, text, kb, extra = {}) => call('sendMessage', { chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(kb ? { reply_markup: kb } : {}), ...extra });
export const edit = (chat_id, message_id, text, kb) => call('editMessageText', { chat_id, message_id, text, parse_mode: 'HTML', disable_web_page_preview: true, ...(kb ? { reply_markup: kb } : {}) });
export const answer = (id, text = '', alert = false) => call('answerCallbackQuery', { callback_query_id: id, text, show_alert: alert }).catch(() => {});
export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const ikb = rows => ({ inline_keyboard: rows.map(r => r.map(([text, data, url]) => url ? { text, url } : { text, callback_data: data })) });
