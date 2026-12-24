process.env.BOT_TOKEN='x'; process.env.ADMIN_ID='7';
const real=globalThis.fetch; const sent=[];
globalThis.fetch=async(u,o)=>{u=String(u); if(u.includes('api.telegram.org/bot')){const m=u.split('/').pop();sent.push([m,JSON.parse(o.body)]);return new Response(JSON.stringify({ok:true,result:{file_path:'v.mp3'}}))} if(u.includes('api.telegram.org/file')) return real('https://cdn.islamic.network/quran/audio/128/ar.alafasy/6222.mp3'); return real(u,o)};
const {ensure,q}=await import('./lib/db.js'); const {handleUpdate}=await import('./lib/bot.js'); await ensure();
const from={id:7,first_name:'T',language_code:'ar'};
await q("INSERT OR IGNORE INTO users(id,lang,lat,lon,tz,city,country,s,created) VALUES(7,'ar',30.06,31.25,'Africa/Cairo','القاهرة','مصر','{}',1)");
const cb=async d=>{sent.length=0;try{await handleUpdate({callback_query:{id:'1',from,data:d,message:{chat:{id:7},message_id:9,text:'x\n\n5\n'}}})}catch(e){console.log('ERR',d,e.message);return}
 const l=sent.filter(s=>!s[0].includes('answer')).at(-1); console.log('OK',d.padEnd(18),l?l[0]+': '+(l[1].text||l[1].audio||'').replace(/\n/g,' ').slice(0,90):'-')};
const msg=async t=>{sent.length=0;try{await handleUpdate({message:{chat:{type:'private',id:7},from,text:t}})}catch(e){console.log('ERR',t,e.message);return} const l=sent.at(-1); console.log('MSG',t.padEnd(14),l?(l[1].text||'').replace(/\n/g,' ').slice(0,100):'-')};
for(const d of ['home','times','stats','qibla','adhkarmenu','ad:s:0:0','ad:a:2:0','set','set:pr','set:me','set:ad','set:pe','set:aj','set:fa','tg:verse','sv:periodic:2','q:menu','q:s:0','q:s:4','q:j','q:sp:18','q:jp:30','q:p:293','q:ay:262','q:tf:262:ik','q:au:262','q:sa:112:su','q:bm:293','q:bms','q:last','q:rec','q:rs:su','wd:menu','wd:t','wd:n:5','wd:done:20','ms:menu','ms:of:262','ms:quiz','tj:menu','tj:l:0','tj:q:0:0:0','tj:a:0:0:0:0','tj:au:2:62','hd:menu','hd:day','hd:c:nawawi','hd:c:bukhari','hd:v:bukhari:1:3','nm:0','nm:8','links','zk:start','tb:open','tb:5','pr:fajr:2026-11-26','per:off','lang','lang'])await cb(d);
await q('UPDATE users SET state=NULL WHERE id=7'); await cb('contact'); await msg('/contact'); await msg('مين صاحب البوت'); await msg('who made this bot'); await msg('ما معنى الصراط المستقيم');
console.log(sent.at(-1)[1].text?.slice(0,60));
await msg('/contact'); console.log(sent.at(-1)[1].text.includes('+20')||sent.at(-1)[1].text.match(/عمر|سنة|2007/)?'LEAK':'no phone/age');
await cb('home');
