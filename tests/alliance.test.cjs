const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const c={councilEscape:String};c.window=c;vm.createContext(c);
for(const n of ['data','alliance/model','alliance/intel','live/result','live/incidents','live/awards','archives/ledger','chamber-forecasts']){
 vm.runInContext(fs.readFileSync(path.join(__dirname,'..',n+'.js'),'utf8'),c);
}
const {Alliance:A,CouncilResult:R,CouncilIncidents:I}=c;
function fixture(n){
 const players=Array.from({length:n},(_,i)=>({name:'P'+i,profileId:'id'+i,faction:'Faction '+i}));
 const teams=Array.from({length:n/2},(_,i)=>({seats:[i,n-1-i],name:'Team '+i,color:A.palette[i]}));
 return {players,teams,final:players.map(()=>0),phase:'sheet',winner:'0',log:[],forecasts:[],status:'drafted'};
}
for(const n of A.sizes){
 test(n+' players · remapped seats, persisted results and reversed pairing',()=>{
   const s=fixture(n),{teams,players,final}=s;
   assert.equal(A.error(teams,n),'');
   assert.match(A.error(teams.slice(1),n),/two/);
   assert.match(A.error(teams,n,players.map(()=>1)),/different/);
   const dup=structuredClone(teams);dup[0].seats[0]=1;assert.match(A.error(dup,n),/exactly/);
   const newOrder=players.map((_,i)=>(i+1)%n);
   assert.equal(A.assign(teams,newOrder)[0].seats[0],n-1);
   final[0]=14;final[n-1]=10;
   const saved=JSON.parse(JSON.stringify(A.record(s,teams,final,0,false,9)));
   assert.equal(saved.winnerId,null);
   const other=structuredClone(saved);other.teams[0].seats.reverse();other.teams[0].name='New';
   const fixed=A.record(other,other.teams,final,1,true,10);
   assert.equal(fixed.house,true);
   const rank=A.rankings([saved,fixed,{status:'complete'}]);
   assert.equal(rank.length,n/2);assert.equal(rank.find(p=>p.ids.includes('id0')).losses,1);
   assert.equal(c.CrewLedger.build({profiles:[],sessions:[saved],events:[],achievements:{}}).games.length,0);
 });
 test(n+' players · phone edits, override and stale score rejection',()=>{
   const s=fixture(n);
   for(const [a,b,win] of [[14,9,false],[12,12,false],[10,14,true],[14,10,true],[17,11,true]]){
     s.final[0]=a;s.final[n-1]=b;
     assert.equal(A.leaders(s.teams,s.final).length,Number(win));
     const {review}=R.inspect(s);
     assert.equal(R.accepts(s,{review}),win);
     assert.equal(R.accepts(s,{review,override:true}),true);
     if(!win)assert.throws(()=>A.record(s,s.teams,s.final,0,false,99));
     s.final[0]++;assert.equal(R.accepts(s,{review,override:true}),false);
   }
   s.winner='';assert.ok(R.inspect(s).error);
   s.winner='1';s.final[0]=NaN;assert.ok(R.inspect(s).error);
 });
 test(n+' players · reconnect, moderated written reports, shared honours, both champions',()=>{
   const s=fixture(n),g={teams:s.teams,roster:s.players,vp:s.final,round:2,after:0,log:[],started:0};
   const incoming=[{number:1,seat:0,kind:4,note:'#3 the argument'}];
   I.merge(g,incoming);const resumed=JSON.parse(JSON.stringify(g));
   assert.equal(I.merge(resumed,incoming).length,0);
   const report=resumed.log[0];assert.equal(report.status,'pending');assert.equal(report.kind,14);
   assert.match(I.classify(report,resumed).claim,/Divorce Proceedings/);
   report.status='aired';resumed.vp[0]=14;resumed.vp[n-1]=10;
   const show=c.ReckoningAwards.build(resumed,{time:50,winner:0,turnout:0},s);
   assert.deepEqual([...show.awards[0].seats],[0,n-1]);
   assert.equal(show.slides.at(-1).title,'Team 0');
   assert.equal(show.slides.some(x=>x.type==='banana'),false);
   assert.equal(show.slides.filter(x=>x.type==='review'&&x.evidence.includes('Winner')).length,2);
 });
}
test('unsupported sizes, invalid colours, duplicate factions and HTML are rejected or escaped',()=>{
 const s=fixture(4);
 for(const n of [2,3,5,7,9])assert.ok(A.error(s.teams,n));
 s.teams[0].name='<script>';assert.ok(!A.tracker(s.teams,s.final,s.players).includes('<script>'));
 s.players[0].faction=s.players[1].faction;assert.throws(()=>A.record(s,s.teams,s.final,0,true,1));
 s.teams[0].color='red';assert.ok(A.error(s.teams,4));
});
test('every official roster entry has a commander, community entries make no claim',()=>{
 assert.equal(vm.runInContext('factions.filter(f=>AllianceIntel.card(f)).length',c),30);
 assert.equal(vm.runInContext('factions.filter(f=>f.exp==="ds").some(f=>AllianceIntel.card(f))',c),false);
});

test('alliance reports do not bypass the protected emergency queue or alter standard reporting',()=>{
 const s=fixture(4),room={teams:s.teams,roster:s.players,round:1,after:0,fullChaos:true,log:[]};
 I.merge(room,[{number:1,seat:0,kind:7,note:'#1'}]);
 assert.equal(room.log[0].status,'pending');assert.equal(room.log[0].kind,7);
 delete room.teams;
 I.merge(room,[{number:2,seat:1,kind:4,note:'#1'}]);
 assert.equal(room.log[1].kind,4);
});
