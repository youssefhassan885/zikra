process.env.BOT_TOKEN='x';
const real=globalThis.fetch;
globalThis.fetch=async(u,o)=>{u=String(u); if(u.includes('api.telegram.org/bot')) return new Response(JSON.stringify({ok:true,result:{file_path:'v.mp3'}})); if(u.includes('api.telegram.org/file')) return real('https://cdn.islamic.network/quran/audio/128/ar.alafasy/6222.mp3'); return real(u,o)};
const {ensure}=await import('./lib/db.js'); await ensure(); const L=await import('./lib/learn.js'); const Q=await import('./lib/quran.js');
const a=await Q.absOf(112,1); console.log('abs',a);
console.log(await L.recitationCheck({id:7,lang:'ar'},'f',a,a));
console.log('--- target 112:1-2 but only ayah1 recited');
console.log(await L.recitationCheck({id:7,lang:'ar'},'f',a,a+1));
