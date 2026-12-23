const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');

function scene(provider='cartesia'){
  const noop=()=>{},calls=[],starts=[],timers=new Map();
  const buffer=(channels,n,rate)=>{
    const data=Array.from({length:channels},()=>new Float32Array(n));
    return {getChannelData:i=>data[i],sampleRate:rate,duration:n/rate};
  };
  const audioCtx={
    destination:{},createBuffer:buffer,
    async decodeAudioData(){
      const clip=buffer(1,8000,8000);
      for(let i=1600;i<5600;i++)clip.getChannelData(0)[i]=.4*Math.sin(i/6);
      return clip;
    },
    createBufferSource:()=>({connect:noop,disconnect:noop,stop:noop,start(){starts.push(this.buffer)},playbackRate:{}}),
    createGain:()=>({gain:{},connect:noop,disconnect:noop}),
    createDynamicsCompressor:()=>({threshold:{},knee:{},ratio:{},attack:{},release:{},connect:noop})
  };
  const ctx=vm.createContext({
    location:{hostname:'preview'},localStorage:{getItem:()=>null},$:()=>null,console,
    showCouncilIntelligence:noop,showCouncilOpening:noop,showCouncilVerdict:noop,AbortSignal,AbortController,
    ensureAudio:noop,duckMusic:noop,audioCtx,performance:{now:()=>0},window:{},
    setTimeout:(f,t)=>{timers.set(t,f);return t},clearTimeout:t=>timers.delete(t),
    fetch:async(url,opts)=>{
      calls.push(JSON.parse(opts.body));
      return {ok:true,headers:{get:()=>provider},arrayBuffer:async()=>new ArrayBuffer(4)};
    }
  });
  for(const file of ['council-voice.js','alliance/announcer.js'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),ctx);
  const box={open:true,querySelector:()=>null};
  const play=async()=>{const fn=timers.get(680);timers.delete(680);await fn?.();await new Promise(r=>setImmediate(r))};
  return {calls,starts,box,play,a:ctx.window.AllianceAnnouncer,mute:()=>vm.runInContext('councilVoiceEnabled=false',ctx)};
}
test('VS uses one pre-rendered stereo shout at impact, reusing it on replay',async()=>{
  const {a,calls,starts,box,play}=scene();
  await a.warm();a.cue(box);
  assert.equal(starts.length,0);
  await play();
  assert.equal(starts.length,1);
  assert.match(calls[0].text,/angry.*FIGHT!/);
  const l=starts[0].getChannelData(0),r=starts[0].getChannelData(1);
  assert.ok(l.every(x=>Math.abs(x)<1));
  assert.ok(l.slice(0,800).some(x=>Math.abs(x)>.3));
  assert.ok(l.some((x,i)=>Math.abs(x-r[i])>.01));
  a.cue(box);await play();
  assert.equal(starts.length,2);assert.equal(calls.length,1);
});
test('the fallback performs the plain word without voice markup',async()=>{
  const {a,calls,starts,box,play}=scene('openai-fallback');
  await a.warm();a.cue(box);await play();
  assert.equal(calls.at(-1).text,'FIGHT!');assert.equal(starts.length,1);
});
test('closing, replaying or muting before impact cancels the shout',async()=>{
  for(const action of ['close','restart','mute']){
    const {a,starts,box,play,mute}=scene();
    await a.warm();const cancel=a.cue(box);
    if(action==='close')box.open=false;
    if(action==='restart')cancel();
    if(action==='mute')mute();
    await play();assert.equal(starts.length,0);
  }
});

function faceOff(voice=true,withHost=false){
  const nodes={},classes=new Set(),timers=new Map(),lines=[],events=[];
  const noop=()=>{};
  const box={
    style:{setProperty:noop},classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),add:k=>classes.add(k),remove:(...a)=>a.forEach(k=>classes.delete(k))},
    querySelector:k=>nodes[k]??={},setAttribute:noop,showModal(){this.open=true},
    close(){this.open=false;this.onclose()},remove:noop
  };
  const context=vm.createContext({
    window:{AllianceFire(){events.push('flames')},AllianceAnnouncer:{warm:noop,cue(){events.push('shout');return noop}}},
    document:{createElement:()=>box,body:{append:noop}},Alliance:{esc:String,colour:String},
    AllianceIntel:{},CouncilSignal:{play:t=>{events.push(t)}},AbortController,initials:String,
    councilRemoteReaction:noop,councilStopVoice:noop,councilRestoreMusic:noop,councilVoiceEnabled:voice,
    councilFetchSpeechBytes:async text=>text,factions:[],
    councilSpeak(text,mode,end,start,fail,prepared,_,mood){lines.push({text,end,start,fail,prepared,mood});start()},
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms},clearTimeout:ms=>timers.delete(ms)
  });
  if(withHost)vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/hype.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/protocol.js'),'utf8'),context);
  context.window.Protocol.reveal([{name:'Dawn',seats:[0,1]},{name:'Dusk',seats:[2,3]}],
    ['Alpha','Beta','Gamma','Delta'].map(name=>({name,faction:'Sample'})));
  return {classes,lines,events,box,recast:()=>nodes['[data-cast]'].onclick(),next:()=>nodes['[data-next]'].onclick(),replay:()=>nodes['[data-repeat]'].onclick(),
    run:ms=>{const fn=timers.get(ms);timers.delete(ms);fn()}};
}
test('the full introduction ends before the single flaming VS and shout',async()=>{
  const {classes,lines,events,run}=faceOff();
  assert.match(lines[0].text,/Dawn. Alpha and Beta/);
  lines[0].end();run(700);
  assert.match(lines[1].text,/Dusk. Gamma and Delta/);
  lines[1].end();run(700);
  assert.equal(lines[2].text,'Dawn versus Dusk. Galactic deathmatch.');
  assert.equal(await lines[2].prepared,lines[2].text);
  assert.ok(classes.has('ap-intro'));
  assert.deepEqual(events,['choir','warp','duel']);
  lines[2].end();lines[2].end();run(1310);
  assert.ok(!classes.has('ap-intro'));
  assert.deepEqual(events,['choir','warp','duel','flames','shout','impact']);
});
test('replay and close invalidate queued matchup callbacks',()=>{
  const {next,replay,box,lines,events}=faceOff();
  next();next();replay();lines[2].end();
  next();next();box.close();lines[5].end();
  assert.ok(!events.includes('shout')&&!events.includes('flames'));
});
test('unavailable narration and voice-off mode both release the finale',()=>{
  const on=faceOff();on.next();on.next();on.lines[2].fail();assert.ok(on.events.includes('flames'));
  const off=faceOff(false);off.next();off.next();off.run(1310);
  assert.equal(off.lines.length,0);
  assert.deepEqual(off.events,['choir','warp','duel','flames','impact']);
});

test('one personality serves the full card, Replay keeps its performance and New announcer replaces it',async()=>{
  const {lines,events,run,recast,replay,box}=faceOff(true,true);
  const ready=()=>new Promise(r=>setImmediate(r));
  await ready();
  lines[0].end();run(700);await ready();
  lines[1].end();run(700);await ready();
  assert.equal(new Set(lines.map(l=>l.mood)).size,1);
  assert.match(lines[2].text,/Dawn versus Dusk\. Galactic deathmatch\.$/);
  assert.equal(await lines[2].prepared,lines[2].text);
  lines[2].end();run(1310);
  assert.deepEqual(events,['choir','warp','duel','flames','shout','impact']);
  replay();await ready();
  assert.equal(lines[3].prepared,lines[0].prepared);
  assert.equal(lines[3].text,lines[0].text);
  recast();await ready();
  assert.notEqual(lines[4].mood,lines[3].mood);
  box.close();
});
