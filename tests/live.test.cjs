const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const load=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const ctx=vm.createContext({councilEscape:s=>s.replaceAll('<','&lt;')});ctx.window=ctx;
for(const name of ['live/incidents.js','live/qr.js'])vm.runInContext(load(name),ctx);
const I=ctx.CouncilIncidents;
const game=()=>({log:[],round:2,roster:[{name:'A'},{name:'B'}],vp:[1,3],after:0,started:0});
const entry={number:1,seat:1,kind:0,other:0,note:''};
test('a retry does not double-file, statements and rulings wait for the host',()=>{
 const g=game();
 I.merge(g,[entry,entry,{...entry,number:2,note:'Please investigate'},{...entry,number:3,kind:7}]);
 assert.deepEqual(g.log.map(e=>e.status),['queued','pending','pending']);
 assert.equal(g.after,3);
 g.review=true;I.merge(g,[{...entry,number:4}]);assert.equal(g.log[3].status,'pending');
});
test('a report targets the correct delegate and issues its award once',()=>{
 const g=game(),[e]=I.merge(g,[entry]);
 const c=I.classify(e,g);assert.equal(c.player.name,'B');assert.equal(c.other,'A');assert.ok(c.award);
 e.status='aired';assert.equal(I.classify({...entry,number:2},g).award,'');
 assert.equal(I.classify({...entry,other:null},g).other,'');
});
test('archive escapes notes, omits dismissed reports and supports old sessions',()=>{
 const g=game();g.log=[{...entry,note:'<unsafe>',status:'pending'},{...entry,note:'forbidden',status:'dismissed'}];
 const html=I.summary({live:g});
 assert.match(html,/&lt;unsafe/);assert.doesNotMatch(html,/forbidden|<unsafe/);assert.equal(I.summary({}),'');
});
test('each phone category has a host response, and the mood escalates over play',()=>{
 const script=load('report.html').split('<script>')[1].split('</script>')[0];
 new Function(script);
 const types=vm.runInNewContext(script.match(/const types=(\[.*?\]);/)[1]);
 assert.equal(types.length,12);
 types.forEach((title,kind)=>assert.equal(I.types[kind][0],title));
 assert.equal(I.mood(0,0,1),'composed');assert.equal(I.mood(480,0,1),'unstable');
 assert.equal(I.elapsed(9*3600000+17*60000),'09:17');
});
test('the guest QR renders locally with a quiet zone and changes between rooms',()=>{
 const url='https://example.com/?_vercel_share='+'a'.repeat(105)+'#';
 const qr=ctx.CouncilQR(url+'a'.repeat(32));
 assert.match(qr,/M4 4h1v1h-1z/);assert.notEqual(qr,ctx.CouncilQR(url+'b'.repeat(32)));
 assert.doesNotMatch(qr,/http|<image/);
});
test('host API is preview-only and the reporter cannot initiate a host operation',async()=>{
 const handler=require('../api/council-live');
 const res={setHeader(){},status(n){this.code=n;return this},json(b){this.data=b}};
 await handler({method:'POST',body:{op:'create'},headers:{'content-type':'application/json'}},res);
 assert.equal(res.code,403);
 assert.doesNotMatch(load('report.html'),/LIVE_COUNCIL_CREATE|service_role|api\('create'\)|api\('read'\)|api\('close'\)/);
});
test('an approved statement reaches the preview writer and only a targeted AI response airs',async()=>{
 const requests=[];
 const context={module:{},process:{env:{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feature/council-awakens'}},AbortSignal,
  async fetch(url,opts){
   requests.push([url,JSON.parse(opts.body)]);
   return {ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:requests.length===1?
    'Atlas, the last pizza slice remains in escrow.':'Welcome, delegations. The draft is open.'})};
  }};
 vm.runInNewContext(load('lib/council-preview.cjs'),context);
 const relay=context.module.exports;
 const api={module:{},require:()=>relay,AbortSignal};
 vm.runInNewContext(load('api/council-live.js'),api);
 const request={method:'POST',headers:{'content-type':'application/json'},body:{op:'write',kind:7,player:'Atlas',other:'',mood:'suspicious',faction:'Test',statement:'Pizza treaty?',host:'never forward'}};
 const res={setHeader(){},json(v){this.data=v}};
 await api.module.exports(request,res);
 assert.match(res.data.line,/pizza slice/);
 assert.equal(requests[0][0],'https://twilight-drafter-overview.vercel.app/api/council-v7');
 assert.match(JSON.stringify(requests[0][1]),/Pizza treaty/);
 assert.doesNotMatch(JSON.stringify(requests[0][1]),/never forward/);
 await api.module.exports(request,res);
 assert.equal(res.data.line,null);
});
test('a repeated betrayal has a different backup joke',()=>{
 const g=game(),[e]=I.merge(g,[entry]);
 const first=I.classify(e,g).line;
 e.status='aired';
 assert.notEqual(I.classify({...entry,number:2},g).line,first);
});
test('the oldest unreviewed report stays actionable even after another report airs',()=>{
 const g=game();
 const [a,b,c]=I.merge(g,[{...entry,other:null,kind:5,note:'check the stopwatch'},{...entry,number:2,kind:7},{...entry,number:3}]);
 c.status='aired';
 const feed=I.feed(g);
 assert.equal(feed.entry,a);
 assert.equal(feed.review,true);
 assert.match(feed.label,/Needs host approval/);
 assert.doesNotMatch(feed.claim,/stopwatch/);
 assert.match(I.reviewReason(a),/written statement/);
 a.status='dismissed';
 assert.equal(I.feed(g).entry,b);
 assert.match(I.reviewReason(b),/Emergency/);
 assert.equal(I.feed(g,b).review,false);
 assert.match(I.feed(g,b).label,/preparing ruling/);
 b.status='aired';
 assert.match(I.feed(g).label,/Aired/);
});
test('queued reports show the automatic delay, pause state or imminent airing',()=>{
 const g=game();
 I.merge(g,[entry]);
 assert.equal(I.feed(g,null,3900).review,false);
 assert.match(I.feed(g,null,3900).label,/Airs in 4s/);
 g.quiet=true;
 assert.match(I.feed(g,null,3900).label,/Resume Council/);
 g.quiet=false;
 assert.match(I.feed(g,null,0).label,/Airing shortly/);
});
async function rehearsal({mute=false,repeat=false,unavailable=false,auto=false}={}){
 const elements=new Map(),spoken=[],jobs=new Map(),pending=[];
 function el(id){
  if(!elements.has(id))elements.set(id,{dataset:{},classList:{toggle(){},add(){this.visible=true},remove(){this.visible=false}},
   querySelector:s=>el(id+' '+s),querySelectorAll:()=>[],setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false}});
  return elements.get(id);
 }
 const report={number:1,seat:1,other:null,kind:5,note:'An hour to trade a commodity.'};
 const g={...game(),practice:true,room:'test',form:'test',host:'test',calls:[],ai:true,pace:30,asides:0,started:Date.now()};
 if(repeat)g.log.push({...report,status:'aired',number:0});
 g.fullChaos=auto;
 if(!auto)I.merge(g,[report]);
 let tick,statement;
 const env={console,AbortController,AbortSignal,CouncilIncidents:I,councilEscape:v=>v,
  CouncilLens:{set(){}},CouncilQR:()=>'',factions:[],toggleFullscreen(){},councilStopVoice(){},
  document:{createElement:()=>el('root'),body:{append(){}}},$:el,
  sessionStorage:{getItem:()=>JSON.stringify(g),setItem(){}},setInterval(fn){tick=fn},
  setTimeout(fn,delay){jobs.set(delay,fn);return delay},clearTimeout(id){jobs.delete(id)},
  fetch:async (url,options)=>{
    if(url==='/api/council-live')statement=JSON.parse(options.body).statement;
    return {ok:true,json:async()=>url==='/api/council-live'?{line:'B, we have been waiting for hours.'}:{reports:auto?[report]:[]}};
  },
  councilVoiceEnabled:!mute,councilFetchSpeechBytes:async()=>unavailable?null:new ArrayBuffer(1),
  councilSpeak(text,mode,end,start){spoken.push({text,mode});start();pending.push(end)}};
 env.window=env;
 vm.runInNewContext(load('live/host.js'),env);
 el('#lc-resume').onclick();
 const get=s=>el('root '+s);
 if(auto){
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(get('#lc-review-now').hidden,true);
  tick();tick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(statement,report.note);
  return {spoken};
 }
 assert.equal(get('#lc-review-now').hidden,false);
 get('#lc-review-now').onclick();
 assert.match(get('.lc-popup section').innerHTML,/An hour to trade/);
 const air={dataset:{air:String(g.log.length-1)}};
 get('.lc-popup section').querySelectorAll=s=>s==='[data-air]'?[air]:[];
 get('#lc-x').onclick();get('#lc-review-now').onclick();air.onclick();
 assert.match(get('.lc-feed small').textContent,/preparing ruling/);
 await new Promise(resolve=>setImmediate(resolve));
 return {spoken,jobs,pending,badge:get('.lc-override b').classList,dismiss:get('.lc-override button').onclick};
}
test('a new written grievance automatically reaches the AI and speaks once without host approval in Full Chaos',async()=>{
 const {spoken}=await rehearsal({auto:true});
 assert.deepEqual(spoken,[{text:'B, we have been waiting for hours.',mode:'pick'}]);
});
test('live rehearsal speaks the unlock in achievement mode after the roast finishes',async()=>{
 const r=await rehearsal();
 assert.equal(r.badge.visible,false);
 assert.equal(r.spoken.length,1);
 r.pending.shift()();r.jobs.get(320)();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(r.badge.visible,true);
 assert.deepEqual(r.spoken[1],{text:'Achievement unlocked! A Brief Geological Pause.',mode:'achievement'});
});
test('repeat, muted, unavailable and dismissed awards never trigger an extra voice',async()=>{
 const repeat=await rehearsal({repeat:true});repeat.pending.shift()();assert.equal(repeat.jobs.has(320),false);
 const muted=await rehearsal({mute:true});assert.equal(muted.badge.visible,true);assert.equal(muted.spoken.length,0);
 const offline=await rehearsal({unavailable:true});offline.pending.shift()();offline.jobs.get(320)();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(offline.badge.visible,true);assert.equal(offline.spoken.length,1);
 const stopped=await rehearsal();stopped.pending.shift()();stopped.dismiss();assert.equal(stopped.jobs.has(320),false);
});
