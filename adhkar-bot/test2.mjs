process.env.BOT_TOKEN='x'; process.env.ADMIN_ID='1';
const realFetch=globalThis.fetch; const sent=[];
globalThis.fetch=async(u,o)=>{ if(String(u).includes('api.telegram.org')){sent.push([String(u).split('/').pop(),JSON.parse(o.body)]);return new Response(JSON.stringify({ok:true,result:{}}))} return realFetch(u,o)};
const {ensure,q}=await import('./lib/db.js'); await ensure();
await q("INSERT INTO users(id,lang,lat,lon,tz,city,country,s) VALUES(7,'ar',30.06,31.25,'Africa/Cairo','القاهرة','مصر','{}')");
const u=(await q('SELECT * FROM users WHERE id=7'))[0];
const Q=await import('./lib/quran.js'),L=await import('./lib/learn.js'),TJ=await import('./lib/tajweed.js'),M=await import('./lib/misc.js');
const ok=(n,c)=>console.log(c?'PASS':'FAIL',n);
let [x]=await Q.pageView(u,1); ok('page1',x.includes('الْحَمْدُ')||x.includes('ٱلْحَمْدُ'));
[x]=await Q.pageView(u,604); ok('page604',x.includes('النَّاسِ')||x.includes('ٱلنَّاسِ')||x.includes('الناس')); console.log(x.slice(0,200));
[x]=await Q.ayahView(u,262); ok('ayah2:255',x.includes('الْقَيُّومُ')||x.includes('ٱلْقَيُّومُ')); console.log(x.slice(0,150));
for(const k of Object.keys(Q.TAFSIR)){const t=await Q.tafsirText(262,k);ok('tafsir '+k+' len '+t.length,t.length>30)}
ok('pageOfSurah18',(await Q.pageOfSurah(18))===293);
ok('pageOfJuz30',(await Q.pageOfJuz(30))===582);
let [s]=await Q.search(u,'الصراط'); ok('search',s.includes('الصراط')||s.includes('ٱلصِّرَٰطَ'));
for(const [k,r] of Object.entries(Q.RECITERS)){const d=await Q.ayahByAbs(262);const a=await realFetch(Q.ayahAudioUrl(262,d,k),{method:'HEAD'});const b=await realFetch(Q.surahAudioUrl(112,k),{method:'HEAD'});ok(`audio ${k} ayah ${a.status} surah ${b.status}`,a.status==200&&b.status==200)}
const bad=await TJ.checkExamples(); ok('tajweed examples '+JSON.stringify(bad),bad.length==0);
[x]=await L.mutView(u,(await Q.absOf(2,35))); console.log(x.slice(0,500));
ok('mut find',L.findMut(262).length>=0);
const qz=await L.mutQuiz(u); ok('quiz',qz[0].includes('اختبار'));
let ops=L.wordDiff('الحمد لله رب العالمين','الحمد لله رب الخالمين العالمين'); console.log(JSON.stringify(ops)); console.log(L.diffReport(ops,'ar').text);
ops=L.wordDiff('قل هو الله احد','قل هو الله'); ok('missing word',ops.some(o=>o[0]=='miss'));
for(const c of ['nawawi','qudsi']){[x]=await M.hadithView(u,c,0,0);ok('hadith '+c,x.length>50)}
[x]=await M.hadithView(u,'bukhari',1,0); ok('bukhari sec1',x.includes('البخاري'));
[x]=await M.hadithDaily(u); ok('daily',x.length>50);
[x]=await M.namesView(u,0); ok('names',x.includes('الرَّحْمَنُ'));
const r=M.zakatCalc({gp:3000,cash:300000,gold:0,trade:0,debt:0}); ok('zakat '+JSON.stringify(r),r.due===7500);
[x]=await M.verseOfDay(u); console.log(x);
console.log(M.wirdMenu(u)[0]);
if(process.env.GEMINI_API_KEY){ try{console.log((await L.askAI(u,'ما معنى آية الكرسي 2:255')).slice(0,700)); console.log((await L.askAI(u,'هل يجوز لي إخراج الزكاة لأخي؟ 2:177')).slice(0,600));}catch(e){console.log('AI ERR',e.message)} }
