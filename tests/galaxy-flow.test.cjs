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
      'draft','council-archive','council-context','council-personality','council-lens','council-impatience','council-observer','procession','council-admin','tribunal','council-mulligan','council-achievement-polish','galaxy-profiles','galaxy'])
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

async function seating(order=false,burn=false,mode="classic"){
  const fixture=rig(['Alpha','Beta','Gamma']);
  const {node,run,click}=fixture;
  click('#tr-'+mode);
  if(mode==='classic')for(const [id,value] of [['#mulliganDropOrder',order],['#mulliganDropFaction',burn]]){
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
test('second appeal waits for consent, replaces the lock once and files the achievement',async()=>{
  const {run,click,lock,handoff}=await seating();
  lock();click('[data-appeal]');click('button');
  lock();click('[data-appeal]');
  assert.equal(run('state.current'),0);assert.equal(run('state.picks.length'),1);
  assert.equal(run('councilImpatience'),null);
  const old=run('state.picks[0].faction.name');
  click('button:last-child');
  assert.equal(run('state.picks.length'),0);
  assert.equal(run('councilLoadStore().events.length'),0);
  click('button');
  assert.equal(run('state.picks.length'),1);
  assert.notEqual(run('state.picks[0].faction.name'),old);
  assert.equal(run('councilLoadStore().events.length'),1);
  assert.equal(run('councilHistoryFor(playerName(state.picks[0].playerIdx)).achievements.some(a=>a.title==="Died on This Hill")'),true);
  assert.equal(run('councilImpatience'),null);
  handoff();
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


function forceWheel(f,i){
  const {node}=f;
  node('#tr-w'+i).value=100;node('#tr-w'+i).onchange();
  for(let j=0;j<7;j++)if(i!==j){
    node('#tr-w'+j).value=0;node('#tr-w'+j).onchange();
  }
}
for(const [i,id,n,pos] of [[0,'fee',2,0],[1,'drop',3,1],[2,'gross',2,1],[3,'exile',3,2],[4,'force',1,0],[5,'mercy',3,0],[6,'divine',4,0]]){
  test('full draft after '+id+' returns rejected cards, preserves speaker and draws fresh',async()=>{
    const f=await seating(false,false,'chaos'),{run,click,lock,handoff}=f;
    forceWheel(f,i);
    run('const owner=state.assignments[0], old=owner.options.slice()');
    if(i%2){lock();click('[data-appeal]')}else click('#undoBtn');
    click('button:last-child');
    assert.equal(run('owner.tribunal.id'),id);
    assert.equal(run('owner.pos'),pos);
    assert.equal(run('owner.speaker'),true);
    assert.equal(run('councilImpatience'),null);
    assert.equal(run('state.picks.length'),0);
    assert.equal(run('old.every(f=>state.factionDeck.includes(f))'),true);
    click('button');
    for(let j=0;j<3;j++){
      if(j===pos){
        assert.equal(run('owner.options.length'),n);
        assert.equal(run('owner.options.some(f=>old.includes(f))'),false);
      }
      if(i!==4||j)lock();
      assert.equal(run('state.picks.length'),j+1);
      assert.equal(run('councilImpatience'),null);
      handoff();
    }
    assert.equal(run('state.phase'),'final');
    assert.equal(run('new Set([...state.picks.map(p=>p.faction),...state.factionDeck]).size'),30);
    assert.equal(run('councilCurrentSession().players[owner.pos].tribunal.id'),id);
    assert.equal(run('councilLoadStore().events.length'),3);
    assert.equal(run('Tribunal.history(councilCurrentSession().players[owner.pos].profileId).games'),0);
  });
}
test('weights match standard odds and exclude both rewards in Merciless',async()=>{
  const {run}=await seating(false,false,'chaos');
  assert.equal(run("Tribunal.odds({mode:'chaos'}).map(c=>c.chance*100).join()"),'25,20,20,10,10,10,5');
  assert.equal(run("Tribunal.odds({mode:'merciless'}).map(c=>c.id).join()"),'fee,drop,gross,exile,force');
  assert.equal(run("Tribunal.roll({mode:'merciless',weights:[0,0,0,0,0,0,10]},()=>.999).id"),'force');
});
test('three successive exiles leave a legal hand, final player stays last when already there',async()=>{
  const f=await seating(false,false,'chaos'),{run,click,lock,handoff}=f;
  forceWheel(f,3);
  for(let i=0;i<3;i++){
    click('#undoBtn');click('button:last-child');click('button');
    assert.equal(run('state.assignments[0].options.length'),3);
  }
  for(let i=0;i<3;i++){lock();handoff()}
  assert.equal(run('state.phase'),'final');
  assert.equal(run('councilCurrentSession().players.every(p=>p.tribunal.id==="exile")'),true);
  assert.equal(run("Tribunal.sentence(Tribunal.cases[3],1,2,3).to"),2);
});
test('rejected return, recorded win and result correction are tied to the original profiles',async()=>{
  const f=await seating(false,false,'chaos'),{run,click,lock,handoff}=f;
  forceWheel(f,5);click('#undoBtn');click('button:last-child');click('button');
  lock();run('const back=state.factionDeck.findIndex(f=>state.assignments[0].tribunal.rejected.includes(f.name));state.factionDeck.unshift(state.factionDeck.splice(back,1)[0])');
  handoff();
  assert.match(run('councilContext(state.assignments[1],state.assignments[1].options[0]).tribunalStory.title'),/The Rejected Return/);
  lock();handoff();lock();handoff();
  run('councilPushSharedBanana=()=>{};const sess=councilCurrentSession(),pid=sess.players[0].profileId; councilCompleteSession(sess.id,{winnerId:sess.players[1].profileId})');
  assert.match(run('Tribunal.precedent(sess.players[0].name)'),/won with/);
  assert.equal(run('Tribunal.history(pid).clemency'),1);
  assert.equal(run('Tribunal.history(pid).wins'),0);
  run('councilCompleteSession(sess.id,{winnerId:pid})');
  assert.equal(run('Tribunal.history(pid).wins'),1);
  assert.equal(run('Tribunal.history(pid).games'),1);
  assert.doesNotMatch(run('Tribunal.precedent(sess.players[0].name)'),/won with/);
});

test('the last seat can surrender an unselected hand and appeal again without transferring a turn',async()=>{
  const f=await seating(false,false,'chaos'),{click,run,lock,handoff,node}=f;
  forceWheel(f,1);
  lock();handoff();lock();handoff();
  run('const firstHand=state.assignments[2].options.slice()');
  click('#undoBtn');click('button:last-child');click('button');
  assert.equal(run('state.current'),2);
  assert.equal(run('state.assignments[2].options.some(f=>firstHand.includes(f))'),false);
  click('#undoBtn');click('button:last-child');click('button');
  assert.equal(run('state.picks.length'),3);
  assert.equal(run('councilCurrentSession().players[2].tribunal.second'),true);
  assert.equal(node('[data-appeal]').hidden,true);
  assert.equal(run('councilImpatience'),null);
  handoff();
  assert.equal(run('state.phase'),'final');
  assert.equal(run('councilLoadStore().events.length'),3);
});
test('a minimal base pool never repeats a surrendered card for a five-choice final seat',async()=>{
  const {run}=await seating(false,false,'chaos');
  run(`const base=factions.filter(f=>f.exp==='base'),last={playerIdx:7,options:base.slice(7,12)};
       state.factionDeck=base.slice(12);
       const p=Tribunal.sentence(Tribunal.cases[6],5,7,8);
       Tribunal.release(last,p);Tribunal.deal(last)`);
  assert.equal(run('last.options.length'),5);
  assert.equal(run('last.options.some(f=>p.rejected.includes(f.name))'),false);
});
