const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function rig(){
 const ctx=vm.createContext({councilEscape:String,console,AbortSignal,crypto});
 ctx.window=ctx;
 for(const f of ['archives/ledger.js','live/incidents.js','chronicles/record.js','chronicles/film.js','chronicles/chronicler.js'])
   vm.runInContext(fs.readFileSync(path.join(__dirname,'..',f),'utf8'),ctx);
 return ctx;
}
function game(){
 const players=['Mira','Orion','Vega'].map((name,i)=>({name,faction:'Emissaries of '+name,profileId:String(i),speaker:i===0}));
 return {id:'x',startedAt:3000,completedAt:27000000,status:'complete',winnerName:'Vega',winnerId:'2',winnerVp:10,players,
 note:'PRIVATE HOST NOTE',bananaHolderBeforeId:'0',bananaAtStake:true,
 live:{started:600000,ended:26520000,roster:[players[2],players[0],players[1]],vp:[10,4,9],
 log:[{seat:2,other:1,kind:0,status:'aired',confirmed:true,note:'PRIVATE PHONE NOTE',round:4,at:10000000,line:'This treaty required a return address.'}],
 honours:[{seats:[1,2],title:'Joint disaster'}]}};
}
test('an issue matches reordered seats to the actual winner and reconstructs the recorded chronology',()=>{
 const {ChronicleRecord:R,ChronicleFilm:F}=rig(),s=game();
 s.players[0].tribunal={title:'A fine',at:3200};
 s.live.ticks=[{round:1,at:600000,vp:[0,0,0]},{round:4,at:6000000,vp:[3,2,6]},{round:5,at:20000000,vp:[10,4,9]}];
 const d=R.build(s,1,false,[{sessionId:'x',playerId:'0',faction:s.players[0].faction,ts:5200,line:'Council pick joke'}]);
 assert.equal(d.duration,'7h 12m');assert.equal(d.winner.vp,10);assert.equal(d.order[1].name,'Orion');
 assert.equal(d.awards[0].names,'Mira & Orion');assert.equal(d.fruit,'claimed');
 assert.equal(d.topic.title,'Orion betrayed Mira');assert.equal(d.timeline[1].title,'Mira appealed');
 assert.equal(d.timeline[2].line,'Council pick joke');
 assert.equal(d.timeline.filter(x=>x.label==='Scoreboard').length,6);
 const film=F.script(d);
 assert.match(film.find(e=>e.ranking).line,/Orion led/);
 assert.ok(film.some(e=>e.credits));assert.ok(film.some(e=>e.line==='This treaty required a return address.'));
 assert.doesNotMatch(JSON.stringify(d),/PRIVATE/);
 assert.doesNotMatch(JSON.stringify(d.facts),/Vega|Orion|Mira|PRIVATE/);
 assert.match(R.previous(d)[0].line,/Vega won/);
});
test('undoing confirmation retracts the article, AI copy, opening and outtakes without erasing the live log',()=>{
 const {ChronicleRecord:R,ChronicleFilm:F}=rig(),s=game();
 const prior=R.build(s,4);
 s.press={line:'A private joke',title:'Red',stamp:prior.stamp};
 assert.equal(R.build(s,4).generated,true);
 s.live.log[0].confirmed=false;
 s.live.log.push({...s.live.log[0],confirmed:true,status:'pending'},{...s.live.log[0],confirmed:true,status:'dismissed'});
 const d=R.build(s,4);
 assert.equal(d.reports.length,0);assert.equal(s.live.log.length,3);
 assert.doesNotMatch(JSON.stringify([d,R.previous(d),F.script(d)]),/betrayed|return address|private joke/);
});
test('a manually scored game without a live room has no invented times, VP or Banana transfer',()=>{
 const {ChronicleRecord:R,ChronicleFilm:F}=rig(),s=game();
 delete s.live;delete s.winnerVp;s.bananaAtStake=false;
 const d=R.build(s,1);
 assert.equal(d.duration,'');assert.equal(d.fruit,'');assert.equal(d.order[0].vp,null);
 assert.doesNotMatch(JSON.stringify(F.script(d)),/0 VP|undefined|0h 00|claimed the Golden/);
 assert.ok(d.timeline.some(e=>e.label==='Draft'&&!e.at));
});
test('clock and score snapshots survive edits without capturing a report, room or host key',()=>{
 const {ChronicleRecord:R}=rig(),g={room:'secret',host:'secret',vp:[0,0],round:1};
 R.capture(g);R.capture(g);g.vp[1]=1;R.capture(g);g.round++;R.capture(g);
 assert.equal(g.ticks.length,3);assert.equal(g.ticks[0].vp[1],0);
 assert.doesNotMatch(JSON.stringify(g.ticks),/secret/);
});
test('empty seasons and rehearsals have no previous episode',()=>{
 const ctx=rig();
 ctx.councilLoadStore=()=>({profiles:[],sessions:[{...game(),practice:true},{...game(),status:'drafted'}],events:[],achievements:{}});
 assert.equal(ctx.GalacticChronicles.previous().length,0);
});
test('press relay sends only fixed editorial topics and rejects non-category input',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'..','api/council-live.js'),'utf8');
 let sent;const preview={enabled:true,request:async(_,b)=>{sent=b;return {ok:true,json:async()=>({fastOpeningSource:'ai-opening',headline:'Paper Cuts',commentary:'The treaty was recycled.'})}}};
 const ctx=vm.createContext({require:()=>preview,module:{},AbortSignal,crypto});
 vm.runInContext(source,ctx);
 const res={setHeader(){},status(n){this.code=n;return this},json(v){this.body=v}};
 const req={method:'POST',headers:{'content-type':'application/json',host:'preview',origin:'https://preview'},body:{op:'press',kinds:[0],fruit:'claimed',appeals:1,note:'PRIVATE'}};
 await ctx.module.exports(req,res);assert.equal(res.body.title,'Paper Cuts');
 assert.doesNotMatch(JSON.stringify(sent),/PRIVATE/);
 req.body.kinds=['private'];await ctx.module.exports(req,res);assert.equal(res.code,400);
});
