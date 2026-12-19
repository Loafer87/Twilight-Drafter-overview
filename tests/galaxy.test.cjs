const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function rig(){
  const nodes=new Map(),noop=()=>{},timers=[];
  function create(tag){
    const el={style:{setProperty:noop},classList:{toggle:noop,remove:noop,add:noop},dataset:{},setAttribute:noop,showModal:noop,
      close:noop,remove:noop,focus:noop,addEventListener:noop,replaceChildren(){this.children=[]},children:[],options:[],
      append(child){this.children.push(child);if(tag==='select')this.options.push(...child.children)},prepend(child){this.children.unshift(child)},
      querySelector:node};
    if(tag==='dialog')nodes.set('dialog',el);
    return el;
  }
  function node(id){if(!nodes.has(id))nodes.set(id,create(id));return nodes.get(id)}
  const env=vm.createContext({console,AbortController,councilAchievementSpeech:a=>a.title,location:{hostname:"test"},HTMLDialogElement:class{},Option:class{constructor(label,value){this.value=value}},
    matchMedia:()=>({matches:true}),setTimeout:(fn,ms)=>{timers.push(fn);return timers.length},clearTimeout:noop,
    document:{createElement:create,querySelector:node,querySelectorAll:()=>[],body:create('body')},councilVoiceEnabled:false,musicOn:false,
    councilUiEsc:s=>s,renderFinal:noop,showCeremony:()=>env.classic=true,
    GalaxySpace:{make(){return {set:(profile,pins,map)=>{env.chart={profile,pins,map}},switchMap:noop,close:noop}}}});
  env.window=env;
  const run=code=>vm.runInContext(code,env);
  for(const f of ['data','core','council-ai','council-admin','galaxy-profiles','galaxy'])
    run(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'));
  node('#gx-enabled').checked=true;
  return {node,run,env,timers};
}
test('every draft faction has its own visual and sound profile, without advancing the draft RNG',()=>{
  const {run}=rig();
  const rows=run('factions.map(GalaxyProfiles.of)');
  assert.equal(rows.length,57);
  assert.deepEqual(Array.from(rows.filter(x=>x.warSun),x=>x.signal),['Stellar ignition']);
  assert.equal(new Set(rows.map(x=>x.signal)).size,57);
  assert.equal(new Set(rows.map(x=>x.seed)).size,57);
  assert.equal(new Set(rows.map(x=>x.kind)).size,7);
  assert.ok(rows.every(x=>x.forecast&&/^#[a-f0-9]{6}$/.test(x.tint)&&x.rate>=.93&&x.rate<=1.08));
});
test('the rehearsal supports every faction and two to eight seats with no state mutation',()=>{
  for(let count=2;count<=8;count++){
    const {node,run,env}=rig();
    const before=run('state.players='+count+';JSON.stringify(state)');
    node('#gx-demo').onclick();
    const select=node('select');assert.equal(select.options.length,57);
    for(const choice of select.options){select.value=choice.value;select.onchange()}
    node('[data-map]').onclick();
    for(let i=1;i<count;i++)node('[data-next]').onclick();
    node('[data-next]').onclick();
    assert.equal(env.chart.map,true);
    assert.equal(env.chart.pins.length,count);
    assert.equal(env.chart.pins.filter(p=>p.color).length,count);
    env.chart.pins[0].el.onclick();
    node('[data-next]').onclick();
    assert.equal(run('JSON.stringify(state)'),before);
  }
});
test('live reveal uses the committed seats and continues once',()=>{
  const {node,run,env}=rig();
  run('let calls=0;state.picks=[{playerIdx:0,faction:factions[1]},{playerIdx:1,faction:factions[3]}];const packet={intel:{ctx:{},promise:Promise.resolve({text:"Test"})}}; CouncilGalaxy.transmit(packet,()=>calls++)');
  assert.equal(env.chart.pins.filter(p=>p.color).length,2);
  node('[data-exit]').onclick();node('[data-exit]').onclick();
  assert.equal(run('calls'),1);assert.equal(run('state.picks.length'),2);
  run('state.picks.pop();CouncilGalaxy.transmit(packet,()=>calls++)');
  assert.equal(env.chart.pins.filter(p=>p.color).length,1);
  node('dialog').oncancel({preventDefault(){}});
  assert.equal(run('calls'),1);
  node('dialog').oncancel({preventDefault(){}});
  assert.equal(run('calls'),2);
  node('#gx-enabled').checked=false;
  assert.equal(run('CouncilGalaxy.enabled()'),false);
});
test('forecast uses actual opponents, and final chamber can reopen the briefing',()=>{
  const {run,node}=rig();
  run('state.names=["A","B"];state.picks=[{playerIdx:0,faction:factions[4]},{playerIdx:1,faction:factions[8]}];renderFinal()');
  node('.gx-pins').children[0].onclick();
  assert.match(node('.gx-info').innerHTML,/Watch B.*Mentak/);
  node('[data-next]').onclick();
  node('#stageScreen .stage-actions').children[0].onclick();
  assert.equal(node('[data-next]').textContent,'Return to chamber');
});

const tick=()=>new Promise(r=>setImmediate(r));
test('live lock automatically plays the ruling, awards, then verdict without ever opening the classic UI',async()=>{
  const {node,run,env,timers}=rig();
  run(fs.readFileSync(path.join(__dirname,'..','draft.js'),'utf8'));
  const speech=[];
  Object.assign(env,{
    CouncilPersonality:{live:null},councilStopVoice:()=>{},councilFetchSpeechBytes:async()=>new ArrayBuffer(10),
    councilSpeak:(text,mode,end,start)=>{speech.push({text,mode,end});start()},
    councilRecordPick:()=>({title:'Filed',copy:'First',reward:'Some glory'}),
    councilEventId:()=>1,councilRestoreMusic:()=>{},prepareCouncilReaction:()=>({ctx:{councilMood:'unstable'},promise:Promise.resolve({title:'Live',text:'Ruling',achievement:{title:'Bonus'}})}),
    prepareCouncilVerdict:()=>({ctx:{},promise:Promise.resolve({title:'Prediction',text:'Verdict'})})
  });
  run(`let advances=0;renderFinal=()=>advances++;state.players=2;state.current=1;
    state.picks=[{playerIdx:0,faction:factions[0]}];state.assignments=[{}, {playerIdx:1,options:[factions[3]]}];
    councilVoiceEnabled=true;state.selected=factions[3].name;confirmSelection();confirmSelection()`);
  assert.equal(run('state.picks.length'),2);
  assert.equal(node('#stageScreen').inert,true);
  assert.equal(speech.length,0);
  await tick();
  timers.at(-1)();
  await tick();
  const info=()=>node('.gx-info').innerHTML;
  assert.match(info(),/unstable.*Council assessment.*Live.*Ruling/s);
  for(const title of ['Filed','Bonus','Prediction']){
    speech.at(-1).end();timers.at(-1)();await tick();
    assert.match(info(),new RegExp(title));
    assert.equal(run('state.current'),1);
  }
  assert.deepEqual(speech.map(s=>s.mode),['pick','achievement','achievement','verdict']);
  speech.at(-1).end();
  assert.equal(node('[data-read]').textContent,'Replay Council');
  node('[data-read]').onclick();assert.equal(speech.at(-1).text,'Ruling');
  assert.equal(run('state.picks.length'),2);
  node('[data-next]').onclick();node('[data-exit]').onclick();
  assert.equal(run('advances'),1);
  assert.equal(node('#stageScreen').inert,false);
});
test('silent rehearsals auto-advance to the award, and late dialogue cannot interrupt the next seat',async()=>{
  const {node,run,timers,env}=rig();
  node('#gx-demo').onclick();
  await tick();timers.at(-1)();await tick();
  assert.match(node('.gx-info').innerHTML,/proportionate response/);
  timers.at(-1)();await tick();
  timers.at(-1)();await tick();
  assert.match(node('.gx-info').innerHTML,/Achievement unlocked/);
  node('[data-exit]').onclick();
  run(`let finish;state.picks=[{playerIdx:0,faction:factions[3]}];
    CouncilGalaxy.transmit({intel:{ctx:{},promise:new Promise(r=>finish=r)}},()=>{})`);
  node('[data-map]').onclick();node('[data-exit]').onclick();
  run('finish({text:"obsolete"})');await tick();
  assert.doesNotMatch(node('.gx-info').innerHTML,/obsolete/);
});

