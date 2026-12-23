// Pre-rendered stereo effects. The adaptive pulse and offline backup use Web Audio.
window.CouncilSignal=(()=>{
  const pads=['gavel','duel','choir','impact','dispatch','warp'];
  const clips=[...pads,'override'],ready=new Map(),loading=new Map();
  function load(key){
    if(ready.has(key))return Promise.resolve();
    if(loading.has(key))return loading.get(key);
    const task=Promise.resolve().then(async()=>{
      const r=await fetch('/live/sfx/'+key+'.mp3',{signal:AbortSignal.timeout(9000)});
      if(!r.ok)throw Error('cue unavailable');
      const data=await r.arrayBuffer();
      ensureAudio();
      ready.set(key,await audioCtx.decodeAudioData(data));
    }).catch(()=>{}).finally(()=>loading.delete(key));
    loading.set(key,task);
    return task;
  }
  function preload(keys=clips){
    if(typeof fetch!=='function')return;
    return Promise.all(keys.map(load));
  }
  const volumeLevel=v=>Math.pow(Math.min(1,Math.max(0,v/100)),.75);
  function sample(ctx,clip,key,volume,narrated){
    const t=ctx.currentTime,src=ctx.createBufferSource(),bus=ctx.createGain(),tail=ctx.createGain();
    src.buffer=clip;
    bus.gain.value=volumeLevel(volume);
    // Let the main transient land, then make room for the Council's first words.
    if(narrated){
      const lead=key==='override'?1.46:.56;
      tail.gain.setValueAtTime(1,t+lead-.24);
      tail.gain.exponentialRampToValueAtTime(.17,t+lead);
    }
    src.connect(tail);tail.connect(bus);bus.connect(ctx.destination);
    let ended=false;
    src.onended=()=>{ended=true;src.disconnect();tail.disconnect();bus.disconnect()};
    src.start(t);
    const stop=()=>{
      if(ended)return;
      const now=ctx.currentTime;
      bus.gain.cancelScheduledValues(now);bus.gain.setTargetAtTime(0,now,.012);
      src.stop(now+.07);
    };
    stop.volume=v=>{if(!ended)bus.gain.setTargetAtTime(volumeLevel(v),ctx.currentTime,.025)};
    return stop;
  }
  function play(key,volume,narrated=false){
    if(![...pads,'override','pulse','siege'].includes(key)||!(volume>0))return;
    try{
      ensureAudio();
      if(ready.has(key))return sample(audioCtx,ready.get(key),key,volume,narrated);
      if(clips.includes(key)&&typeof fetch==='function')load(key);
      const ctx=audioCtx,t=ctx.currentTime+.035,bus=ctx.createGain(),limit=ctx.createDynamicsCompressor();
      bus.gain.value=Math.min(1,volume/100)*.68;
      limit.threshold.value=-11;limit.ratio.value=5;
      bus.connect(limit);limit.connect(ctx.destination);
      const sources=[];
      function note(at,hz,to,duration,amp,attack=.008,type='sine'){
        const o=ctx.createOscillator(),a=ctx.createGain(),start=t+at;
        o.type=type;o.frequency.setValueAtTime(hz,start);
        o.frequency.exponentialRampToValueAtTime(to,start+duration*.8);
        a.gain.setValueAtTime(.00001,start);
        a.gain.exponentialRampToValueAtTime(amp,start+attack);
        a.gain.exponentialRampToValueAtTime(.00001,start+duration);
        o.connect(a);a.connect(bus);o.start(start);o.stop(start+duration+.02);sources.push(o);
      }
      function air(at,hz,end,duration,amp,attack=.01){
        const n=Math.ceil(ctx.sampleRate*duration),buf=ctx.createBuffer(1,n,ctx.sampleRate),data=buf.getChannelData(0);
        for(let i=0;i<n;i++)data[i]=Math.random()*2-1;
        const start=t+at,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),a=ctx.createGain();
        f.type='bandpass';f.Q.value=1.6;f.frequency.setValueAtTime(hz,start);f.frequency.exponentialRampToValueAtTime(end,start+duration);
        a.gain.setValueAtTime(.00001,start);a.gain.linearRampToValueAtTime(amp,start+attack);
        a.gain.exponentialRampToValueAtTime(.00001,start+duration);
        src.buffer=buf;src.connect(f);f.connect(a);a.connect(bus);src.start(start);sources.push(src);
      }
      function hit(at,v=1){
        note(at,146,39,.48,.46*v);note(at+.04,65,42,1.9,.45*v,.06);
        air(at,1020,85,1.35,.52*v);
      }
      function brass(at,hz,len,v){
        [1,1.008,1.5,2,3,4].forEach((ratio,i)=>note(at,hz*ratio*.96,hz*ratio,len,v*[.34,.21,.1,.12,.08,.04][i],.12,'triangle'));
      }
      if(key==='override'){
        // Two distant warning chords, then one low impact as the ruling appears.
        [0,.54].forEach(at=>{brass(at,146.83,.94,.7);note(at,440,439,.54,.08,.045)});
        air(0,100,3500,1.38,.26,1.04);hit(1.12);brass(1.13,73.42,3.5,1);
      }else if(key==='impact'){
        air(0,150,4700,.49,1.2,.35);
        for(const [at,v] of [[.41,1],[.49,.68],[.98,.76],[1.35,.44]]){
          hit(at,v);air(at,1800,120,1.3,1.4*v);air(at,290,78,3.8,2.9*v);
        }
      }else if(key==='gavel'){
        [0,.24,.69].forEach((at,i)=>{
          air(at,2800,580,.18,.5);note(at,500,245,.21,.34,.003,'triangle');
          note(at,164,119,i===2?.97:.4,.39);
        });
      }else if(key==='duel'){
        [0,.31,.62].forEach((at,i)=>{hit(at,.6);brass(at,[110,116.54,82.41][i],i===2?2.7:.95,1)});
      }else if(key==='choir'){
        [146.83,220,293.66,369.99,440,554.37,659.25].forEach((hz,i)=>{
          note(i*.11,hz,hz,3.9,.155,.55);note(i*.11,hz*1.006,hz*.998,3.4,.077,.4,'triangle');
        });
      }else if(key==='dispatch'){
        [392,523.25,783.99].forEach((hz,i)=>note(i*.145,hz,hz,1.2,.23,.03,'triangle'));
        hit(.29,.55);
      }else if(key==='warp'){
        air(0,160,6200,1.34,.34,.92);note(0,75,890,1.16,.14,.85);
        note(.9,350,35,1.4,.27);hit(.94,.85);
      }else{
        hit(0,.34);if(key==='siege'){hit(.38,.22);hit(1.14,.24);air(1.52,600,120,1,.08)}
      }
      let remaining=sources.length;
      for(const src of sources)src.onended=()=>{if(!--remaining){bus.disconnect();limit.disconnect()}};
      return ()=>{const now=ctx.currentTime;bus.gain.cancelScheduledValues(now);bus.gain.setTargetAtTime(.00001,now,.018);
        for(const src of sources)try{src.stop(now+.1)}catch{}};
    }catch{return null}
  }
  function open(g,director){
    preload();
    const original=typeof soundtrackCurrent==='string'?soundtrackCurrent:'event';
    let track,beat,fx,until=0,cut=false,next=0,level=-1;
    function stopFx(){fx?.();fx=null;until=0}
    function stopBeat(){beat?.();beat=null;next=0}
    function tune(key){
      if(track===key)return;
      track=key;
      if(typeof setSoundtrack==='function')setSoundtrack(key,3600);
    }
    function update(busy){
      const target=g.adaptive===false?-1:director.level();
      if(level!==target){stopBeat();level=target}
      tune(level<0?original:level===0?'event':'cathedral');
      if(level<1||busy||g.quiet||!musicOn||document.hidden||Date.now()<until){
        if(beat)stopBeat();return;
      }
      if(Date.now()<next)return;
      beat=play(level===1?'pulse':'siege',soundtrackVolume*65);
      next=Date.now()+(level===1?7600:3800);
    }
    function sound(key,narrated=false){
      stopBeat();stopFx();
      if(key==='override'){cut=true;hushScore(true)}
      fx=play(key,g.fxVolume,narrated);
      const duration=ready.get(key)?.duration||4.2;
      until=Date.now()+duration*1000;
      if(fx&&!cut&&typeof duckMusic==='function')duckMusic(narrated ? .95 : Math.max(1.2,duration-1.45));
    }
    function volume(v){if(!v)stopFx();else fx?.volume?.(v)}
    function release(){
      stopFx();if(cut){cut=false;hushScore(false)}
    }
    function close(){release();stopBeat();level=-1;tune(original)}
    const status=()=>ready.size===clips.length?'Ready':loading.size?'Loading':'Backup';
    return {update,close,sound,release,stopFx,volume,status,valid:key=>pads.includes(key)};
  }
  return {open,play,preload};
})();
