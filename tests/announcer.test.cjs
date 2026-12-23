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
