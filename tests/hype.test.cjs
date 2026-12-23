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
     return {ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:'Together these two bait the fleet and close the trap. Rivals, you brought a map to a demolition derby.'})};
   }
 });
 const load=name=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/'+name+'.js'),'utf8'),ctx);
 load('model');ctx.Alliance=ctx.window.Alliance;load('hype');
 return {calls,storage,ctx,teams,rows,sessions,profiles,create:(ai=true)=>ctx.window.AllianceHype.create(teams,rows,ai)};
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
 assert.match(first.text,/Duo 1, you brought/);
 assert.doesNotMatch(first.text,/Rivals,/);
 assert.equal(calls.length,1);
 const facts=JSON.parse(calls[0].tableLore.at(-1));
 assert.equal(facts.roastTarget.team,'Duo 1');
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
 const bodies=['Great news, together these two seal the exits. Rivals, your escape route is a gift shop.','Great news, both pilots take the high ground. Rivals, your day is about to get worse.','Peace will last right up until someone asks who gets the window seat.'];
 ctx.fetch=async()=>({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:bodies.shift()})});
 assert.equal((await card.prepare(0)).generated,true);
 assert.equal((await card.prepare(1)).generated,false);
 assert.equal((await card.prepare(2)).generated,true);
});

for(const n of [4,6,8])test(n+' seats get exactly one incoming roast, including with shuffled teammates and AI off',async()=>{
 const {create,rows,teams}=rig(n);
 const order=rows.map((_,i)=>(i+n-1)%n);
 teams.forEach((t,i)=>{t.name='Fleet '+i;t.seats=order.slice(i*2,i*2+2)});
 for(let round=0;round<10;round++){
   const card=create(false),targets=[];
   for(const [i,t] of teams.entries()){
     const {text}=await card.prepare(i);
     for(const seat of t.seats)assert.ok(text.includes(rows[seat].name));
     const matches=teams.filter(x=>text.includes(x.name+','));
     assert.equal(matches.length,1);
     assert.notEqual(matches[0],t);
     targets.push(matches[0].name);
     assert.doesNotMatch(text,/\{[abr]\}|Rivals,/i);
   }
   assert.equal(new Set(targets).size,teams.length);
 }
});
test('former enemies now allied are excluded from feud and betrayal prompts, even in the finale',async()=>{
 const {teams,create,calls}=rig();
 teams[0].seats=[0,2];teams[1].seats=[1,3];
 const card=create();
 for(let i=0;i<=teams.length;i++)await card.prepare(i);
 for(const body of calls){
   const facts=JSON.parse(body.tableLore.at(-1));
   assert.deepEqual(facts.rivalries,[]);assert.deepEqual(facts.previousBrokenDeals,[]);
 }
});
test('the target is inserted literally and an ally cannot be the punchline',async()=>{
 const {ctx,teams,create}=rig();
 teams[1].name='The $& Syndicate';
 const body=x=>{ctx.fetch=async()=>({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:x})})};
 body('Delegate 0 draws the fleet in and Delegate 1 seals the exits. Rivals, you just bought a one-way ticket.');
 const good=await create().prepare(0);
 assert.ok(good.generated);
 assert.match(good.text,/The \$& Syndicate, you just/);
 for(const sample of [
   'Together these two do battle against each other. Rivals, enjoy the show.',
   'Delegate 0 betrays Delegate 1. Rivals, enjoy this historic mess.',
   'Both commanders bring overwhelming firepower. Rivals, Delegate 0 is a disaster.',
   'These two are unstoppable. The wrong team gets the joke.',
   'Delegate 0 brings an entire armada. Rivals, enjoy the swim.'
 ]){
   body(sample);const out=await create().prepare(0);
   assert.ok(!out.generated);assert.ok(out.text.includes(teams[1].name+','));
 }
});
test('AI only receives its alliance and its chosen opposing pair',async()=>{
 const {create,calls,teams}=rig(8);
 const card=create(),seen=new Set();
 for(let i=0;i<teams.length;i++){
   const {text,generated}=await card.prepare(i);
   const f=JSON.parse(calls[i].tableLore.at(-1));
   assert.notEqual(f.introducing.team,f.roastTarget.team);
   assert.equal(f.introducing.team,teams[i].name);
   assert.ok(!f.alliances);
   assert.ok(text.includes(f.roastTarget.team+','));
   if(i===0)assert.ok(generated);
   seen.add(f.roastTarget.team);
 }
 assert.equal(seen.size,teams.length);
});
