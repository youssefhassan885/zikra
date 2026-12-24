process.env.BOT_TOKEN='x';
const {ensure}=await import('./lib/db.js'); await ensure(); const L=await import('./lib/learn.js'); const Q=await import('./lib/quran.js');
const a=await Q.absOf(2,3); const [x]=await L.mutView({id:1,lang:'ar'},a); console.log(x.slice(0,700));
