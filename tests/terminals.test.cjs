// Exercise the TV bridge with a simulated network. No real room or customer data.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');

function fixture(n){
  const names=Array.from({length:n},(_,i)=>'Seat '+i);
  const order=names.map((_,i)=>(n+1-i)%n);
  const teams=Array.from({length:n/2},(_,i)=>({name:'Team '+i,seats:[2*i,2*i+1]}));
  const factions=names.map((_,i)=>({name:'Faction '+i,id:'base-'+i}));
  const picks=order.map((playerIdx,i)=>({playerIdx,faction:factions[i]}));
  const state={phase:'final',current:n,picks,assignments:picks,councilSessionId:'game'};
  let cache=JSON.stringify({names,teams,session:'game',started:true,token:'private',form:'test',code:'code'}),tick;
  const sent=[],node={before(){},classList:{contains:()=>true}};
  const context=vm.createContext({
    crypto,AbortSignal,console,factions,state,document:{createElement:()=>({})},
    $:s=>s.includes('[open]')?null:node,CouncilQR:()=>'',AllianceIntel:{card:()=>null},
    sessionStorage:{getItem:()=>cache,setItem:(k,v)=>cache=v},
    fetch:async(url,{body})=>{sent.push(JSON.parse(body));return {ok:true,json:async()=>({claims:{}})}},
    setTimeout:fn=>tick=fn,clearTimeout(){},
  });
  context.window=context;
  for(const name of ['alliance/model','terminal/host'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),context);
  const live={roster:order.map((seat,i)=>({name:names[seat],faction:factions[i].name,photo:'private image'})),
    vp:order.map((_,i)=>i+1),room:'live',host:'private host',teams:context.Alliance.assign(teams,order)};
  return {context,live,order,sent,tick:()=>tick(),cache:()=>JSON.parse(cache)};
}

for(const n of [4,6,8])test('live scores and partners follow original phones through a shuffled '+n+'-player draft',async()=>{
  const {context,live,order,sent,tick,cache}=fixture(n);
  context.PlayerTerminals.follow();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(sent[0].screen.phase,'chamber');
  context.PlayerTerminals.follow(live);
  await tick();
  const s=sent.at(-1).screen;
  assert.deepEqual(cache().order,order);
  assert.equal(s.phase,'live');
  assert.ok(!JSON.stringify(s).includes('private'));
  for(const [i,seat] of order.entries()){
    assert.equal(s.players[seat].name,'Seat '+seat);
    assert.equal(s.players[seat].team,'Team '+Math.floor(seat/2));
    assert.equal(s.players[seat].faction.name,'Faction '+i);
    assert.equal(s.players[seat].vp,i+1);
  }
});
