const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const load=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const ctx=vm.createContext({councilEscape:String});ctx.window=ctx;
for(const p of ['live/incidents.js','chamber-forecasts.js','live/awards.js','live/reckoning.js','live/show.js'])vm.runInContext(load(p),ctx);
const A=ctx.ReckoningAwards;
const roster=['A','B','C'].map((name,i)=>({name,faction:'Realm '+name,profileId:String(i)}));
const g={started:0,roster,round:6,holder:'B',log:[],vp:[10,8,7]};
const f={time:432*60000,turnout:3,winner:0,counts:[[0,2,1],[1,1,0],[0,0,0],[0,0,0],[0,0,0]]};
const s={status:'complete',players:roster,forecasts:roster.map(p=>({faction:p.faction})),winnerId:'0',bananaHolderBeforeId:'1',bananaAtStake:true};
test('only votes actually cast create awards, ties are shared and anonymous',()=>{
 const a=A.honours(g,f);assert.equal(a.length,2);assert.equal(a[0].seats[0],1);assert.equal(a[1].seats.join(','),'0,1');
 assert.equal(a[1].evidence,'Joint award · 1 vote each · Best play');
 assert.equal(A.honours(g,{...f,counts:[]}).length,0);
});
test('a dismissed or waiting incident never gets a trophy, repeat citations escalate, capped at seven',()=>{
 const log=['pending','queued','dismissed'].map(status=>({seat:0,kind:0,status}));
 assert.equal(A.honours({...g,log},f).length,2);
 const aired={kind:5,seat:2,status:'aired',round:3};
 const awards=A.honours({...g,log:[...log,aired,aired,aired]},f);
 assert.match(awards[2].title,/Eternity/);
 assert.equal(A.honours({...g,log:Array.from({length:8},(_,kind)=>({...aired,kind}))},f).length,7);
});
test('each player gets a review and the forecast is followed by a coronation and exactly one Banana ceremony',()=>{
 const {slides}=A.build(g,f,s);
 assert.equal(slides.filter(e=>e.type==='review').length,3);
 assert.equal(slides[1].title,'1 of 1 correct');assert.equal(slides.at(-2).type,'crown');
 assert.equal(slides.filter(e=>e.type==='banana').length,1);
 assert.equal(slides.at(-1).detail,'A');
 assert.equal(A.build(g,f,{...s,bananaAtStake:false}).slides.at(-1).detail,'B');
 assert.equal(A.build({...g,holder:'A'},f,{...s,bananaHolderBeforeId:'0'}).slides.at(-1).title,'The defence stands');
 assert.equal(A.build({...g,holder:null},f,s).slides.at(-1).detail,'No holder');
});
test('phone voting and host award categories have the same order and no host key is in the form',()=>{
 const form=load('report.html');
 const prompts=vm.runInNewContext(form.match(/const prompts=(\[.*\]);/)[1]);
 assert.equal(prompts.length,A.questions.length);
 ['asshole','best play','worst decision','trust','entertaining'].forEach((term,i)=>assert.ok(prompts[i].includes(term)));
 assert.doesNotMatch(form,/LIVE_COUNCIL|service_role|openVote|receipts|api\('seal'/);
 assert.match(form,/i!==Number\(voter.value\)/);
});
test('recording a preview result twice never writes to the shared Banana service or duplicates the game',()=>{
 const store={version:2,meta:{joshuaChampionSeed:1,bananaAnchorAt:1,bananaAnchorHolderId:'1',bananaHolderId:'1'},events:[],achievements:{},profiles:roster.map(p=>({id:p.profileId,displayName:p.name})),sessions:[{players:roster,id:'game',status:'drafted',forecasts:s.forecasts}]};
 let raw=JSON.stringify(store),requests=0;
 const ctx=vm.createContext({localStorage:{getItem:()=>raw,setItem:(k,v)=>{raw=v}},fetch:()=>{requests++}});
 vm.runInContext(load('council-memory.js'),ctx);
 for(let i=0;i<2;i++){
   const result=ctx.councilCompleteSession('game',{winnerId:'0',vp:10,chamberResults:{betrayal:'Realm C'},localOnly:true});
   assert.equal(result.bananaHolderAfterId,'0');
   assert.equal(result.bananaHolderBeforeId,'1');
   assert.equal(result.chamberResults.betrayal,'Realm C');
 }
 assert.equal(requests,0);assert.equal(JSON.parse(raw).sessions.length,1);
});
