// Phase 2. A presentation over the current picks. Only the draft commits a choice.
window.CouncilGalaxy=(()=>{
  const profile=GalaxyProfiles.of,esc=councilUiEsc;
  const pad=n=>String(n).padStart(2,'0');
  let buffer=null,playing=null,serial=0,open=false,fx=Boolean(councilVoiceEnabled||musicOn);
  function warm(){
    if(!buffer)buffer=fetch('galaxy.mp3').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
      .then(bytes=>audioCtx.decodeAudioData(bytes)).catch(()=>{buffer=null;return null});
    return buffer;
  }
  function fade(){
    serial++;
    if(!playing)return;
    const {gain,source}=playing;playing=null;
    gain.gain.setTargetAtTime(.00001,audioCtx.currentTime,.026);
    try{source.stop(audioCtx.currentTime+.15)}catch{}
    if(typeof restoreMusic==='function')restoreMusic();
  }
  async function cue(p,control){
    fade();if(!fx)return;
    const ticket=serial,start=performance.now();
    try{
      ensureAudio();
      const clip=await warm(),offset=(performance.now()-start)/1000*p.rate;
      if(ticket!==serial)return;
      if(!clip||offset>1.6){if(control)control.title='Score unavailable';return}
      const source=audioCtx.createBufferSource(),gain=audioCtx.createGain();
      source.playbackRate.value=p.rate;source.buffer=clip;
      gain.gain.value=(p.kind===7?.26:.53)*(.55+Math.min(.7,soundtrackVolume));
      source.connect(gain);gain.connect(audioCtx.destination);
      if(p.kind!==7)duckMusic(4.6);
      playing={source,gain};
      source.onended=()=>{
        source.disconnect();gain.disconnect();
        if(playing?.source===source){playing=null;if(control)control.title='Faction sound effects'}
      };
      source.start(0,p.kind*5+offset,4.92-offset);
      if(control)control.title='Playing '+p.signal;
    }catch{/* A blocked audio device must never block a pick. */}
  }
  function tribunal(second){cue({kind:7,rate:second?.82:1})}
  function current(){return state.picks.map(r=>({player:playerName(r.playerIdx),f:r.faction}))}
  function show(mode,rows,total,done){
    if(open)return;
    const practice=mode==='practice',live=mode==='pick',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dialog=document.createElement('dialog');
    dialog.id='galaxy';dialog.setAttribute('aria-label',practice?'Faction rehearsal':live?'Faction reveal':'Intelligence briefing');
    dialog.innerHTML=`
      <canvas aria-hidden="true"></canvas><div class="gx-pins"></div>
      <header><b>✦ &nbsp; ${practice?'Faction rehearsal':live?'Council transmission':'Intelligence briefing'}</b>
      <div><button data-fx></button><button data-exit>${live?'Skip':'Exit'}</button></div></header>
      <section class="gx-info" aria-live="polite"></section>
      <div class="gx-hint">Drag to rotate &nbsp; · &nbsp; Select a star to inspect</div>
      <footer><div class="gx-picker">
        ${practice?'<select aria-label="Rehearse a faction"></select>':''}
        <button data-map></button><button data-read>Hear forecast</button>
      </div><button data-next></button></footer>`;
    document.body.append(dialog);
    const get=s=>dialog.querySelector(s),next=get('[data-next]'),info=get('.gx-info'),
      pins=get('.gx-pins'),map=get('[data-map]'),read=get('[data-read]'),pick=get('select'),sound=get('[data-fx]');
    let index=rows.length-1,closed=false,chart=mode==='brief',timer,unlock,render,reading=false,voiceToken=0;
    let split=0;
    const labelSound=()=>{sound.title='Faction sound effects';sound.textContent=fx?'FX on':'FX off';sound.setAttribute('aria-pressed',String(fx))};
    function stopRead(){
      voiceToken++;
      if(reading)councilStopVoice();
      read.textContent='Hear forecast';reading=false;
    }
    function close(){
      if(closed)return;
      closed=true;clearTimeout(timer);clearTimeout(unlock);stopRead();fade();render?.close();
      dialog.close();dialog.remove();open=false;done?.();
    }
    const setLabels=()=>{
      map.textContent=chart?'Replay reveal':'View galaxy';
      read.hidden=!chart||!councilVoiceEnabled;
      next.textContent=live?'Council ruling ›':mode==='brief'?'Return to chamber':
        rows.length<total?'Next faction ›':split?'Back to setup':'Full briefing ›';
      dialog.classList.toggle('gx-chart',chart);
      pins.inert=!chart;
    };
    function dossier(){
      const {player,f}=rows[index],p=profile(f);
      dialog.style.setProperty('--gx',p.tint);
      info.innerHTML=`<div class="gx-label">${chart?'Intelligence briefing':p.signal}</div>
        <div class="gx-player">${esc(player)} &nbsp; <span>· &nbsp; Pick ${pad(index+1)}</span></div>
        <h2 class="${f.name.length>23?'gx-long':''}">${esc(f.name)}</h2>
        <div class="gx-line"></div>
        ${chart?'<div class="gx-sub gx-voice"><span class="council-lens incident-orb" data-mood="suspicious" aria-hidden="true"></span>Council forecast</div><p>'+esc(GalaxyProfiles.predict(rows,index))+'</p>':
        '<div class="gx-sub">'+esc(E[f.exp].name)+' &nbsp; / &nbsp; '+esc(f.tag)+'</div>'}
        <div class="gx-track" aria-label="${rows.length} of ${total} seats locked">${Array.from({length:total},(_,i)=>'<i style="--ink:'+(rows[i]?profile(rows[i].f).tint:'#514e61')+'" class="'+(i===index?'bright':'')+'"></i>').join('')}<small>${pad(rows.length)} / ${pad(total)}</small></div>`;
      if(pick){
        pick.value=f.id;
        for(const option of pick.options)option.disabled=rows.some((row,i)=>i!==index&&row.f.id===option.value);
      }
      setLabels();
    }
    function stars(){
      pins.replaceChildren();
      return Array.from({length:total},(_,i)=>{
        const row=rows[i],el=document.createElement(row?'button':'span');
        const color=row?profile(row.f).tint:null;
        el.className='gx-star'+(i===index?' gx-current':'');
        el.textContent=pad(i+1);
        if(row){
          el.style.setProperty('--node',color);
          const label=document.createElement('b');label.textContent=row.player;el.append(label);
          el.setAttribute('aria-label','Inspect '+row.player+', '+row.f.name);
          el.setAttribute('aria-pressed',String(i===index));
          el.onclick=()=>{
            if(!chart)return;
            stopRead();index=i;dossier();
            buttons.forEach((b,j)=>{b.active=j===i;b.el.classList.toggle('gx-current',b.active);if(b.color)b.el.setAttribute('aria-pressed',String(b.active))});
            if(reduced)render.set(profile(row.f),buttons,true);
          };
        }else el.setAttribute('aria-hidden','true');
        pins.append(el);return {el,color,active:i===index};
      });
    }
    let buttons=[];
    function view(){
      clearTimeout(timer);stopRead();fade();
      dossier();buttons=stars();
      const p=profile(rows[index].f);
      dialog.classList.remove('gx-arrive');void info.offsetWidth;
      if(!chart)dialog.classList.add('gx-arrive');
      render.set(p,buttons,chart);
      if(!chart){
        cue(p,sound);
        if(!reduced)timer=setTimeout(zoomOut,6200);
      }
    }
    function zoomOut(){
      if(closed||chart)return;
      clearTimeout(timer);chart=true;dialog.classList.remove('gx-arrive');
      render.switchMap(true);dossier();
    }
    function speak(){
      if(reading){stopRead();return}
      fade();const token=++voiceToken;
      reading=true;read.textContent='Stop forecast';
      const finish=()=>{if(voiceToken===token){reading=false;read.textContent='Hear forecast';councilRestoreMusic()}};
      const {player,f}=rows[index];
      councilSpeak(player+'. '+f.name+'. '+GalaxyProfiles.predict(rows,index),'verdict',finish,null,finish,null,'','suspicious');
    }
    const exampleIds=['base-3','base-6','base-4','base-8','base-10','base-12','base-0','pok-6'];
    const sampleNames=['Joshua','Chris','Ashley','Shane','Kevin','Spencer','J.D.','Guest'];
    function add(){
      const unused=id=>!rows.some(r=>r.f.id===id);
      const id=exampleIds.slice(rows.length).find(unused)||exampleIds.find(unused);
      const f=factions.find(x=>x.id===id);
      rows.push({player:document.querySelectorAll('#names input')[rows.length]?.value.trim()||sampleNames[rows.length],f});
    }
    try{
      dialog.showModal();open=true;
      render=GalaxySpace.make(get('canvas'),reduced);
      if(practice){
        add();index=0;
        for(const [id,exp] of Object.entries(E)){
          const group=document.createElement('optgroup');group.label=exp.name;
          for(const f of factions.filter(f=>f.exp===id))group.append(new Option(f.name,f.id));
          pick.append(group);
        }
        pick.onchange=()=>{
          const f=factions.find(f=>f.id===pick.value);
          if(!f||rows.some((r,i)=>i!==index&&r.f===f))return;
          rows[index]={...rows[index],f};chart=false;view();
        };
      }
      labelSound();sound.onclick=()=>{fx=!fx;labelSound();if(!fx)fade();else if(!chart)cue(profile(rows[index].f),sound)};
      map.onclick=()=>{if(chart){chart=false;view()}else zoomOut()};
      read.onclick=speak;
      next.onclick=()=>{
        if(next.disabled||closed)return;
        if(!practice||split){close();return}
        if(rows.length===total){split=1;chart=true;index=0;view();return}
        add();index=rows.length-1;chart=false;view();
      };
      get('[data-exit]').onclick=close;
      dialog.oncancel=e=>{e.preventDefault();close()};
      dialog.addEventListener('keydown',e=>{if(e.repeat&&['Enter',' '].includes(e.key))e.preventDefault()});
      if(live){
        next.disabled=true;
        unlock=setTimeout(()=>{next.disabled=false;if(document.activeElement===sound)next.focus({preventScroll:true})},reduced?100:1850);
      }
      view();
    }catch(error){console.warn('Galaxy view unavailable',error);close()}
  }
  const classic=showCeremony;
  showCeremony=function(player,f,done){
    if(!$('#gx-enabled').checked||typeof HTMLDialogElement==='undefined')return classic(player,f,done);
    const stage=$('#stageScreen');
    stage.inert=true;
    show('pick',[...current(),{player,f}],state.players,async()=>{
      try{await done()}finally{stage.inert=false}
    });
  };
  function brief(){const rows=current();if(rows.length)show('brief',rows,rows.length)}
  for(const button of [$('#gx-demo'),$('#gx-appeal'),$('#launchBtn')]){
    button.addEventListener('pointerdown',()=>{
      if(!fx)return;
      try{ensureAudio();warm()}catch{}
    });
  }
  $('#gx-demo').onclick=()=>show('practice',[],Math.min(8,Math.max(2,state.players)));
  const originalFinal=renderFinal;
  renderFinal=function(){
    originalFinal();
    const actions=$('#stageScreen .stage-actions');
    if(!actions||!state.picks.length)return;
    const btn=document.createElement('button');btn.className='btn blue';btn.textContent='Galaxy briefing';btn.onclick=brief;
    actions.prepend(btn);
    if($('#gx-enabled').checked)brief();
  };
  return {tribunal,fade,brief};
})();
