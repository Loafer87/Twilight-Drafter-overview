// One voice meter follows the actual narration. No microphone or music input.
window.CouncilLens=(()=>{
  const names={composed:'Composed',intrigued:'Intrigued',suspicious:'Suspicious',
    irritated:'Irritated',unstable:'System instability',gold:'Golden Banana'};
  function set(el,mood){
    if(!el)return;
    el.dataset.mood=Object.hasOwn(names,mood)?mood:'composed';
    el.title='Council · '+names[el.dataset.mood];
    el.setAttribute('role','img');
    el.setAttribute('aria-label',el.title);
  }
  // Stay civil for the first third, then lose patience. Only actual incidents
  // or an explicit meltdown can push the Council into the red.
  function patience(pick,total,pressure){
    if(pressure>=4)return 3;
    const progress=total>1?(pick-1)/(total-1):0;
    if(pressure>=2||progress>=2/3)return 2;
    return pressure>=1||progress>=1/3?1:0;
  }
  function assessment(result={},ctx={},temper='ceremonial',pressure=0){
    const floor=patience(ctx.mode==='verdict'?ctx.totalPlayers:ctx.pickNumber,ctx.totalPlayers,pressure);
    const mode=result.directorMode||result.performanceShape;
    const {currentTurn,totals}=ctx.draftSignals||{};
    const stalls=totals?.impatienceLevel||0;
    const switches=currentTurn?.selectionSwitches||0;
    if(floor===3||temper==='instability'||mode==='council-meltdown'||stalls>=3)return 'unstable';
    if(floor===2||ctx.collinsMulligan||totals?.undoCount||stalls>=2||switches>=4||mode==='manic-fixation')return 'irritated';
    if(floor===1||stalls||switches>=2||mode==='suspicious-approval'||mode==='rejection-autopsy')return 'suspicious';
    if(result.achievement||['achievement-hijack','flavor-ambush','personal-callback'].includes(mode)||
      (currentTurn&&currentTurn.elapsedSeconds<=5))return 'intrigued';
    return temper==='unrestricted'?'suspicious':'composed';
  }
  function ceremony(scene){
    if(scene.mood)return scene.mood;
    if(scene.gold)return 'gold';
    if(scene.prelude||scene.tag==='Archive reopened'||scene.tag==='Wins at shared tables')return 'suspicious';
    if(scene.seat){
      if(scene.seat.champion)return 'gold';
      if(/\b(undo|backsies|redo|suspicious|alibi|innocence|allegedly|fraud|denies|denied|betrayal)\b/i.test(scene.line))return 'suspicious';
      if(/\b(fuck|damn|bullshit|enough|again|shut)\b/i.test(scene.line))return 'irritated';
      return 'intrigued';
    }
    return scene.icon==='star'?'intrigued':'composed';
  }
  function stall(level,pick,total,pressure=0){
    const severity=Math.max(level,patience(pick,total,pressure));
    return severity>=3?'unstable':severity===2?'irritated':'suspicious';
  }
  let detach=null;
  function stop(){if(detach)detach();detach=null}
  function listen(el,source,device=false){
    stop();
    if(!el||(!source&&!device))return;
    let analyser,frame,level=0;
    const wave=new Float32Array(1024);
    if(source){
      try{
        analyser=source.context.createAnalyser();analyser.fftSize=wave.length;
        source.connect(analyser);
      }catch{return}
    }
    function draw(now){
      let target=.32+.15*Math.sin(now/90);
      if(analyser){
        analyser.getFloatTimeDomainData(wave);
        let sum=0;for(const v of wave)sum+=v*v;
        target=Math.min(1,Math.sqrt(sum/wave.length)*6.5);
      }
      level+=(target-level)*(level<target?.52:.15);
      el.style.setProperty('--speech',level.toFixed(3));
      frame=requestAnimationFrame(draw);
    }
    detach=()=>{
      cancelAnimationFrame(frame);
      if(analyser){try{source.disconnect(analyser)}catch{}}
      el.style.removeProperty('--speech');
    };
    frame=requestAnimationFrame(draw);
  }
  function active(){
    return document.querySelector('#procession[open] .pc-sentinel, #mulliganRuling.open .council-lens, #mulliganAssassination.open .council-lens, #councilImpatience.open .council-lens, #councilIntel.open .intel-orb');
  }
  function narration(source){listen(active(),source)}
  return {set,assessment,ceremony,stall,listen,stop,narration,active};
})();
