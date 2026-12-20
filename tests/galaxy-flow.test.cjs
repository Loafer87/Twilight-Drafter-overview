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
    console,crypto,HTMLDialogElement:class{},musicOn:false,queueMicrotask,AbortController,location:{hostname:'test'},
    setTimeout:(_,delay)=>delay,clearTimeout:noop,matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    document:{querySelector:node,createElement:node,addEventListener:noop,
      querySelectorAll:s=>s.startsWith('#names')?names.map(value=>({value})):[],
      body:{...node('body'),append:noop}},
    councilVoiceEnabled:false,councilStopVoice:noop,playCouncilStinger:noop,fetch:async()=>{throw Error('offline')}
  });
  context.window=context;
  context.GalaxySpace={make:()=>({set:noop,switchMap:noop,close:noop})};
  context.councilAchievementSpeech=a=>a.title;
  const run=s=>vm.runInContext(s,context);
  for(const name of ['data','core','council-ai','council-memory','council-host','council-ui-dynamic','council-lore',
      'draft','council-archive','council-context','council-personality','council-lens','council-impatience','council-observer','procession','council-admin','council-achievement-polish','galaxy-profiles','galaxy'])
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
