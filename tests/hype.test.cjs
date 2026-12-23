const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function rig(n=4){
 const rows=Array.from({length:n},(_,i)=>({name:'Delegate '+i,faction:'Power '+i,profileId:'id'+i,photo:'private photo'}));
 const teams=Array.from({length:n/2},(_,i)=>({name:'Duo '+i,seats:[2*i,2*i+1],logo:'private logo'}));
 const profiles=rows.map(r=>({id:r.profileId,lore:['Piles up trade goods']}));
 const sessions=[{status:'alliance-complete',players:rows,teams,winningTeam:0,completedAt:4,
   live:{roster:[rows[2],rows[3],rows[1],rows[0]],log:[
     {kind:0,status:'aired',confirmed:true,seat:0,other:3,note:'private report'},
     {kind:0,status:'pending',confirmed:true,seat:1,other:2},
     {kind:0,status:'aired',confirmed:false,seat:0,other:1}
   ]}}];
 const calls=[],storage=new Map();
 const ctx=vm.createContext({
   window:{CrewLedger:{build:()=>({edges:[{a:profiles[0],b:profiles[2],heat:60}]})}},
   councilLoadStore:()=>({sessions,profiles}),councilFindProfile:(b,id)=>profiles.find(p=>p.id===id),
   councilDossierLore:p=>p.lore,factions:[],setTimeout,clearTimeout,AbortController,
   localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
   COUNCIL_V7_API:'/api/council-v7',councilTransmissionNonce:()=>String(calls.length),
   fetch:async(url,opts)=>{
     calls.push(JSON.parse(opts.body));
     return {ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:'A very specific synthetic line for these two fleets.'})};
   }
 });
 const load=name=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/'+name+'.js'),'utf8'),ctx);
 load('model');ctx.Alliance=ctx.window.Alliance;load('hype');
 return {calls,storage,ctx,create:(ai=true)=>ctx.window.AllianceHype.create(teams,rows,ai)};
}
test('all five personalities cycle before repeating including at the shuffle boundary',()=>{
 const {create,storage}=rig();
 const hosts=Array.from({length:25},()=>create(false).style);
 for(let i=0;i<25;i+=5)assert.equal(new Set(hosts.slice(i,i+5).map(h=>h.mood)).size,5);
 for(let i=1;i<25;i++)assert.notEqual(hosts[i-1].id,hosts[i].id);
 assert.ok(!JSON.stringify([...storage]).includes('Delegate'));
});
test('AI receives the correct allies, roster-mapped confirmed history and limited profile facts',async()=>{
 const {create,calls}=rig(),card=create();
 const first=await card.prepare(0);
 assert.ok(first.generated);
 assert.equal(first,await card.prepare(0));
 assert.equal(calls.length,1);
 const facts=JSON.parse(calls[0].tableLore.at(-1));
 assert.deepEqual(facts.introducing.partnership,{wins:1,losses:0});
 assert.equal(facts.introducing.members[1].faction,'Power 1');
 assert.equal(facts.introducing.members[0].habit,'Piles up trade goods');
 assert.deepEqual(facts.previousBrokenDeals,[{by:'Delegate 2',against:'Delegate 0'}]);
 assert.deepEqual(facts.rivalries,[['Delegate 0','Delegate 2']]);
 assert.doesNotMatch(JSON.stringify(calls),/private|id0/);
 assert.equal((await card.prepare(1)).generated,false);
});
for(const n of [4,6,8])test(n+' seats have distinct fallback lines and a finale without another fight cue',async()=>{
 const {create,calls}=rig(n),card=create(false);
 const lines=await Promise.all(Array.from({length:n/2+1},(_,i)=>card.prepare(i)));
 assert.equal(new Set(lines.map(l=>l.text)).size,n/2+1);
 assert.equal(calls.length,0);
 assert.doesNotMatch(lines.at(-1).text,/\bfight\b/i);
});
test('unsafe, repeated and unavailable copy use local lines',async()=>{
 const {ctx,create}=rig(8);
 for(const commentary of ['Fight! Fight! Fight! Fight!','<script>do not speak this</script>', 'Two delegations are seated.']){
   ctx.fetch=async()=>({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary})});
   assert.equal((await create().prepare(0)).generated,false);
 }
 ctx.fetch=async()=>{throw Error('offline')};
 assert.ok((await create().prepare(0)).text);
});

test('AI finale is separately scripted and an echoed two-word opener is rejected',async()=>{
 const {ctx,create}=rig(),card=create();
 const bodies=['Great news, we have two pilots.','Great news, the other two are running late.','Peace will last right up until someone asks who gets the window seat.'];
 ctx.fetch=async()=>({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:bodies.shift()})});
 assert.equal((await card.prepare(0)).generated,true);
 assert.equal((await card.prepare(1)).generated,false);
 assert.equal((await card.prepare(2)).generated,true);
});
