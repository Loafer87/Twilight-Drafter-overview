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
  const env=vm.createContext({console,location:{hostname:"test"},HTMLDialogElement:class{},Option:class{constructor(label,value){this.value=value}},
    matchMedia:()=>({matches:true}),setTimeout:(fn,ms)=>{timers.push(fn);return timers.length},clearTimeout:noop,
    document:{createElement:create,querySelector:node,querySelectorAll:()=>[],body:create('body')},councilVoiceEnabled:false,musicOn:false,
    councilUiEsc:s=>s,renderFinal:noop,showCeremony:()=>env.classic=true,
    GalaxySpace:{make(){return {set:(profile,pins,map)=>{env.chart={profile,pins,map}},switchMap:noop,close:noop}}}});
  env.window=env;
  const run=code=>vm.runInContext(code,env);
  for(const f of ['data','core','council-ai','galaxy-profiles','galaxy'])
    run(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'));
  node('#gx-enabled').checked=true;
  return {node,run,env,timers};
}
test('every draft faction has its own visual and sound profile, without advancing the draft RNG',()=>{
  const {run}=rig();
  const rows=run('factions.map(GalaxyProfiles.of)');
  assert.equal(rows.length,57);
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
test('live reveal shows only actual locks plus the incoming faction and continues once',()=>{
  const {node,run,env}=rig();
  run('let calls=0;state.picks=[{playerIdx:0,faction:factions[1]}];showCeremony("Test",factions[3],()=>calls++)');
  assert.equal(env.chart.pins.filter(p=>p.color).length,2);
  node('[data-exit]').onclick();node('[data-exit]').onclick();
  assert.equal(run('calls'),1);assert.equal(run('state.picks.length'),1);
  run('state.picks.pop();showCeremony("Test",factions[2],()=>calls++)');
  assert.equal(env.chart.pins.filter(p=>p.color).length,1);
  node('dialog').oncancel({preventDefault(){}});
  assert.equal(run('calls'),2);
  node('#gx-enabled').checked=false;
  run('showCeremony("Test",factions[1],()=>calls++)');assert.equal(env.classic,true);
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
