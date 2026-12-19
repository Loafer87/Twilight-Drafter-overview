// Opening ceremony. Read the dossiers once, without resolving new profiles during rehearsal.
(() => {
  'use strict';
  const cast = {
    joshua: ['The Crown in Exile','crown','Your petition to make the throne hereditary was forwarded to the compost bin.','You may address the chamber. The chamber has been advised against applauding.'],
    chris: ['Keeper of the Redo','leaf','Your coffee has been cleared for entry. Your right to reconsider has not.','Please keep both hands where the clerk can see them. Especially that one.'],
    ashley: ['Minister of Innocence','star','The phrase “I’m just a girl” has been reclassified as a declaration of war.','The little boxes for all your plastic have been entered into evidence as proof of premeditation.'],
    kevin: ['Treasurer of Dubious Assets','coin','The Council has paid your consultation fee and would now like its pen back.','We printed the Mentak rules in a larger font. Just for you.'],
    shane: ['Surveyor of Other People’s Planets','compass','Please stop pointing. We haven’t even put those planets on the table yet.','You taught these people how to play. At some point you must take responsibility.'],
    spencer: ['Warden of the Perimeter','star','Your request for a clear line of fire across the snack table has been denied.','The chamber has taken the precaution of seating you beyond artillery range.'],
    jd: ['Envoy of the Void','compass','Please declare any additional dimensions you intend to bring into the chamber.','The chamber has reserved a seat for you and absolutely nothing that follows you in.']
  };
  const sample=items=>items[Math.floor(Math.random()*items.length)];
  const key=name=>name.toLowerCase().replace(/[^a-z]/g,'');
  const words=(n,unit)=>n+' '+unit+(n===1?'':'s');
  function roster(names){
    const store=councilLoadStore(), holder=councilBananaHolder(store);
    const seats=names.map((input,i)=>{
      const profile=councilFindProfile(store,input);
      const name=profile?.displayName||input;
      const h=profile?councilHistoryFor(profile.id):{};
      const id=profile?.id;
      const champion=!!holder && (holder.id?id===holder.id:councilNormalizeName(holder.displayName)===councilNormalizeName(name));
      const identity=key(name);
      const [role,icon,...lines]=Object.hasOwn(cast,identity)?cast[identity]:[
        h.games?'Ambassador at Large':'Unclassified Delegate','star',
        'The Council has issued you diplomatic immunity. Please use it before someone reads the fine print.',
        'Your seat comes with a vote, a flag and absolutely no guarantee of competent neighbours.',
        'Your appointment was unanimous. Several delegates have since asked what they voted for.'
      ];
      const title=identity==='joshua' && (champion||!h.games)?'Self-appointed King of Twilight':role;
      return {i,id,name,identity,champion,title,icon,h,line:sample(lines)};
    });
    const recorded=store.sessions.filter(s=>s.status==='complete')
      .sort((a,b)=>(b.startedAt||b.completedAt)-(a.startedAt||a.completedAt));
    return {seats,holder:holder?.displayName,recorded};
  }

  // Only cite an incident when both participants are here and the record supports it.
  function callback({seats,recorded}){
    for(const game of recorded){
      const note=game.note||'';
      if(!/mulligan/i.test(note))continue;
      const present=seats.filter(s=>s.id && game.players?.some(p=>p.profileId===s.id));
      const target=present.find(s=>game.players.some(p=>p.profileId===s.id&&p.faction==='The Arborec'));
      if(!target)continue;
      const normalized=note.toLowerCase().replaceAll('’',"'");
      const actor=present.find(s=>s.id!==target.id &&
        normalized.startsWith(s.name.toLowerCase()+" ") && 0<normalized.indexOf("undoing "+target.name.toLowerCase()+"'s first pick"));
      if(actor)return {tag:'Archive reopened',title:'The Botanical Betrayal',icon:'leaf',
        line:actor.name+' and '+target.name+' are both present. Following the Arborec incident, '+actor.name+', step away from '+target.name+'’s fucking button.'};
    }
    const pairs=[];
    for(const x of seats) for(const y of seats){
      if(!x.id||!y.id||x.i>=y.i||x.id===y.id)continue;
      const games=recorded.filter(s=>[x,y].every(a=>s.players?.some(p=>p.profileId===a.id)));
      const victories=p=>games.filter(s=>s.winnerId===p.id).length;
      if(games.length>=2 && victories(x)+victories(y)>0)pairs.push({x,y,games,a:victories(x),b:victories(y)});
    }
    const pair=pairs.sort((p,q)=>q.games.length-p.games.length)[0];
    if(!pair)return null;
    const {x,y,games,a,b}=pair;
    return {tag:'Wins at shared tables',title:x.name+' & '+y.name,icon:'compass',
      line:'In '+words(games.length,'recorded game')+' together, '+x.name+' won '+a+' and '+y.name+' won '+b+'. '+(a===b?'A tie. How deeply inconvenient.':'The Council recommends taking this personally.')};
  }

  function program(file,practice){
    const {seats,recorded,holder}=file;
    const last=recorded[0]?.startedAt, days=last?Math.floor((Date.now()-last)/86400000):0;
    const wake=days>0?'It’s been '+words(days,'day')+' since your last recorded game. ':'Welcome to Collins Prime. ';
    const scenes=[
      {tag:'Collins Prime  ·  Uplink established',title:'The Council Awakens',icon:'eye',
        line:wake+sample(['I have reviewed the minutes. I have concerns.','I had hoped the silence meant you’d found a more peaceful hobby.','My request for reassignment has once again been denied.'])},
      {tag:'Galactic Council  ·  Session authorized',title:words(seats.length,'Delegation'),icon:'star',
        line:sample(['Against the advice of every surviving member of the ethics committee, I hereby convene the Galactic Council.','The doors are sealed. All diplomatic immunity expires at the first mention of house rules. Let us begin.'])}
    ];
    const champion=seats.find(s=>s.champion);
    const streak=champion?.h.winStreak||0;
    scenes.push(
      {prelude:true,tag:'A point of order',title:'',line:'Before we proceed, there is the matter of the fruit. All rise.'},
      {gold:true,tag:'Order of the Golden Banana',title:holder||'Vacant Throne',
        sub:champion?'Title on the line':holder?'Holder absent  ·  Title protected':'No holder recorded',
        line:champion?holder+'. '+sample([
          'Sovereign of the Peel. Protector of the Bunch. First of the Slightly Bruised.',
          'Custodian of the Sacred Curve. Supreme Commander of the Fruit Bowl.',
          'Chosen by the stars. Crowned by the Council. Priced by the kilogram.'
        ])+' '+(streak>1?words(streak,'consecutive recorded win')+'. ':'')+'You may all sit. '+holder+', you may stop waving.':
        holder?holder+' reigns in absentia. You may conquer the galaxy. The banana has diplomatic immunity.':
        'The throne is vacant. The fruit is under armed guard. Do not make me explain this to the grocer.'}
    );
    const incident=callback(file);
    if(incident)scenes.push(incident);
    for(const seat of seats){
      const {name,i,h,title,icon,line}=seat;
      const stats=h.games?[[h.wins,'Wins'],[h.games,'Games'],[h.winRate+'%','Win rate']]:[];
      scenes.push({seat,tag:(practice?'Seat ':'Pick ')+String(i+1).padStart(2,'0')+(!i&&!practice?'   ✦   Speaker':''),
        title:name,sub:title,icon,stats,line,foot:h.lastGame?.faction?'Last campaign  ·  '+h.lastGame.faction+(h.lastGame.won?'  ·  Victory':'  ·  Defeat'):''});
    }
    scenes.push({final:true,tag:practice?'Rehearsal complete':'Order sealed',title:practice?'Delegations':'Council Order',
      line:practice?'The real draft order remains classified. No games have been recorded.':seats[0].name+' has the Speaker token. The floor is yours. Try to leave us a floor.'});
    return scenes;
  }

  async function writeLines(seats,signal){
    const subjects=seats.map(p=>({title:p.title,habits:p.h.tableLore?.slice(0,7),previousFaction:p.h.lastGame?.faction}));
    try{
      const r=await fetch(COUNCIL_V7_API,{method:'POST',headers:{'Content-Type':'application/json'},
        signal,body:JSON.stringify({mode:'procession',seats:subjects})});
      if(!r.ok)return;
      const {lines}=await r.json();
      if(!Array.isArray(lines)||lines.length!==seats.length)return;
      lines.forEach((line,i)=>{
        if(typeof line==='string'&&line.trim()&&line.length<=165&&!/[<>/#*\n]/.test(line))
          Object.assign(seats[i],{line:line.trim(),generated:true});
      });
    }catch{/* Local writing is ready from frame one. */}
  }
  async function writeWelcome(scene,count,signal){
    try{
      const r=await fetch(COUNCIL_V7_API,{method:'POST',signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({mode:'opening',totalPlayers:count,transmissionNonce:councilTransmissionNonce(),tableLore:[
          'The Council has just connected to Collins Prime. Give the room a fresh, dry opening line in 18 to 24 words. The player introductions and title ceremony come later.'
        ]})});
      if(!r.ok)return;
      const {commentary,fastOpeningSource}=await r.json();
      if(fastOpeningSource==='ai-opening'&&typeof commentary==='string'&&commentary.length<240&&
        !commentary.includes('delegations are seated.')&&!/[<>/#*]/.test(commentary))
        Object.assign(scene,{line:commentary.trim(),generated:true});
    }catch{/* Continue with the scripted opening. */}
  }
  // Original, engraved insignia inside a rotating brass astrolabe.
  const glyphs={
    eye:'<path d="M-59 0 Q0 -63 59 0 Q0 63 -59 0Z" fill="none" stroke-width="4"/><circle r="21"/><circle r="12" fill="#181027"/><path d="M0 -56L5 -37H-5ZM0 56L5 37H-5Z"/>',
    star:'<path d="M0 -63L10 -12L47 -40L15 -6L61 0L15 6L47 40L10 12L0 63L-10 12L-47 40L-15 6L-61 0L-15 -6L-47 -40L-10 -12Z"/><circle r="8" fill="#181027"/>',
    leaf:'<path d="M-32 34Q-53 -27 44 -53Q53 38 -25 39L26 -29Z"/><path d="M-13 13L-47 56" stroke-width="4"/>',
    crown:'<path d="M-52 -25L-23 -5L0 -40L23 -5L52 -25L37 25H-37Z M-36 33H36V40H-36Z"/><path d="M0 -17L10 3L0 18L-10 3Z" fill="#181027"/><circle cy="-51" r="5"/>',
    coin:'<circle r="46" fill="none" stroke-width="5"/><path d="M0 -35L26 0L0 35L-26 0Z M0 -17L-11 0L0 17L11 0Z" fill-rule="evenodd"/>',
    compass:'<circle r="43" stroke-width="2" fill="none"/><path d="M30 -55L12 7L-30 55L-12 -7ZM-54 -28L-22 -5L-16 -16ZM54 28L22 5L16 16Z"/><circle r="7" fill="#181027"/>',
    banana:'<path d="M-59 14Q-56 8 -48 15C-23 25 24 0 28 -32L30 -51L41 -55L43 -39C70 20 2 71 -52 28Z" stroke-width="2"/><path d="M-52 21Q11 51 41 -33Q33 31 -26 31Z" fill="#975218" stroke="none"/><path d="M-45 20Q16 28 33 -31" fill="none" stroke="#fff5bd" stroke-width="3"/>'
  };
  function seal(type){
    const ticks=Array.from({length:72},(_,i)=>'<path transform="rotate('+i*5+')" d="M0 -104v'+(i%6?4:12)+'"/>').join('');
    return `<svg class="pc-seal" viewBox="-128 -128 256 256" aria-hidden="true">
      <defs><linearGradient id="pc-gold" x1="0" x2=".6" y2="1"><stop stop-color="#c28336"/><stop offset=".35" stop-color="#fff2bb"/><stop offset=".64" stop-color="#eab85c"/><stop offset=".9" stop-color="#a85c16"/><stop offset="1" stop-color="#ffdf87"/></linearGradient></defs>
      <g stroke="currentColor" fill="none">
        <circle r="110" opacity=".35"/><circle r="87" stroke-width="1.6"/><circle r="81" opacity=".4"/>
        <g class="pc-dial">${ticks}<circle cy="-110" r="3" fill="currentColor"/><circle cy="110" r="3" fill="currentColor"/></g>
        <path d="M-123 0H-74M74 0H123M0 -123V-74M0 74V123"/>
        <path d="M0 -126L5 -110L0 -95L-5 -110ZM0 126L5 110L0 95L-5 110Z" fill="currentColor"/>
      </g>
      <g fill="url(#pc-gold)" stroke="#ffe59a">${glyphs[type]}</g>
    </svg>`;
  }
  const esc=councilUiEsc;
  function display(scene,seats,practice){
    let data='';
    if(scene.stats?.length)data='<dl>'+scene.stats.map(([value,label])=>'<div><dt>'+label+'</dt><dd>'+esc(String(value))+'</dd></div>').join('')+'</dl>';
    if(scene.final&&!scene.gold&&!scene.mood)data='<ol>'+seats.map(s=>'<li><span>'+(!s.i&&!practice?'✦':s.i+1)+'</span>'+esc(s.name)+'</li>').join('')+'</ol>';
    return `<article>
      ${scene.gold?window.CouncilStage?.regalia()||seal('banana'):scene.icon==='eye'?'<div class="pc-eye-space"></div>':scene.icon?seal(scene.icon):''}
      <div class="pc-tag">${esc(scene.tag)}</div>
      <h2 class="${scene.title.length>20?'pc-long':''}">${esc(scene.title)}</h2>
      ${scene.sub?'<div class="pc-role">'+esc(scene.sub)+'</div>':''}
      ${data}
      ${'<p>'+esc(scene.line)+'</p>'}
      ${scene.foot?'<div class="pc-foot">'+esc(scene.foot)+'</div>':''}
    </article>`;
  }

  // One intervention per game. A shared mouse cannot identify its operator.
  const warned=new WeakSet();
  document.addEventListener('pointerover',e=>{
    const button=e.target.closest('#undoBtn, #undoFinal');
    if(!button||button.disabled||warned.has(state.assignments)||e.pointerType==='touch')return;
    const last=state.picks.at(-1);
    if(!last)return;
    const previous=councilFindProfile(councilLoadStore(),playerName(last.playerIdx));
    const address=key(previous?.displayName||'')==='chris'?'Christopher’s pick. Carefully now.':'Move the cursor away from the paperwork.';
    const timer=setTimeout(()=>{
      if(!button.isConnected||!button.matches(':hover')||button.disabled||warned.has(state.assignments))return;
      warned.add(state.assignments);
      toast(address);
      const second=setTimeout(()=>{
        if(button.isConnected&&button.matches(':hover')&&!button.disabled)toast('For fuck’s sake. I just had that laminated.');
      },2200);
      button.addEventListener('pointerleave',()=>clearTimeout(second),{once:true});
    },1500);
    button.addEventListener('pointerleave',()=>clearTimeout(timer),{once:true});
  });
  let active=false;
  // A quick equipment check with no draft state, stored result or AI writing request.
  function moodScenes(){
    return [
      ['composed','Composed','All delegates are seated. For the next eight seconds, I am at peace.'],
      ['intrigued','Intrigued','A faction selected in four seconds. Either you have a plan or you misclicked.'],
      ['suspicious','Suspicious','You said you were just a plant. Why does the plant have a fleet?'],
      ['irritated','Irritated','Christopher. Take your hand off the Mulligan button.'],
      ['unstable','System Instability','I have simulated fourteen million futures. In every single one, you press the fucking button.'],
      ['gold','Reverence','And yet, in the presence of the sacred fruit, even I must kneel.']
    ].map(([mood,title,line],i)=>({mood,title,line,icon:'eye',tag:'Council Intelligence',final:i===5}));
  }
  function play(practice,fruitOnly=false,moods=false){
    if(active)return;
    const inputs=[...document.querySelectorAll('#names input')].map(el=>el.value.trim());
    const examples=['Chris','Joshua','Ashley','Kevin','Shane','Spencer','J.D.','Guest'];
    const demo=practice && !inputs.some(Boolean);
    const names=practice?inputs.map((name,i)=>demo?examples[i]:name||'Player '+(i+1)):
      state.assignments.map(a=>playerName(a.playerIdx));
    const file=roster(names), all=program(file,practice);
    const scenes=moods?moodScenes():fruitOnly?all.filter(s=>s.prelude||s.gold):all;
    if(fruitOnly)scenes.at(-1).final=true;
    const dialog=document.createElement('dialog');
    dialog.id='procession';
    dialog.setAttribute('aria-label',practice?'Opening rehearsal':'Galactic Council opening ceremony');
    dialog.innerHTML=`${window.CouncilStage?.scenery()||'<div class="pc-sky"></div>'}
      <header><b>${moods?'Mood test':demo?'Sample crew':practice?'Rehearsal':'Collins Prime'}</b><span></span><button data-exit>${practice?'Exit':'Skip to order'}</button></header>
      <div class="pc-frame" aria-live="polite" aria-atomic="true"></div>
      <footer><button data-voice></button><button data-score aria-label="Ceremony sound effects"></button><button data-hold>Pause</button><button data-next>Next ›</button></footer>`;
    document.body.append(dialog);
    const get=s=>dialog.querySelector(s), frame=get('.pc-frame'),next=get('[data-next]'),
      hold=get('[data-hold]'),voice=get('[data-voice]'),skip=get('[data-exit]');
    const abort=new AbortController();
    const stage=window.CouncilStage?.create(dialog);
    const motion=stage&&!stage.reduced;
    const quiet=value=>{if(typeof hushScore==='function')hushScore(value)};
    let transition,leadIn,pending=null;
    let index=-1,timer,serial=0,paused=false,silent=!councilVoiceEnabled,closed=false;
    let device=false,utterance=null;
    const markVoice=()=>{voice.textContent=silent?'Voice off':device?'Device voice':'Voice on';voice.setAttribute('aria-pressed',String(!silent))};
    const stop=()=>{
      serial++;clearTimeout(timer);clearTimeout(leadIn);stage?.listen(null);councilStopVoice();
      if(utterance){
        utterance.onend=utterance.onerror=null;
        window.speechSynthesis.cancel();utterance=null;
      }
    };
    function finish(){
      if(closed)return;
      closed=true;
      clearTimeout(transition);stop();stage?.close();quiet(false);abort.abort();dialog.close();dialog.remove();active=false;
      if(!practice&&state.phase==='order'){
        state.phase='pick';
        renderPick();
        $('#stageScreen').scrollIntoView({block:'start',behavior:'instant'});
      }
    }
    function spokenText(scene){
      const name=scene.seat?.name;
      return ((name?name+'. ':'')+scene.line).replace(/[\/\\*_#]/g,' ').replace(/\s+/g,' ');
    }
    const moodOf=scene=>window.CouncilLens.ceremony(scene);
    // Only prepare the next audible cue. Wait for its writing pass and never
    // let a late result overwrite a caption that is already on screen.
    let welcomeReady,linesReady;
    async function prepareNext(i){
      const upcoming=scenes[i];
      if(!upcoming||typeof councilFetchSpeechBytes!=='function')return;
      if(i===1&&!fruitOnly)await welcomeReady;
      if(upcoming.seat)await linesReady;
      if(closed||silent||device||paused||index!==i-1||upcoming.audio)return;
      const cue={...upcoming,line:upcoming.seat?.line||upcoming.line};
      const text=spokenText(cue),mood=moodOf(cue);
      upcoming.audio={text,mood,bytes:councilFetchSpeechBytes(text,'opening',abort.signal,'',mood).catch(()=>null)};
    }
    function narrate(){
      const token=++serial, scene=scenes[index];
      const wait=delay=>{
        if(closed||paused||serial!==token||scene.final)return;
        clearTimeout(timer);
        timer=setTimeout(()=>{if(serial===token&&!paused)go(index+1)},delay);
      };
      const text=spokenText(scene),mood=moodOf(scene);
      const duration=scene.prelude?4600:Math.min(10800,Math.max(5200,text.split(' ').length*340+1000));
      const tail=scene.prelude?1890:scene.gold?1350:430;
      function ended(){
        if(token!==serial)return;
        stage?.listen(null);if(scene.gold)quiet(false);councilRestoreMusic();wait(tail);
      }
      function readSilently(){
        if(scene.gold&&scene.final)timer=setTimeout(()=>{if(token===serial)quiet(false)},duration);
        if(!scene.final)wait(duration+(scene.prelude?2000:0));
      }
      if(silent){readSilently();return}
      wait(duration+4000);
      const textOnly=()=>{if(token===serial){silent=true;markVoice();readSilently()}};
      function failed(){
        if(token!==serial)return;
        const synth=window.speechSynthesis;
        if(!synth||!window.SpeechSynthesisUtterance){textOnly();return}
        try{
          const voices=synth.getVoices().filter(v=>v.localService&&/^en[-_]/i.test(v.lang));
          const local=voices.find(v=>v.lang==='en-CA')||voices.find(v=>v.default)||voices[0];
          if(!local){textOnly();return}
          device=true;markVoice();
          utterance=new SpeechSynthesisUtterance(text);
          utterance.voice=local;utterance.lang=local.lang;
          utterance.rate=({composed:.96,intrigued:1.04,suspicious:.91,irritated:1.09,unstable:1.16,gold:.86})[mood];
          utterance.pitch=({intrigued:1.07,suspicious:.93,unstable:1.05,gold:.9})[mood]||1;utterance.volume=Math.min(1,councilVoiceVolume);
          utterance.onstart=()=>{
            if(token!==serial)return;
            stage?.listen(null,true);duckMusic(duration/1000+2);
          };
          utterance.onend=()=>{
            if(token!==serial)return;
            utterance=null;ended();
          };
          utterance.onerror=()=>{
            if(token!==serial)return;
            utterance=null;councilRestoreMusic();textOnly();
          };
          synth.speak(utterance);
        }catch{textOnly()}
      }
      if(device){failed();return}
      councilSpeak(text,'opening',ended,
        provider=>{
          if(token!==serial)return;
          voice.textContent=provider==='cartesia'?'Cartesia':provider==='openai-fallback'?'OpenAI voice':'AI voice';
          prepareNext(index+1);
          wait(Math.max(duration,1000*(councilVoiceSource?.buffer.duration||0)/(councilVoiceSource?.playbackRate?.value||1)+1600));
        },failed,
        scene.audio?.text===text&&scene.audio.mood===mood?scene.audio.bytes:null,'',mood);
    }
    function go(i){
      if(closed)return;
      if(pending!==null)return;
      stop();
      if(i>=scenes.length){finish();return}
      if(scenes[i].prelude)quiet(true);
      if(motion&&index>=0&&!paused){
        stage.leave(scenes[i]);pending=i;
        // The prelude already includes a two-second blackout. Do not add a second pause.
        const delay=scenes[index].prelude?0:610;
        transition=setTimeout(()=>show(i),delay);
      }else show(i);
    }
    function show(i){
      if(closed)return;
      pending=null;index=i;
      const scene=scenes[i];
      // Freeze the caption and speech together even if a response arrives mid-scene.
      if(scene.seat){scene.line=scene.seat.line;scene.generated=scene.seat.generated}
      scenes[i]={...scene};
      markVoice();
      quiet(Boolean(scene.prelude||scene.gold));
      stage?.enter(scene);
      dialog.classList.toggle('pc-gold',!!scene.gold);
      dialog.classList.toggle('pc-person',!!scene.seat);
      frame.innerHTML=display(scene,file.seats,practice);frame.scrollTop=0;
      get('header span').textContent=(scene.generated?'AI commentary  ·  ':'')+String(i+1).padStart(2,'0')+'  /  '+String(scenes.length).padStart(2,'0');
      hold.hidden=!!scene.final&&!paused;
      skip.hidden=!!scene.final&&!practice;
      next.textContent=scene.final?(practice?'Back to setup':'Begin draft ›'):'Next ›';
      next.focus({preventScroll:true});
      if(!paused){
        if(!stage||!i)narrate();
        else leadIn=setTimeout(narrate,scene.gold?2530:motion?940:0);
      }
    }
    next.onclick=()=>go(index+1);
    function skipToOrder(){
      if(practice){finish();return}
      clearTimeout(transition);pending=null;stop();stage?.pause(true);stage?.pause(false);
      paused=false;hold.textContent='Pause';show(scenes.length-1);
    }
    skip.onclick=skipToOrder;
    hold.onclick=()=>{
      paused=!paused;hold.textContent=paused?'Resume':'Pause';
      stage?.pause(paused);
      if(paused&&pending!==null){clearTimeout(transition);show(pending)}
      if(scenes[index].final&&!paused){hold.hidden=true;next.focus({preventScroll:true})}
      if(paused)stop();else narrate();
    };
    voice.onclick=()=>{
      stop();if(silent&&!councilVoiceEnabled)councilToggleVoice();
      silent=!silent;markVoice();if(!paused&&pending===null)narrate();
    };
    dialog.oncancel=e=>{e.preventDefault();if(practice||!scenes[index].final)skipToOrder()};
    dialog.addEventListener('keydown',e=>{
      if(e.repeat&&['Enter',' ','ArrowRight'].includes(e.key))e.preventDefault();
      else if(e.key==='ArrowRight'&&!scenes[index].final){e.preventDefault();go(index+1)}
    });
    dialog.showModal();active=true;markVoice();
    // Warm up the local voice list in case the remote service is unavailable.
    if(!silent)window.speechSynthesis?.getVoices();
    if(!fruitOnly&&!moods){
      welcomeReady=writeWelcome(scenes[1],file.seats.length,abort.signal);
      linesReady=writeLines(file.seats,abort.signal);
      if(practice)playCouncilStinger();
    }else {try{ensureAudio()}catch{}}
    go(0);
  }
  $('#procession-panel').hidden=false;
  $('#procession-rehearse').onclick=()=>play(true);
  $('#procession-fruit').onclick=()=>play(true,true);
  $('#procession-moods').onclick=()=>play(true,false,true);
  window.CouncilProcession={start(){
    try{play(false)}catch(error){
      console.warn('Using classic opening',error);
      $('#procession')?.remove();active=false;
      state.openingIntel=prepareCouncilOpening();renderSpeakerReveal();
    }
  }};
})();
