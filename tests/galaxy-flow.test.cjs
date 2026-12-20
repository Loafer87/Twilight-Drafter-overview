// Run with node --test tests/galaxy-flow.test.cjs. No real storage, speech or API traffic.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function rig(names){
  const storage=new Map(), nodes=new Map();
  const noop=()=>{};
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{
      style:{setProperty:noop},parentNode:{insertBefore:noop},insertBefore:noop,append:noop,prepend:noop,replaceChildren:noop,dataset:{},classList:{remove:noop,add:noop,toggle:noop},
      querySelector:id=>id==='select'?null:node(id),focus:noop,showModal:noop,addEventListener:noop,
      scrollIntoView:noop,setAttribute:noop,close:noop,remove:noop,
    });
    return nodes.get(id);
  };
  node('#playerCount').textContent=String(names.length);
  node('#procession-enabled').checked=true;node('#gx-enabled').checked=true;
  const context=vm.createContext({
    console,crypto,URLSearchParams,HTMLDialogElement:class{},musicOn:false,queueMicrotask,AbortController,location:{hostname:'test'},
    setTimeout:(_,delay)=>delay,clearTimeout:noop,matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    document:{querySelector:s=>s==='#mulliganRuling'||s==='#mulliganAssassination'?(nodes.get(s)||null):node(s),
      createElement:id=>id==='div'?node(!nodes.has('#mulliganRuling')?'#mulliganRuling':'#mulliganAssassination'):node(id),
      addEventListener:noop,
      querySelectorAll:s=>s.startsWith('#names')?names.map(value=>({value})):[],
      body:{...node('body'),append:noop,appendChild:noop}},
    councilVoiceEnabled:false,councilStopVoice:noop,playCouncilStinger:noop,fetch:async()=>{throw Error('offline')}
  });
  context.window=context;
  context.GalaxySpace={make:()=>({set:noop,switchMap:noop,close:noop})};
  context.councilAchievementSpeech=a=>a.title;
  const run=s=>vm.runInContext(s,context);
  for(const name of ['data','core','council-ai','council-memory','council-host','council-ui-dynamic','council-lore',
      'draft','council-archive','council-context','council-personality','council-lens','council-impatience','council-observer','procession','council-admin','council-mulligan','council-achievement-polish','galaxy-profiles','galaxy'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),context,{filename:name+'.js'});
  run("state.seed='council-test'");
  return {run,node,click:id=>node(id).onclick(),frame:()=>node('.pc-frame').innerHTML};
}

test('a full offline draft keeps timers stopped through each reveal, including an interruption and a replay',async()=>{
  const {run,node,click}=rig(['A','B','C']);
  run('begin()');await Promise.resolve();click('[data-exit]');click('[data-next]');
  run(`let legacy=0;showCouncilIntelligence=showCouncilVerdict=()=>legacy++;
    CouncilPersonality.live.incident=(player,n)=>n===2?{title:"Incident",line:"Order",mood:"irritated",ack:true}:null;`);
  for(let i=0;i<3;i++){
    assert.equal(run('councilImpatience.timers[0]'),30000);
    run('selectFaction(state.assignments[state.current].options[0].name);confirmSelection()');
    assert.equal(run('councilImpatience'),null);
    await new Promise(r=>setImmediate(r));
    click('[data-map]');
    await new Promise(r=>setImmediate(r));
    assert.match(node('.gx-info').innerHTML,i===1?/Priority transmission/:/Council assessment/);
    if(i===1)assert.equal(node('[data-read]').textContent,'Duly acknowledged');
    click('[data-map]');click('[data-map]');
    await new Promise(r=>setImmediate(r));
    assert.equal(run('state.picks.length'),i+1);
    assert.equal(run('state.current'),i);
    assert.equal(run('councilImpatience'),null);
    node('[data-next]').disabled=false;
    click('[data-next]');
  }
  assert.equal(run('legacy'),0);
  assert.equal(run('state.phase'),'final');
  assert.equal(run('councilImpatience'),null);
  assert.equal(run('councilLoadStore().events.length'),3);
  assert.equal(node('#stageScreen').inert,false);
});

async function seating(order=false,burn=false){
  const fixture=rig(['Alpha','Beta','Gamma']);
  const {node,run,click}=fixture;
  for(const [id,value] of [['#mulliganDropOrder',order],['#mulliganDropFaction',burn]]){
    node(id).checked=value;node(id).onchange();
  }
  run('begin()');await Promise.resolve();click('[data-exit]');click('[data-next]');
  fixture.lock=()=>run('selectFaction(state.assignments[state.current].options[0].name);confirmSelection()');
  fixture.handoff=()=>{node('[data-next]').disabled=false;click('[data-next]')};
  return fixture;
}
test('a stale reveal cannot undo the previous player and a provisional appeal belongs to the current seat',async()=>{
  const {node,click,run,lock,handoff}=await seating(false,true);
  lock();const stale=node('[data-appeal]').onclick;
  handoff();stale();
  assert.equal(run('state.picks.length'),1);
  const owner=run('state.assignments[1].playerIdx');
  run('selectFaction(state.assignments[1].options[0].name)');
  click('#undoBtn');click('button:last-child');
  assert.equal(run('state.picks.length'),1);
  assert.equal(run('state.assignments[1].options.length'),2);
  assert.equal(run('__councilMulliganDebug.uses()[0]'),owner);
  assert.equal(run('councilLoadStore().events.length'),1);
  assert.equal(run('councilImpatience'),null);
  click('button');
  assert.equal(run('councilImpatience.timers[0]'),30000);
});
for(const drop of [false,true])for(const burn of [false,true]){
  test('locked appeal restores deck and memory, drop='+drop+', burn='+burn,async()=>{
    const {node,click,run,lock}=await seating(drop,burn);
    const owner=run('state.assignments[0].playerIdx'),prior=run('state.assignments[0].options[0].name');
    lock();click('[data-appeal]');
    assert.equal(run('councilLoadStore().events.length'),0);
    assert.equal(run('state.picks.length'),0);
    assert.equal(run('state.current'),0);
    assert.equal(node('#stageScreen').inert,true);
    if(drop)assert.equal(run('state.assignments[0].options.length'),0);
    assert.equal(run('state.assignments['+Number(drop)+'].playerIdx'),owner);
    assert.equal(run('state.assignments['+Number(drop)+'].options.length'),burn?2:3);
    assert.equal(run('state.assignments.flatMap(a=>a.options).map(f=>f.name)').includes(prior),!burn);
    assert.equal(run('councilImpatience'),null);
    assert.equal(run('new Set([...state.factionDeck,...state.assignments.flatMap(a=>a.options)]).size'),run('state.factionDeck.length+state.assignments.flatMap(a=>a.options).length'));
    click('button');assert.equal(run('councilImpatience.timers[0]'),30000);
    assert.equal(node('#stageScreen').inert,false);
    if(drop){
      lock();click('[data-appeal]');
      assert.equal(run('state.assignments[0].playerIdx'),owner);
      assert.equal(run('state.assignments[0].options.length'),burn?2:3);
    }
  });
}
test('second appeal is denied, preserves the lock, and waits for acknowledgement',async()=>{
  const {run,click,lock}=await seating();
  lock();click('[data-appeal]');click('button');
  lock();click('[data-appeal]');
  assert.equal(run('state.current'),0);assert.equal(run('state.picks.length'),1);
  assert.equal(run('councilImpatience'),null);
  click('button');
  assert.equal(run('state.current'),1);
  assert.equal(run('councilImpatience.timers[0]'),30000);
});
test('the final player can appeal before the chamber without dropping below the last seat',async()=>{
  const {run,click,lock,handoff}=await seating(true,true);
  lock();handoff();lock();handoff();lock();click('[data-appeal]');
  assert.equal(run('state.current'),2);
  assert.equal(run('state.picks.length'),2);
  assert.equal(run('state.assignments[2].options.length'),2);
  assert.equal(run('councilLoadStore().events.length'),2);
  click('button');lock();handoff();
  assert.equal(run('state.phase'),'final');
  assert.equal(run('councilLoadStore().events.length'),3);
});

