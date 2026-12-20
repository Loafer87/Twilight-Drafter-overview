// Phase 2. A presentation over the current picks. Only the draft commits a choice.
window.CouncilGalaxy=(()=>{
  const profile=GalaxyProfiles.of,esc=councilUiEsc;
  const pad=n=>String(n).padStart(2,'0');
  const scores=new Map();
  let playing=null,serial=0,open=false,fx=Boolean(councilVoiceEnabled||musicOn);
  function warm(solar=false){
    const file=solar?'breach.mp3':'galaxy.mp3';
    if(!scores.has(file))scores.set(file,fetch(file).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
      .then(bytes=>audioCtx.decodeAudioData(bytes)).catch(()=>{scores.delete(file);return null}));
    return scores.get(file);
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
      const rate=p.warSun?1:p.rate,clip=await warm(p.warSun),offset=(performance.now()-start)/1000*rate;
      if(ticket!==serial)return;
      if(!clip||offset>1.6){if(control)control.title='Score unavailable';return}
      const source=audioCtx.createBufferSource(),gain=audioCtx.createGain();
      source.playbackRate.value=rate;source.buffer=clip;
      gain.gain.value=(p.kind===7?.26:.53)*(.55+Math.min(.7,soundtrackVolume));
      source.connect(gain);gain.connect(audioCtx.destination);
      if(p.kind!==7)duckMusic(p.warSun?8.6:4.6);
      playing={source,gain};
      source.onended=()=>{
        source.disconnect();gain.disconnect();
        if(playing?.source===source){playing=null;if(control)control.title='Faction sound effects'}
      };
      source.start(0,(p.warSun?0:p.kind*5)+offset,(p.warSun?8.93:4.92)-offset);
      if(control)control.title='Playing '+p.signal;
    }catch{/* A blocked audio device must never block a pick. */}
  }
  function tribunal(second){cue({kind:7,rate:second?.82:1})}
  function current(){return state.picks.map(r=>({player:playerName(r.playerIdx),f:r.faction}))}
  function show(mode,rows,total,done,program){
    if(open)return;
    const practice=mode==='practice',live=mode==='pick',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dialog=document.createElement('dialog');
    dialog.id='galaxy';dialog.setAttribute('aria-label',practice?'Faction rehearsal':live?'Faction reveal':'Intelligence briefing');
    dialog.innerHTML=`
      <canvas aria-hidden="true"></canvas><div class="gx-pins"></div>
      <header><b>✦ &nbsp; ${practice?'Faction rehearsal':live?'Council transmission':'Intelligence briefing'}</b>
      <div>${live?'<button data-appeal>↶ Collins Mulligan</button>':''}<button data-fx autofocus></button><button data-exit ${live?'hidden':''}>Exit</button></div></header>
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
    // One running programme per reveal. A row owns the script, never the
    // playback cursor. Replays and inspecting other stars cannot commit a pick.
    let showId=0,active=null,stepTimer,controller,skipLine,leadTimer;
    function rehearsal({player,f}){
      const p=profile(f),arborec=f.id==='base-0';
      const seat=program?.trial?state.assignments[state.current]:null;
      const story=seat?Tribunal.story(seat,f):null;
      const result=story||(p.warSun?{
        title:'A proportionate response',
        text:player+', the question was whether you wanted a neighbour. You brought a fucking sun. I’ll put you down as undecided.'
      }:arborec?{
        title:'Botanical succession crisis',
        text:player+', I’ve just received a surrender from the garden centre. The hanging baskets have declared independence.'
      }:{title:p.signal,text:player+'. '+GalaxyProfiles.predict(rows,index)});
      const achievement=seat?.tribunal?.forced?null:typeof councilAchievementFor==='function'?councilAchievementFor({player,faction:f.name},{factions:{}}):null;
      return {intel:{ctx:{councilMood:p.warSun?'irritated':arborec?'intrigued':'suspicious'},promise:Promise.resolve(result)},achievement};
    }
    function prepare(program){
      const {intel,achievement,interruption,verdict}=program;
      const tag=++showId;
      controller=new AbortController();
      const signal=controller.signal;
      const lines=[];
      function add(item){
        item.speech=item.speech||item.text;
        lines.push(item);
      }
      if(interruption)add({...interruption,text:interruption.line,mode:'pick',label:'Priority transmission'});
      function fill(result,ctx,mode,primary){
        const last=mode==='verdict';
        if(!last&&!practice&&!program.trial)window.ChronicleRecord?.remember(ctx,result);
        add({label:last?'Final verdict':'Council assessment',mode,title:result.title||result.headline||'',
          text:result.text,mood:ctx.councilMood||window.CouncilLens?.assessment(result,ctx)||'composed'});
        const awards=typeof councilAchievementStack==='function'?councilAchievementStack(result,primary):[];
        for(const {achievement:a} of awards){
          add({mode:'achievement',label:'Achievement unlocked',title:a.title,text:a.copy,reward:a.reward,
            consequence:a.consequence,mood:'gold',speech:councilAchievementSpeech(a)});
        }
      }
      const first=intel.promise.then(result=>{
        if(tag!==showId)return;
        fill(result,intel.ctx,'pick',achievement);
        if(!practice&&!program.trial&&!reading&&!chart)preload(lines[0]);
        if(practice&&!reduced)leadTimer=setTimeout(()=>{
          if(tag===showId&&!chart)preload(lines[0]);
        },2000);
      });
      let final;
      function preload(line){
        if(!line||line.bytes||!councilVoiceEnabled||signal.aborted)return;
        line.bytes=councilFetchSpeechBytes(line.speech,line.mode,signal,'',line.mood).catch(()=>null);
      }
      async function play(i=0){
        if(tag!==showId)return;
        if(!lines[i]){
          active={label:'Council deliberating',mood:'composed'};dossier();
          await first;
          if(tag!==showId)return;
          if(!lines[i]&&verdict){
            final??=verdict.promise.then(result=>{if(tag===showId)fill(result,verdict.ctx,'verdict')});
            await final;
          }
        }
        if(tag!==showId)return;
        const line=lines[i];
        if(!line)return;
        active=line;
        const more=i+1<lines.length||(!final&&verdict)||line===lines[0]&&interruption;
        let completed=false;
        function end(){
          if(completed||tag!==showId)return;
          completed=true;clearTimeout(stepTimer);skipLine=null;reading=false;
          if(typeof councilRestoreMusic==='function')councilRestoreMusic();
          if(more){
            read.hidden=true;
            stepTimer=setTimeout(()=>play(i+1),reduced?0:420);
          }else setLabels();
        }
        skipLine=()=>{
          if(reading)councilStopVoice();
          end();
        };
        dossier();
        const textOnly=()=>{
          if(completed||tag!==showId)return;
          reading=false;clearTimeout(stepTimer);
          if(!line.ack)stepTimer=setTimeout(end,Math.max(4250,line.speech.split(/\s+/).length*345));
        };
        if(!councilVoiceEnabled){textOnly();return}
        reading=true;
        // A lost speech connection must not strand a muted or offline table.
        if(!line.ack)stepTimer=setTimeout(()=>skipLine?.(),90000);
        councilSpeak(line.speech,line.mode,()=>{
          if(tag!==showId||completed)return;
          if(line.ack){reading=false;councilRestoreMusic()}else end();
        },()=>{if(tag===showId)preload(lines[i+1])},textOnly,line.bytes,'',line.mood);
      }
      return play;
    }
    function cancelProgram(){
      showId++;clearTimeout(stepTimer);clearTimeout(leadTimer);controller?.abort();stopRead();
      skipLine=null;active=null;startProgram=null;
    }
    function transmission(line){
      const detail=(label,text)=>text?'<p class="gx-detail"><strong>'+label+'</strong> '+esc(text)+'</p>':'';
      return `<div class="gx-script ${line.mode==='achievement'?'gx-award':''}">
        <div class="gx-sub gx-voice"><span class="council-lens incident-orb" data-mood="${esc(line.mood)}" aria-hidden="true"></span>${esc(line.label)}</div>
        ${line.title?'<h3>'+esc(line.title)+'</h3>':''}
        ${line.text?'<p>'+esc(line.text)+'</p>':''}
        ${detail('Reward',line.reward)}${detail('Consequence',line.consequence)}</div>`;
    }
    let startProgram=null;

    function stopRead(){
      voiceToken++;
      if(reading)councilStopVoice();
      read.textContent='Hear forecast';reading=false;
    }
    function close(revoke=false){
      if(closed)return;
      closed=true;clearTimeout(timer);clearTimeout(unlock);cancelProgram();fade();render?.close();
      dialog.close();dialog.remove();open=false;done?.(revoke===true);
    }
    const setLabels=()=>{
      if(live)get('[data-appeal]').hidden=index!==rows.length-1||Boolean(state.assignments?.[state.current]?.tribunal?.forced);
      map.textContent=chart?'Replay reveal':'View galaxy';
      read.hidden=!chart||(!active&&!councilVoiceEnabled)||Boolean(startProgram&&!active);
      if(active&&!active.mode)read.hidden=true;
      if(active)read.textContent=skipLine?(active.ack?'Duly acknowledged':'Skip line'):'Replay Council';
      next.textContent=program?.chamber?'Council chamber ›':program?.trial&&rows.length===total?'End rehearsal':live?(program?.verdict?'Council chamber ›':'Summon next delegation ›'):mode==='brief'?'Return to chamber':
        rows.length<total?'Next faction ›':split?'Back to setup':'Full briefing ›';
      dialog.classList.toggle('gx-chart',chart);
      pins.inert=!chart;
    };
    function dossier(){
      const {player,f}=rows[index],p=profile(f);
      dialog.style.setProperty('--gx',p.tint);
      dialog.classList.toggle('gx-on-air',Boolean(active));
      info.scrollTop=0;
      info.innerHTML=`<div class="gx-label">${chart?(active?'Faction locked':'Intelligence briefing'):p.signal}</div>
        <div class="gx-player">${esc(player)} &nbsp; <span>· &nbsp; Pick ${pad(index+1)}</span></div>
        <h2 class="${f.name.length>23?'gx-long':''}">${esc(f.name)}</h2>
        <div class="gx-line"></div>
        ${active?transmission(active):chart?'<div class="gx-sub gx-voice"><span class="council-lens incident-orb" data-mood="suspicious" aria-hidden="true"></span>Council forecast</div><p>'+esc(GalaxyProfiles.predict(rows,index))+'</p>':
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
            cancelProgram();index=i;dossier();
            buttons.forEach((b,j)=>{b.active=j===i;b.el.classList.toggle('gx-current',b.active);if(b.color)b.el.setAttribute('aria-pressed',String(b.active))});
            if(reduced)render.set(profile(row.f),buttons,true);
          };
        }else el.setAttribute('aria-hidden','true');
        pins.append(el);return {el,color,active:i===index};
      });
    }
    let buttons=[];
    function view(){
      clearTimeout(timer);cancelProgram();fade();
      dossier();buttons=stars();
      const p=profile(rows[index].f);
      dialog.classList.remove('gx-arrive');void info.offsetWidth;
      if(!chart)dialog.classList.add('gx-arrive');
      render.set(p,buttons,chart);
      if(!chart){
        const script=(practice&&!split)||program?.trial&&index===rows.length-1?rehearsal(rows[index]):index===rows.length-1?program:null;
        if(script)startProgram=prepare(script);
        cue(p,sound);
        timer=setTimeout(zoomOut,reduced?1600:p.warSun?8700:6200);
      }
    }
    function zoomOut(){
      if(closed||chart)return;
      clearTimeout(timer);chart=true;dialog.classList.remove('gx-arrive');
      render.switchMap(true);fade();
      if(startProgram)startProgram();else dossier();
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
      read.onclick=()=>{
        if(skipLine){skipLine();return}
        if(startProgram){startProgram();return}
        speak();
      };
      next.onclick=()=>{
        if(next.disabled||closed)return;
        if(!practice||split){close();return}
        if(rows.length===total){split=1;chart=true;index=0;view();return}
        add();index=rows.length-1;chart=false;view();
      };
      get('[data-exit]').onclick=close;
      dialog.oncancel=e=>{e.preventDefault();if(live&&!chart)zoomOut();else if(live&&skipLine)skipLine();else close()};
      dialog.addEventListener('keydown',e=>{if(e.repeat&&['Enter',' '].includes(e.key))e.preventDefault()});
      if(live){
        const button=get('[data-appeal]'),owner=state.assignments[state.current],locked=state.picks.at(-1);
        if(owner&&locked&&window.CouncilMulligan){
          button.textContent='↶ '+playerName(owner.playerIdx)+' · Collins Mulligan';
          CouncilMulligan.bind(button,owner,locked,()=>{close(true);return done});
        }
        next.disabled=true;
        unlock=setTimeout(()=>{next.disabled=false},reduced?100:1850);
      }
      view();
    }catch(error){console.warn('Galaxy view unavailable',error);close()}
  }
  let completing=false;
  function enabled(){return Boolean($('#gx-enabled')?.checked&&typeof HTMLDialogElement!=='undefined')}
  function transmit(program,done){
    const stage=$('#stageScreen');
    stage.inert=true;
    show('pick',current(),state.players,revoke=>{
      stage.inert=false;
      if(revoke)return;
      completing=true;
      try{done()}finally{completing=false}
    },program);
  }
  function brief(){const rows=current();if(rows.length)show('brief',rows,rows.length)}
  for(const button of [$('#gx-demo'),$('#gx-appeal'),$('#launchBtn')]){
    button.addEventListener('pointerdown',()=>{
      if(!fx)return;
      try{ensureAudio();warm(button===$('#gx-demo'))}catch{}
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
    if(!completing&&enabled())brief();
  };
  return {tribunal,fade,brief,enabled,transmit};
})();
