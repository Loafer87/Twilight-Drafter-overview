const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');

function scene(provider='cartesia'){
  const noop=()=>{},calls=[],starts=[],timers=new Map();
  const buffer=(channels,n,rate)=>{
    const data=Array.from({length:channels},()=>new Float32Array(n));
    return {length:n,numberOfChannels:channels,getChannelData:i=>data[i],sampleRate:rate,duration:n/rate};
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
  const play=async()=>{const fn=timers.get(0);timers.delete(0);await fn?.();await new Promise(r=>setImmediate(r))};
  return {ctx,calls,starts,box,play,a:ctx.window.AllianceAnnouncer,mute:()=>vm.runInContext('councilVoiceEnabled=false',ctx)};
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

function faceOff(voice=true,withHost=false,count=2,delayTitle=false){
  const nodes={},classes=new Set(),timers=new Map(),lines=[],events=[];
  const noop=()=>{};
  const box={
    style:{setProperty(k,v){this[k]=v}},classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),add:k=>classes.add(k),remove:(...a)=>a.forEach(k=>classes.delete(k))},
    querySelector:k=>nodes[k]??={},setAttribute:noop,showModal(){this.open=true},
    close(){this.open=false;this.onclose()},remove:noop
  };
  const context=vm.createContext({
    window:{AllianceFire(){events.push('flames')},AllianceAnnouncer:{warm:noop,cue(){events.push('shout');return noop}}},
    Image:class{},document:{createElement:()=>box,body:{append:noop}},Alliance:{esc:String,colour:String},
    AllianceIntel:{},CouncilSignal:{play:t=>{events.push(t)}},AbortController,initials:String,
    councilRemoteReaction:noop,councilStopVoice:noop,councilRestoreMusic:noop,councilVoiceEnabled:voice,
    councilFetchSpeechBytes:async text=>text,factions:[],
    councilSpeak(text,mode,end,start,fail,prepared,_,mood){lines.push({text,end,start,fail,prepared,mood});if(!delayTitle||text!=='Galactic Deathmatch!')start('ai',1.6)},
    setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms},clearTimeout:ms=>timers.delete(ms)
  });
  if(withHost)vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/hype.js'),'utf8'),context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/protocol.js'),'utf8'),context);
  const teams=['Dawn','Dusk','Night','Solstice'].slice(0,count).map((name,i)=>({name,seats:[2*i,2*i+1]}));
  context.window.Protocol.reveal(teams,
    ['Alpha','Beta','Gamma','Delta','Echo','Foxtrot','Golf','Hotel'].slice(0,count*2).map(name=>({name,faction:'Sample'})));
  return {classes,lines,events,box,timers,nodes,recast:()=>nodes['[data-cast]'].onclick(),next:()=>nodes['[data-next]'].onclick(),replay:()=>nodes['[data-repeat]'].onclick(),
    run:ms=>{const fn=timers.get(ms);timers.delete(ms);fn()}};
}
test('the title starts the collision, the punch lands and one shout immediately follows',async()=>{
  const {classes,lines,events,run,box,nodes}=faceOff(true,false,2,true);
  assert.match(lines[0].text,/Dawn. Alpha and Beta/);
  lines[0].end();run(700);
  assert.match(lines[1].text,/Dusk. Gamma and Delta/);
  lines[1].end();run(700);
  assert.ok(classes.has('ap-matchup'));
  assert.equal(lines[2].text,'Dawn versus Dusk.');
  assert.equal(await lines[2].prepared,lines[2].text);
  assert.ok(classes.has('ap-intro'));
  assert.deepEqual(events,['choir','warp']);
  lines[2].end();lines[2].end();
  assert.ok(classes.has('ap-forecast')&&!classes.has('ap-title'));
  assert.equal(lines[3].text,'Galactic Deathmatch!');
  assert.equal(await lines[3].prepared,lines[3].text);
  lines[3].start('ai',2.27);
  assert.equal(box.style['--collision'],'2270ms');
  assert.ok(classes.has('ap-title')&&!classes.has('ap-forecast'));
  assert.match(nodes.main.innerHTML,/gauntlet.webp/);
  assert.equal(events.at(-1),'duel');
  run(1780);
  assert.equal(events.at(-1),'impact');
  assert.ok(!events.includes('shout'));
  lines[3].end();lines[3].end();
  assert.ok(!classes.has('ap-intro'));
  assert.deepEqual(events,['choir','warp','duel','impact','flames','shout']);
});
test('replay and close invalidate queued matchup, impact and title callbacks',()=>{
  const {next,replay,box,lines,events,timers}=faceOff();
  next();next();replay();lines[2].end();
  next();next();lines[5].end();
  const late=timers.get(1110);
  box.close();late();lines[6].end();
  assert.ok(!events.includes('shout')&&!events.includes('flames')&&!events.includes('impact'));
});
test('unavailable narration and voice-off mode both release the finale in order',()=>{
  const on=faceOff(true,false,2,true);on.next();on.next();on.lines[2].end();on.lines[3].fail();
  assert.equal(on.box.style['--collision'],'1200ms');
  on.run(710);on.run(1200);assert.ok(on.events.includes('flames'));
  const off=faceOff(false);off.next();off.next();off.run(1250);off.run(710);off.run(1200);
  assert.equal(off.lines.length,0);
  assert.deepEqual(off.events,['choir','warp','duel','impact','flames']);
});
const ready=()=>new Promise(r=>setImmediate(r));
for(const count of [2,3,4])test(count+' teams wait for the last description, then collide during the title before one shout',async()=>{
  const {lines,events,run,recast,replay,box,classes}=faceOff(true,true,count);
  await ready();
  for(let i=0;i<count;i++){
    lines[i].end();run(700);await ready();
  }
  assert.equal(new Set(lines.map(l=>l.mood)).size,1);
  assert.ok(classes.has('ap-forecast'));
  assert.doesNotMatch(lines[count].text,/versus|deathmatch|fight!/i);
  assert.ok(!events.includes('duel'));
  lines[count].end();
  assert.ok(!events.includes('duel'));
  assert.ok(classes.has('ap-forecast')&&classes.has('ap-matchup'));
  assert.equal(lines[count+1].text.split(' versus ').length,count);
  lines[count+1].end();
  assert.ok(classes.has('ap-title'));
  assert.equal(lines[count+2].text,'Galactic Deathmatch!');
  assert.equal(events.at(-1),'duel');
  run(1110);lines[count+2].end();
  assert.equal(events.filter(e=>e==='shout').length,1);
  assert.equal(events.includes('flames'),count===2);
  replay();await ready();
  assert.equal(lines.at(-1).prepared,lines[0].prepared);
  assert.equal(lines.at(-1).text,lines[0].text);
  recast();await ready();
  assert.notEqual(lines.at(-1).mood,lines[0].mood);
  box.close();
});
test('a muted forecast remains readable before the two panels arrive',async()=>{
  const {classes,events,next,timers,run}=faceOff(false,true);
  next();next();await ready();
  assert.ok(classes.has('ap-forecast')&&!events.includes('duel'));
  const [delay]=timers.keys();assert.ok(delay>=3100);
  run(delay);assert.ok(classes.has('ap-matchup'));
});

test('trim only outside the call, keeping consonant margins and the full spoken duration',async()=>{
  const {a,ctx,starts}=scene();
  const take=await a.prepareCall(new ArrayBuffer(4));
  assert.ok(Math.abs(take.buffer.duration-.59)<.001);
  const samples=take.buffer.getChannelData(0);
  assert.ok(samples.slice(0,275).every(x=>x===0));
  assert.ok(samples.slice(-438).every(x=>x===0));
  assert.ok(samples.slice(279,320).some(x=>Math.abs(x)>.3));
  let duration;
  await ctx.councilSpeak('Galactic Deathmatch!','arena',null,(_,s)=>duration=s,null,take,'','legend');
  assert.equal(starts[0],take.buffer);
  assert.equal(duration,take.buffer.duration);
});
test('all five announcers keep their native pitch and server direction, standard verdict rate is unchanged',async()=>{
  const {ctx,calls}=scene();
  for(const mood of ['ring','blood','legend','clerk','glitch']){
    let duration;
    await ctx.councilSpeak('Vanguard versus Eclipse.','arena',null,(_,s)=>duration=s,null,null,'',mood);
    assert.equal(duration,1);
    assert.equal(calls.at(-1).mode,'verdict');
  }
  assert.equal(new Set(calls.map(v=>v.directorMode)).size,5);
  let normal;
  await ctx.councilSpeak('Verdict','verdict',null,(_,s)=>normal=s,null,null,'','legend');
  assert.equal(normal,1/.91);
});
test('fire is primed offstage and can be stopped without leaving a draw loop',()=>{
  const noop=()=>{},pending=new Map();let reads=0;
  const context=vm.createContext({window:{},matchMedia:()=>({matches:false}),performance:{now:()=>42},
    requestAnimationFrame:f=>{pending.set(1,f);return 1},cancelAnimationFrame:id=>pending.delete(id)});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../alliance/fire.js'),'utf8'),context);
  const pixels=()=>({data:new Uint8ClampedArray(256*224*4)});
  const canvas={isConnected:true,getContext:()=>({clearRect:noop,fillText:noop,createImageData:pixels,
    measureText:()=>({actualBoundingBoxAscent:63,actualBoundingBoxDescent:0}),
    getImageData:()=>{reads++;return pixels()}})};
  const ignite=context.window.AllianceFire.prepare(canvas);
  assert.equal(reads,1);assert.equal(pending.size,0);
  const stop=ignite();
  assert.equal(reads,1);assert.equal(pending.size,1);
  stop();assert.equal(pending.size,0);
});
