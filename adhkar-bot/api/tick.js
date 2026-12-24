import { tick } from '../lib/tick.js';
export default async function handler(req, res) {
  const ok = process.env.CRON_SECRET && (req.headers.authorization === `Bearer ${process.env.CRON_SECRET}` || req.query.key === process.env.CRON_SECRET);
  if (!ok) return res.status(401).send('no');
  try { res.status(200).json(await tick()); } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
}
