import { ensure } from '../lib/db.js';
import { handleUpdate } from '../lib/bot.js';
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  if (process.env.WEBHOOK_SECRET && req.headers['x-telegram-bot-api-secret-token'] !== process.env.WEBHOOK_SECRET) return res.status(401).send('no');
  try { await ensure(); await handleUpdate(req.body); } catch (e) { console.error('update', e.message); }
  res.status(200).send('ok');
}
