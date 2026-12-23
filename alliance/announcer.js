// Render the separate closing shout during the team entrances
// so the first consonant can follow the punch immediately.
window.AllianceAnnouncer=(()=>{
  const word='FIGHT!';
  let loading;
  // Decode the short calls in advance. Ignore only quiet padding outside the
  // spoken phrase. Preserve breaths, pauses between words and final consonants.
  async function prepareCall(bytes){
    if(!bytes)return null;
    try{
      ensureAudio();
      const clip=await audioCtx.decodeAudioData(bytes.slice(0));
      const rate=clip.sampleRate,channels=clip.numberOfChannels;
      const tracks=Array.from({length:channels},(_,i)=>clip.getChannelData(i));
      let first=clip.length,last=-1;
      for(const track of tracks){
        for(let i=0;i<track.length;i++){
          if(Math.abs(track[i])<.001)continue;
          if(i<first)first=i;
          if(i>last)last=i;
        }
      }
      if(last<first)return null;
      const start=Math.max(0,first-Math.round(rate*.035));
      const end=Math.min(clip.length,last+1+Math.round(rate*.055));
      let buffer=clip;
      if(start||end<clip.length){
        buffer=audioCtx.createBuffer(channels,end-start,rate);
        tracks.forEach((track,i)=>buffer.getChannelData(i).set(track.subarray(start,end)));
      }
      return {buffer,provider:bytes.provider};
    }catch{return bytes}
  }
  function stadium(ctx,take){
    const rate=take.sampleRate,src=take.getChannelData(0);
    let peak=0;
    for(const v of src)peak=Math.max(peak,Math.abs(v));
    if(peak<.002)throw Error('Empty take');
    let start=0,end=src.length;
    while(Math.abs(src[start])<peak*.009)start++;
    while(Math.abs(src[end-1])<peak*.006)end--;
    start=Math.max(0,start-Math.round(.028*rate));
    end=Math.min(src.length,end+Math.round(.045*rate));
    const duration=(end-start)/rate;
    if(duration<.09||duration>2.5)throw Error('Unexpected take length');
    // Keep the initial F audible. Reinforce the vowel with a lower double,
    // then scatter short, progressively darker reflections across the arena.
    const speed=1;
    const out=ctx.createBuffer(2,Math.ceil((duration/(speed*.90)+.61)*rate),rate);
    const norm=.92/peak;
    for(let ch=0;ch<2;ch++){
      const dst=out.getChannelData(ch);
      function layer(at,pitch,volume,tone){
        let filtered=0;
        for(let i=Math.round(at*rate),p=start;p<end-1;p+=pitch,i++){
          const j=Math.floor(p),v=src[j]+(src[j+1]-src[j])*(p-j);
          filtered+=tone*(v*norm-filtered);
          dst[i]+=volume*filtered;
        }
      }
      layer(0,speed,1,1);
      layer(ch ? .019 : .013,speed*.95,.13,.58);
      for(let j=0;j<15;j++){
        const at=.044+j*.018+(ch ? .006 : .001)*Math.sin(j*4+ch);
        layer(at,speed*(1+.009*Math.cos(j*12)),(j%2?-1:1)*.055*Math.exp(-at*5),.46/(1+at*6));
      }
      for(let i=0;i<dst.length;i++)dst[i]=.84*Math.tanh(dst[i]*1.38);
    }
    return out;
  }
  async function prepare(){
    ensureAudio();
    const signal=AbortSignal.timeout(8500);
    async function take(text){
      const bytes=await councilFetchSpeechBytes(text,'achievement',signal,'achievement-hijack');
      if(text!==word&&bytes.provider!=='cartesia')throw Error('Use plain words');
      const decoded=await audioCtx.decodeAudioData(bytes.slice(0));
      return {buffer:stadium(audioCtx,decoded),provider:bytes.provider};
    }
    try{return await take('<emotion value="angry"/><speed ratio="0.86"/> FIGHT!!!')}
    catch(err){if(signal.aborted)throw err;return take(word)}
  }
  function warm(){
    if(!councilVoiceEnabled)return;
    if(!loading)loading=prepare().catch(()=>{loading=null;return null});
    return loading;
  }
  function cue(box){
    const take=warm();
    if(!take)return;
    let cancelled=false;
    const until=performance.now()+420;
    take.then(audio=>{
      if(!audio||cancelled||!box.open||!councilVoiceEnabled||performance.now()>until)return;
      councilSpeak(word,'fight',null,()=>{
        if(!cancelled&&box.open)box.querySelector('main>strong')?.classList.add('ap-roar');
      },null,audio,'','');
    });
    return ()=>{cancelled=true};
  }
  return {warm,cue,prepareCall};
})();
