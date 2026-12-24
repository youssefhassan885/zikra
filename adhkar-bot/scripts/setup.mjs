// Run ONLY at deploy time, with explicit go-ahead: sets webhook, commands, description, profile photo.
// Env: BOT_TOKEN, WEBHOOK_SECRET, APP_URL (https://<project>.vercel.app), AVATAR (path)
import { readFileSync } from 'node:fs';
const T = process.env.BOT_TOKEN, API = `https://api.telegram.org/bot${T}`;
const call = async (m, b) => { const r = await (await fetch(`${API}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json(); console.log(m, r.ok ? 'ok' : r.description); return r; };
await call('setWebhook', { url: `${process.env.APP_URL}/api/webhook`, secret_token: process.env.WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
const cmds = [['start', 'البداية'], ['contact', 'تواصل مع المطور'], ['times', 'مواقيت الصلاة'], ['adhkar', 'الأذكار'], ['quran', 'المصحف'], ['ask', 'اسأل المساعد'], ['tasbih', 'السبحة'], ['qibla', 'القبلة'], ['stats', 'إنجازك'], ['settings', 'الإعدادات'], ['lang', 'اللغة / Language'], ['help', 'المساعدة']];
await call('setMyCommands', { commands: cmds.map(([command, description]) => ({ command, description })) });
await call('setMyName', { name: 'الأذكار' });
await call('setMyDescription', { description: 'السلام عليكم 🌙\nمواقيت الصلاة بدقة حسب مدينتك، وتنبيهات الأذان، وأذكار الصباح والمساء وبعد الصلاة.\n📖 مصحف كامل بالتفسير والاستماع، 🔁 متشابهات، 🎓 تجويد، 📜 أحاديث، 🔢 سبحة.\nاضغط Start وحدد مدينتك.' });
await call('setMyShortDescription', { short_description: 'مواقيت الصلاة + أذكار + مصحف وتفسير، بتنبيهات في وقتها 🕌' });
if (process.env.AVATAR) {
  const fd = new FormData(); fd.append('photo', JSON.stringify({ type: 'static', photo: 'attach://p' })); fd.append('p', new Blob([readFileSync(process.env.AVATAR)]), 'avatar.png');
  console.log('setMyProfilePhoto', (await (await fetch(`${API}/setMyProfilePhoto`, { method: 'POST', body: fd })).json()).ok);
}
