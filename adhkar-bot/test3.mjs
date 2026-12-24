process.env.BOT_TOKEN='x';
const {ensure,q}=await import('./lib/db.js'); await ensure();
const L=await import('./lib/learn.js'); const u={id:7,lang:'ar'};
console.time('ai'); try{console.log(await L.askAI(u,'اشرح لي آية الكرسي 2:255'))}catch(e){console.log('ERR',e.message)} console.timeEnd('ai');
try{console.log(await L.askAI(u,'هل يجوز إخراج الزكاة لأخي؟ 2:177'))}catch(e){console.log('ERR',e.message)}
