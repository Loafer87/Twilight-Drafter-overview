const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const crew=['Chris','Shane','Josh'].map((name,i)=>({id:'id'+i,displayName:name}));
const seats=crew.map(p=>({name:p.displayName,profileId:p.id,faction:p.displayName+' faction'}));
const report=(kind=0)=>({kind,seat:0,other:1,status:'aired',round:3,confirmed:true});
const game=(i,log=[report()])=>({id:'s'+i,completedAt:i,status:'complete',players:seats,winnerId:'id0',winnerVp:10,live:{vp:[10,6,9],roster:seats,log}});
function rig(seed={}){
 const local=new Map(Object.entries(seed)),listeners={};
 const ctx=vm.createContext({crypto,Event,TextDecoder,TextEncoder,atob,btoa,AbortSignal,setTimeout:()=>0,clearTimeout(){},
  localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
  document:{querySelector:()=>null,body:{classList:{contains:()=>false}}},confirm:()=>true,
  addEventListener:(k,v)=>listeners[k]=v,dispatchEvent:()=>{},console});
 ctx.window=ctx;
 for(const file of ['council-memory.js','archives/cloud.js','archives/ledger.js'])vm.runInContext(source(file),ctx);
 return {local,ctx,L:ctx.CrewLedger,C:ctx.CrewCloud};
}
test('season one keeps identities, aliases and the current Banana but resets all results and seeded wins exactly once',()=>{
 const old=JSON.stringify({version:2,profiles:crew.map(p=>({...p,legacy:{wins:2,games:2}})),sessions:[game(1)],events:[],meta:{bananaHolderId:'id1'}});
 const {ctx,local}=rig({'ti4-council-store-v2':old});
 const s=ctx.councilLoadStore();
 assert.equal(s.sessions.length,0);assert.equal(s.profiles.length,3);
 assert.equal(ctx.councilBananaHolder().displayName,'Shane');
 for(const p of crew){const h=ctx.councilHistoryFor(p.id);assert.deepEqual([h.games,h.wins,h.winStreak,h.bananaDefenses],[0,0,0,0])}
 assert.equal(ctx.councilHistoryFor('Joshua').profile.id,'id2');
 assert.equal(ctx.councilHistoryFor('Joshua').achievements.length,0);
 s.sessions=[game(2)];ctx.councilSaveStore(s);
 assert.equal(ctx.councilHistoryFor('id0').wins,1);assert.equal(ctx.councilHistoryFor('id1').lastGame.vp,6);
 assert.equal(local.get('ti4-council-store-v2'),old);
});
test('unused placeholders stay in admin files and return as soon as they play',()=>{
 const {L}=rig();
 const s={sessions:[],profiles:[...crew,{displayName:'test 1',id:'t'},{displayName:'Player 6',id:'p'},{displayName:'Tester',id:'real'}],achievements:{}};
 assert.equal(L.build(s).players.length,4);
 assert.equal(s.profiles.length,6);
 s.sessions.push({status:'drafted',players:[{profileId:'p'}]});
 assert.equal(L.build(s).byId.get('p').name,'Player 6');
});
test('only confirmed, aired, completed, non-practice events count and each session caps hostility',()=>{
 const {L}=rig();
 const a=game(1,[report(),report(),report(),{...report(),confirmed:false},{...report(),status:'dismissed'}]);
 const f=L.build({sessions:[a,{...game(2),practice:true},{...game(3),status:'drafted'}],profiles:crew,achievements:{}});
 assert.equal(f.events.length,3);assert.equal(f.edges[0].heat,30);assert.equal(f.players[0].wins,1);
 assert.equal(f.byId.get('id1').avg,'6.0');assert.equal(f.byId.get('id1').burned,3);
 a.live.log.forEach(x=>x.confirmed=false);
 assert.equal(L.build({sessions:[a],profiles:crew,achievements:{}}).events.length,0);
});
test('friendship, conflict, callbacks and conditions recompute from the record',()=>{
 const {L}=rig(),host={fresh:(key,x)=>x[0]},present=crew.map(x=>({id:x.id,name:x.displayName}));
 const s={profiles:crew,achievements:{},sessions:[game(1),game(2),game(3)]};
 assert.equal(L.build(s).edges[0].title,'Blood feud');assert.equal(L.build(s).players[0].unforgiven,true);
 assert.match(L.callback(present,s.sessions,host).line,/Chris betrayed Shane/);
 assert.equal(L.callback(present.slice(1),s.sessions,host),null);
 s.sessions=[game(4,[report(9)]),game(5,[report(10)])];assert.equal(L.build(s).edges[0].title,'Trusted partners');
 s.sessions.push(game(6,[report(11)]));assert.equal(L.build(s).edges[0].heat,-20);
});
test('two paired host devices sync an encrypted archive and a stale save cannot clobber another host',async()=>{
 const a=rig(),b=rig();let server=null;
 for(const r of [a,b]){
   r.ctx.councilLoadStore();
   r.ctx.fetch=async (url,opts)=>{
    const x=JSON.parse(opts.body);assert.equal(x.token.length,64);
    assert.doesNotMatch(opts.body,/Joshua|tableLore|winnerId|sessionId/);
    const ret=d=>({ok:!d.error,json:async()=>d});
    if(x.action==='load')return ret(server);
    if(x.revision!==(server?.revision||0))return ret({error:'conflict'});
    server={revision:x.revision+1,box:x.box};return ret({revision:server.revision});
   };
 }
 await a.C.sync('start');assert.equal(server.revision,1);
 const key=JSON.parse(a.local.get('ti4-season-one-link')).key;
 await b.C.sync('join',key);assert.equal(b.C.linked(),true);
 const change=r=>{const s=r.ctx.councilLoadStore();s.sessions.push(game(1));r.ctx.councilSaveStore(s)};
 change(a);await a.C.sync();assert.equal(server.revision,2);
 change(b);await b.C.sync();assert.ok(b.C.stateOf().conflict);assert.equal(server.revision,2);
 await b.C.sync('pull');assert.equal(b.C.stateOf().conflict,false);
 await assert.rejects(a.C.unseal(a.C.random(),server.box));
});
test('archive relay refuses a guest with no host authentication',async()=>{
 const res={setHeader(){},status(n){this.code=n;return this},json(v){this.body=v}};
 await require('../api/council-live')({method:'POST',body:{op:'archive'},headers:{'content-type':'application/json'}},res);
 assert.equal(res.code,403);assert.doesNotMatch(source('report.html'),/council-archive-v1|x-council-create|crewKey|LIVE_COUNCIL_CREATE/);
});

test('dossier edits reach Council history, preserve records and detect conflicting edits',()=>{
  const {ctx}=rig();
  ctx.councilContext=()=>({});
  vm.runInContext(source('council-lore.js'),ctx);
  const p=ctx.councilHistoryFor('Joshua').profile,before=JSON.stringify(p.lore);
  const store=ctx.councilLoadStore();
  store.sessions.push(game(7));
  ctx.councilSaveStore(store);
  const notes=ctx.councilDossierLore(p).join('\n');
  assert.equal(ctx.councilSaveTableLore(p.id,before,notes+'\n Pact collector \n\npact collector'),'');
  const saved=ctx.councilLoadStore(),profile=saved.profiles.find(x=>x.id===p.id);
  assert.deepEqual([...profile.lore],[...p.lore,'Pact collector']);
  assert.equal(ctx.councilHistoryFor(p.id).tableLore.at(-1),'Pact collector');
  assert.match(ctx.councilSaveTableLore(p.id,before,'stale'),/changed/);
  assert.match(ctx.councilSaveTableLore(p.id,JSON.stringify(profile.lore),'x'.repeat(301)),/300/);
  assert.equal(ctx.councilSaveTableLore(p.id,JSON.stringify(profile.lore),''),'');
  store.profiles.find(x=>x.id===p.id).lore=[];
  assert.equal(JSON.stringify(ctx.councilLoadStore()),JSON.stringify(store));
  ctx.councilApplyTableLoreSeed();
  assert.equal(ctx.councilLoreFor(p.id).length,0);
});
