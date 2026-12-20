const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const load=file=>fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8');
const roster=['First','Second','Third'].map((name,i)=>({name,faction:'Faction '+i}));
const game=()=>({practice:true,round:1,vp:[0,0,0],roster,log:[],session:'now',fxVolume:55});
function env(extra={}){
  const ctx=vm.createContext({...extra});ctx.window=ctx;
  for(const file of ['archives/ledger','live/director','live/signal'])vm.runInContext(load(file),ctx);
  return ctx;
}
test('all six topics vary and use the selected name without touching the game',()=>{
  const g=game(),d=env().CouncilDirector.open(g);
  for(let kind=0;kind<6;kind++)for(const mode of ['news','roast','nuclear']){
    const action={i:2,kind,mode};
    const first=d.cue(action),second=d.cue(action);
    assert.match(first.line,/Third/);assert.notEqual(first.line,second.line);
    assert.equal(first.style,mode);
  }
  for(const cmd of [{mode:'nuclear',kind:0,i:5},{mode:'news',kind:-1,i:1},{mode:'other',kind:1,i:1}])assert.equal(d.cue(cmd),null);
  assert.deepEqual(g,game());
});
test('real rivalries use confirmed completed games, stable profiles and current names',()=>{
  const g={...game(),practice:false};
  const players=roster.map((p,i)=>({...p,profileId:'p'+i}));
  const report={id:'e',seat:0,other:1,kind:2,round:4,confirmed:false,status:'aired'};
  const past={id:'then',completedAt:1,status:'complete',winnerId:'p1',players,live:{roster,log:[report]}};
  const data={profiles:players.map(p=>({id:p.profileId,displayName:p.name})),sessions:[past,{id:'now',players}],achievements:{}};
  const api=env({councilLoadStore:()=>data}).CouncilDirector;
  const e={seat:1,other:0,kind:11};
  assert.equal(api.open(g).incident(e).style,'news');
  report.confirmed=true;
  const d=api.open(g);
  assert.equal(d.incident(e).style,'rival');
  const callback=d.incident(e).prefix;
  assert.match(callback,/round 4 of a previous game/);
  assert.match(callback,/extortion/i);
  assert.doesNotMatch(callback,/First|Second/);
  assert.equal(d.incident({...e,other:2}).style,'news');
  assert.equal(d.incident({...e,kind:10}),null);
  assert.equal(d.cue({mode:'grudge',kind:0,i:2}),null);
  g.bulletins=false;assert.equal(d.incident(e),null);
  past.practice=true;assert.equal(api.open(g).grudges().length,0);
});
test('rehearsal uses a fictional rivalry and same-night grudges disappear on undo',()=>{
  const g=game(),d=env({councilLoadStore:()=>{throw Error('private')}}).CouncilDirector.open(g);
  assert.equal(d.incident({seat:2,other:1,kind:0}).style,'rival');
  const x={seat:0,other:2,kind:0,confirmed:true,status:'aired',round:1};
  g.log.push(x);
  assert.match(d.cue({mode:'grudge',i:0,kind:1}).line,/of this game/);
  x.confirmed=false;
  assert.equal(d.cue({mode:'grudge',i:0,kind:1}),null);
});
test('dynamic score respects both VP and round, off, interruption, and restoration',()=>{
  const tracks=[],cuts=[],g=game();
  const {CouncilSignal,CouncilDirector}=env({musicOn:false,soundtrackCurrent:'event',setSoundtrack:key=>tracks.push(key),hushScore:value=>cuts.push(value)});
  const d=CouncilDirector.open(g),bus=CouncilSignal.open(g,d);
  bus.update(false);assert.equal(d.level(),0);
  g.round=3;bus.update(false);assert.equal(d.level(),1);
  g.vp[0]=8;bus.update(false);assert.equal(d.level(),2);
  assert.deepEqual(tracks,['event','cathedral']);
  g.adaptive=false;bus.update(false);assert.equal(tracks.at(-1),'event');
  bus.sound('override');bus.release();bus.close();assert.deepEqual(cuts,[true,false]);
  assert.equal(bus.valid('override'),false);
});
test('each original cue schedules audio and has an immediate stop handle',()=>{
  let starts=0,stops=0;
  const param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}});
  const node=()=>({gain:param(),frequency:param(),threshold:{},ratio:{},Q:{},connect(){},disconnect(){},start(){starts++},stop(){stops++}});
  const audioCtx={currentTime:0,createOscillator:node,createGain:node,createBufferSource:node,createBiquadFilter:node,createDynamicsCompressor:node,
    sampleRate:8000,createBuffer:(channels,n)=>({getChannelData:()=>new Float32Array(n)})};
  const {CouncilSignal}=env({ensureAudio(){},audioCtx});
  for(const cue of ['gavel','duel','choir','dispatch','impact','warp','override','pulse','siege']){
    const before=starts,stop=CouncilSignal.play(cue,65);
    assert.ok(starts>before);
    const prior=stops;stop();assert.equal(stops-prior,starts-before);
    assert.equal(CouncilSignal.play(cue,0),undefined);
  }
});

test('live table decodes each stereo asset once, uses the matching buffer and leaves room for speech',async()=>{
  const calls=[],sources=[],fades=[],ducks=[];
  const audioCtx={currentTime:0,destination:{},decodeAudioData:async file=>({file,duration:5}),
    createBufferSource:()=>({connect(){},disconnect(){},start(){sources.push(this)},stop(){this.onended()}}),
    createGain:()=>({connect(){},disconnect(){},gain:{setValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){},
      exponentialRampToValueAtTime(value,time){fades.push([value,time])}}})};
  const {CouncilSignal}=env({audioCtx,ensureAudio(){},hushScore(){},AbortSignal,duckMusic:n=>ducks.push(n),
    fetch:async file=>{
      calls.push(file);
      const data=fs.readFileSync(path.join(__dirname,'..',file));
      assert.ok(data.length>50000);
      return {ok:true,arrayBuffer:async()=>file};
    }});
  const bus=CouncilSignal.open(game());
  assert.equal(bus.status(),'Loading');
  await CouncilSignal.preload();
  assert.equal(bus.status(),'Ready');
  assert.equal(calls.length,7);
  for(const key of ['impact','duel','choir','gavel','warp','dispatch','override']){
    bus.sound(key,key==='override'||key==='dispatch');
    assert.equal(sources.at(-1).buffer.file,'/live/sfx/'+key+'.mp3');
    bus.volume(42);
    bus.release();
  }
  assert.deepEqual(fades,[[.17,.56],[.17,1.46]]);
  assert.deepEqual(ducks,[3.55,3.55,3.55,3.55,3.55,.95]);
  assert.equal(sources.length,7);
  bus.close();
});
