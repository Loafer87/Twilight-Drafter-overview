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
  const key=name=>name.toLowerCase().replace(/[^a-z]/g,'');
  const words=(n,unit)=>n+' '+unit+(n===1?'':'s');
  function roster(names,host){
    const store=councilLoadStore(), holder=councilBananaHolder(store);
    const season=window.CrewLedger?.build(store);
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
      const rep=season?.byId.get(id);
      const title=rep?.games>=2?rep.title:identity==='joshua' && (champion||!h.games)?'Self-appointed King of Twilight':role;
      return {i,id,name,identity,champion,title,icon,h,line:host.fresh("seat-"+councilHash(identity),lines)};
    });
    const recorded=store.sessions.filter(s=>s.status==='complete')
      .sort((a,b)=>(b.startedAt||b.completedAt)-(a.startedAt||a.completedAt));
    return {seats,holder:holder?.displayName,recorded};
  }

  // Only cite an incident when both participants are here and the record supports it.
  function callback({seats,recorded},host){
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
        line:host.fresh('botanical',[
          actor.name+' and '+target.name+' are both present. Following the Arborec incident, '+actor.name+', step away from '+target.name+'’s fucking button.',
          'The Arborec file is open again. '+target.name+', you may pick in peace. '+actor.name+', show me both hands.',
          actor.name+', the Council remembers what happened to '+target.name+'’s first pick. The plants remember too.'])};
    }
    const pairs=[];
    for(const x of seats) for(const y of seats){
      if(!x.id||!y.id||x.i>=y.i||x.id===y.id)continue;
      const games=recorded.filter(s=>[x,y].every(a=>s.players?.some(p=>p.profileId===a.id)));
      const victories=p=>games.filter(s=>s.winnerId===p.id).length;
      if(games.length>=2 && victories(x)+victories(y)>0)pairs.push({x,y,games,a:victories(x),b:victories(y)});
    }
    if(!pairs.length)return null;
    const pair=pairs[host.fresh('rivals',pairs.map((_,i)=>i))];
    const {x,y,games,a,b}=pair;
    return {tag:'Wins at shared tables',title:x.name+' & '+y.name,icon:'compass',
      line:'In '+words(games.length,'recorded game')+' together, '+x.name+' won '+a+' and '+y.name+' won '+b+'. '+host.fresh('rival-line',a===b?['A tie. How deeply inconvenient.','A draw. The historians are furious.']:['The Council recommends taking this personally.','Someone here has homework.','I will leave the arithmetic to the losing party.'])};
  }

  function program(file,practice,host,fruitOnly){
    const {seats,recorded,holder}=file;
    const last=recorded[0]?.startedAt, days=last?Math.floor((Date.now()-last)/86400000):0;
    const scenes=[];
    if(!fruitOnly){
      const wake=host.wake();file.openingLine=wake.line;
      scenes.push({...wake,tag:'Collins Prime  ·  Uplink established',icon:'eye',
        line:(days>0?'It’s been '+words(days,'day')+' since your last recorded game. ':'')+wake.line},
        {tag:'Galactic Council  ·  Session authorized',title:words(seats.length,'Delegation'),icon:'star',
        line:host.fresh('welcome',[
          'Against the advice of every surviving member of the ethics committee, I hereby convene the Galactic Council.',
          'The doors are sealed. All diplomatic immunity expires at the first mention of house rules. Let us begin.',
          'Attendance is recorded. Anyone wishing to leave early should have chosen a shorter game.'])});
    }
    const champion=seats.find(s=>s.champion),streak=champion?.h.winStreak||0;
    const prefix=champion?holder+'. '+(streak>1?words(streak,'consecutive recorded win')+'. ':''):
      holder?holder+' reigns in absentia. The title is protected. ':'The throne is vacant. ';
    const toast=host.fresh('proclamation',champion?[
      'Sovereign of the Peel. Protector of the Bunch. First of the Slightly Bruised.',
      'Custodian of the Sacred Curve. Supreme Commander of the Fruit Bowl.',
      'Chosen by the stars. Crowned by the Council. Priced by the kilogram.',
      'The only head of state whose crown must be stored at room temperature.'
    ]:holder?['You may conquer the galaxy. The banana has diplomatic immunity.',
      'Even an empty chair outranks the rest of you.','The fruit regrets that it cannot attend. It sends no further regrets.']:
      ['The fruit is under armed guard. Do not make me explain this to the grocer.',
      'An entire galaxy awaits the appointment of one very important piece of fruit.',
      'Let the record show that, for once, nobody here is qualified.']);
    const suffix=champion?' '+host.fresh('dismissal',[
      'You may all sit. '+holder+', you may stop waving.',
      'Please be seated. The crown adds nothing to your initiative.',
      'Be seated. The throne is a rental.']):'';
    scenes.push({prelude:true,tag:'A point of order',title:'',line:host.fresh('rise',[
      'Before we proceed, there is the matter of the fruit. All rise.',
      'Seal the chamber. Open the fruit bowl. All rise.',
      'Delegates, remove your hats. The sacred curve approaches. All rise.',
      'There is one authority even I must answer to. All rise.'])},
      {gold:true,tag:'Order of the Golden Banana',title:holder||'Vacant Throne',prefix,suffix,
        sub:state.alliance?'Alliance game · Host controls succession':champion?'Title on the line':holder?'Holder absent  ·  Title protected':'No holder recorded',
        line:prefix+toast+suffix});
    if(fruitOnly)return scenes;
    const incident=window.CrewLedger?.callback(seats,recorded,host)||window.ChamberForecasts?.callback(seats,recorded)||callback(file,host);
    if(incident)scenes.push(incident);
    for(const seat of seats){
      const {name,i,h,title,icon,line}=seat;
      const stats=[[h.wins||0,'Wins'],[h.games||0,'Games'],[h.games?h.winRate+'%':'—','Win rate']];
      scenes.push({seat,tag:(practice?'Seat ':'Pick ')+String(i+1).padStart(2,'0')+(!i&&!practice?'   ✦   Speaker':''),
        title:name,sub:title,icon,stats,line,foot:h.lastGame?.faction?'Last campaign  ·  '+h.lastGame.faction+(h.lastGame.won?'  ·  Victory':'  ·  Defeat'):''});
    }
    scenes.push({final:true,tag:practice?'Rehearsal complete':'Order sealed',title:practice?'Delegations':'Council Order',
      line:practice?'The real draft order remains classified. No games have been recorded.':seats[0].name+' has the Speaker token. '+host.fresh('speaker',['The floor is yours. Try to leave us a floor.','Proceed before anyone studies the rules.','Your first decision will be used against you.'])});
    return scenes;
  }

  async function writeLines(seats,signal,host){
    const subjects=seats.map(p=>({title:p.title,habits:p.h.tableLore?.slice(0,7),previousFaction:p.h.lastGame?.faction,direction:host.style}));
    try{
      const r=await fetch(COUNCIL_V7_API,{method:'POST',headers:{'Content-Type':'application/json'},
        signal,body:JSON.stringify({mode:'procession',seats:subjects})});
      if(!r.ok)return;
      const {lines}=await r.json();
      if(!Array.isArray(lines)||lines.length!==seats.length)return;
      lines.forEach((line,i)=>{
        if(typeof line==='string'&&line.trim()&&line.length<=165&&!/[<>/#*\n]/.test(line)&&host.accept('roast',line))
          Object.assign(seats[i],{line:line.trim(),generated:true});
      });
    }catch{/* Local writing is ready from frame one. */}
  }
  async function writeBeat(scene,file,signal,host){
    const champion=file.seats.find(s=>s.champion);
    const brief=scene.gold?[
      'Write ONLY a fresh, absurdly reverent 12 to 20 word toast about a ceremonial golden banana. The announcer handles names, titles, attendance, streaks and the command to stand. Never repeat them. No greeting, seating orders, names, scores or factual claims.',
      state.alliance?'Joke about the sacred fruit enjoying diplomatic immunity in an alliance game.':champion?'Celebrate the sacred fruit. The holder is defending it against '+(file.seats.length-1)+' challengers. Their previous faction was '+(champion.h.lastGame?.faction||'unknown')+'. Their recorded win streak is '+(champion.h.winStreak||0)+'. Use one image from this context without repeating the facts.':
        file.holder?'The holder is absent. The fruit cannot change hands. Joke about its diplomatic protection.':'There is no holder. Praise the vacant throne.'
    ]:[
      host.opening[3],
      'The host already said: '+file.openingLine+'. Continue that premise with a new dry punchline in 12 to 22 words. The roll call and title ceremony come later. Do not repeat a greeting.'
    ];
    try{
      const r=await fetch(COUNCIL_V7_API,{method:'POST',signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({mode:'opening',totalPlayers:file.seats.length,transmissionNonce:councilTransmissionNonce(),
          tableLore:[...brief,'Private acting direction: '+host.style]})});
      if(!r.ok)return;
      const {commentary,fastOpeningSource}=await r.json();
      if(fastOpeningSource!=='ai-opening'||typeof commentary!=='string')return;
      const line=commentary.trim();
      if(line.length>215||/delegations are seated|[<>/#*\n]/i.test(line))return;
      if(scene.gold&&(/\b(all rise|sit|stand|seated|welcome|streak|wins?|champion|holder|defends?|present|absent|attend|delegations?)\b|[0-9]/i.test(line)||
        (file.holder&&line.toLowerCase().includes(file.holder.toLowerCase()))))return;
      if(host.accept('ai',line))Object.assign(scene,{line:scene.gold?scene.prefix+line+scene.suffix:line,generated:true});
    }catch{/* The ceremony is complete even when the service is offline. */}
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
    const portrait=scene.portrait&&window.GazettePress?.face(scene.portrait);
    const art=portrait?'<img class="pc-chronicle" src="'+esc(portrait.url)+'" alt="" style="object-position:'+esc(portrait.position||'center')+'">':'';
    if(scene.stats?.length)data='<dl>'+scene.stats.map(([value,label])=>'<div><dt>'+label+'</dt><dd>'+esc(String(value))+'</dd></div>').join('')+'</dl>';
    if(scene.final&&!scene.gold&&!scene.mood)data='<ol>'+seats.map(s=>'<li><span>'+(!s.i&&!practice?'✦':s.i+1)+'</span>'+esc(s.name)+'</li>').join('')+'</ol>';
    return `<article>
      ${art||(scene.gold?window.CouncilStage?.regalia()||seal('banana'):scene.icon==='eye'?'<div class="pc-eye-space"></div>':scene.icon?seal(scene.icon):'')}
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
    const button=e.target.closest('#undoBtn, [data-appeal]');
    if(!button||button.disabled||warned.has(state.assignments)||e.pointerType==='touch')return;
    const active=state.assignments[state.current];
    if(!active||state.rehearsing)return;
    const previous=councilFindProfile(councilLoadStore(),playerName(active.playerIdx));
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
  // A fictional table exercises the live reaction logic without touching a draft.
  function moodScenes(host,names){
    const [slow,fast]=names, scenes=[];
    function cue(mood,title,line){scenes.push({mood,title,line,icon:'eye',tag:'Simulated draft'})}
    const story=host.fresh('story',['stall','appeal']);
    cue('composed','Composed',host.fresh('calm',[
      'The agenda contains one item. Choose a faction. I have allowed the entire evening.',
      'All delegates are seated. For the next eight seconds, I am at peace.',
      'The chamber is quiet. I should have taken a recording.']));
    if(story==='appeal'){
      host.observe({type:'lock',player:fast,elapsedSeconds:3});
      cue(host.mood,'Intrigued',host.fresh('speed',[
        fast+', three seconds. We have a new favourite. Nobody tell the others.',
        fast+', you decided before the clerk finished uncapping his pen. I may cry.']));
      host.observe({type:'lock',player:slow,elapsedSeconds:21,selectionSwitches:2});
      cue('suspicious','Suspicious',host.fresh('switches',[
        slow+', you changed your mind twice. Shall we put it in pencil?',
        'Two changes of heart, '+slow+'. Is the third one legally binding?']));
      host.observe({type:'undo',player:slow});
      cue(host.mood,'Irritated',host.fresh('undo',[
        'A Collins Mulligan. '+slow+', I have just had that page laminated.',
        slow+', your appeal has been granted. Would you like to appeal that too?']));
      host.observe({type:'slow-deliberation',player:slow,level:1,elapsedSeconds:30});
      cue(host.mood,'System Instability',host.fresh('post-undo',[
        'You made me reverse time so you could sit there for another thirty seconds?',
        fast+' picked in three seconds. You have had two timelines. Choose a fucking faction.']));
    }else{
    host.observe({type:'slow-deliberation',player:slow,level:1,elapsedSeconds:30});
    cue(host.mood,'Suspicious',host.fresh('delay',[
      slow+', thirty seconds. Are you selecting a faction or waiting for one to evolve?',
      slow+', you have been staring at the same card for thirty seconds. Did it blink first?']));
    host.observe({type:'slow-deliberation',player:slow,level:2,elapsedSeconds:105});
    cue(host.mood,'Irritated',host.fresh('temper',[
      'A minute and forty-five seconds. '+slow+', the plastic ships are beginning to look impatient.',
      slow+'. The faction you are considering has had time to develop a written language.']));
    host.observe({type:'slow-deliberation',player:slow,level:3,elapsedSeconds:210});
    cue(host.mood,'System Instability',host.fresh('red',[
      'Three and a half minutes. I have simulated fourteen million futures. In every single one, you are still fucking deciding.',
      'The universe is expanding faster than your shortlist is shrinking. Pick. A. Fucking. Faction.']));
    host.observe({type:'lock',player:slow,elapsedSeconds:211});
    host.observe({type:'lock',player:fast,elapsedSeconds:4});
    cue(host.mood,'Intrigued',host.fresh('relief',[
      fast+'. Four seconds. Beautiful. '+slow+', were you watching? That was a decision.',
      'Four seconds, '+fast+'. I could kiss you. '+slow+', I would settle for a written apology.']));
    }
    scenes.splice(1+Math.floor(Math.random()*5),0,host.incident(slow,2,2,true));
    cue('gold','Reverence',host.fresh('peace',[
      'And yet, in the presence of the sacred fruit, even I must kneel.',
      'My apologies. I forgot we were in the presence of the Banana.',
      'At last, a curve I can believe in. Bless the fruit.']));
    scenes.at(-1).final=true;
    return scenes;
  }
  function play(practice,fruitOnly=false,moods=false,interruption=null,resume=null){
    if(active){resume?.();return}
    const inputs=[...document.querySelectorAll('#names input')].map(el=>el.value.trim());
    const examples=['Chris','Joshua','Ashley','Kevin','Shane','Spencer','J.D.','Guest'];
    const demo=practice && !inputs.some(Boolean);
    const names=practice?inputs.map((name,i)=>demo?examples[i]:name||'Player '+(i+1)):
      state.assignments.map(a=>playerName(a.playerIdx));
    const host=practice?window.CouncilPersonality.create(true):window.CouncilPersonality.live;
    const file=moods||interruption?null:roster(names,host);
    const scenes=interruption?[{...interruption,final:true}]:moods?moodScenes(host,names):program(file,practice,host,fruitOnly);
    const previous=file&&!fruitOnly?window.GalacticChronicles?.previous()||[]:[];
    if(previous.length)scenes.unshift(...previous);
    const welcomeIndex=previous.length+1;
    if(fruitOnly)scenes.at(-1).final=true;
    const dialog=document.createElement('dialog');
    dialog.id='procession';
    dialog.setAttribute('aria-label',interruption?'Priority transmission':practice?'Opening rehearsal':'Galactic Council opening ceremony');
    dialog.innerHTML=`${window.CouncilStage?.scenery()||'<div class="pc-sky"></div>'}
      <header><b>${interruption?'Council override':moods?'Mood test':demo?'Sample crew':practice?'Rehearsal':'Collins Prime'}</b><span></span><button data-exit>${interruption?'Skip':practice?'Exit':'Skip to order'}</button></header>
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
      if(resume){resume();return}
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
    let welcomeReady,linesReady,goldReady;
    async function prepareNext(i){
      const upcoming=scenes[i];
      if(!upcoming||typeof councilFetchSpeechBytes!=='function')return;
      if(i===welcomeIndex&&!fruitOnly)await welcomeReady;
      if(upcoming.gold)await goldReady;
      if(upcoming.seat)await linesReady;
      if(closed||silent||device||paused||index!==i-1||upcoming.audio)return;
      const cue={...upcoming,line:upcoming.seat?.line||upcoming.line};
      const text=spokenText(cue),mood=moodOf(cue);
      upcoming.audio={text,mood,bytes:councilFetchSpeechBytes(text,'opening',abort.signal,'',mood).catch(()=>null)};
    }
    function narrate(){
      const token=++serial, scene=scenes[index];
      const wait=delay=>{
        if(closed||paused||serial!==token||scene.ack||(scene.final&&!interruption))return;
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
        if(!scene.final||interruption)wait(duration+(scene.prelude?2000:0));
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
      dialog.dataset.cue=scene.kind||'';
      frame.innerHTML=display(scene,file?.seats||[],practice);frame.scrollTop=0;
      get('header span').textContent=(scene.generated?'AI commentary  ·  ':'')+String(i+1).padStart(2,'0')+'  /  '+String(scenes.length).padStart(2,'0');
      hold.hidden=!!scene.final&&!paused;
      skip.hidden=!!scene.final&&!practice&&!interruption;
      next.textContent=scene.ack?'Duly acknowledged':interruption?'Return to ruling ›':scene.final?(practice?'Back to setup':'Begin draft ›'):'Next ›';
      next.focus({preventScroll:true});
      if(!paused){
        if(!stage||!i)narrate();
        else leadIn=setTimeout(narrate,scene.gold?2530:motion?940:0);
      }
    }
    next.onclick=()=>go(index+1);
    function skipToOrder(){
      if(practice||interruption){finish();return}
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
    dialog.oncancel=e=>{e.preventDefault();if(practice||interruption||!scenes[index].final)skipToOrder()};
    dialog.addEventListener('keydown',e=>{
      if(e.repeat&&['Enter',' ','ArrowRight'].includes(e.key))e.preventDefault();
      else if(e.key==='ArrowRight'&&!scenes[index].final){e.preventDefault();go(index+1)}
    });
    dialog.showModal();active=true;markVoice();
    // Warm up the local voice list in case the remote service is unavailable.
    if(!silent)window.speechSynthesis?.getVoices();
    if(file)goldReady=writeBeat(scenes.find(s=>s.gold),file,abort.signal,host);
    if(file&&!fruitOnly){
      welcomeReady=writeBeat(scenes[welcomeIndex],file,abort.signal,host);
      linesReady=writeLines(file.seats,abort.signal,host);
      if(practice)playCouncilStinger();
    }else {try{ensureAudio()}catch{}}
    go(0);
  }
  $('#procession-panel').hidden=false;
  $('#procession-rehearse').onclick=()=>play(true);
  $('#procession-fruit').onclick=()=>play(true,true);
  $('#procession-moods').onclick=()=>play(true,false,true);
  window.CouncilProcession={
    interrupt(scene){
      return new Promise(resolve=>{
        try{play(false,false,false,scene,resolve)}
        catch{document.querySelector('#procession')?.remove();active=false;resolve()}
      });
    },
    start(){
    try{play(false)}catch(error){
      console.warn('Using classic opening',error);
      $('#procession')?.remove();active=false;
      state.openingIntel=prepareCouncilOpening();renderSpeakerReveal();
    }
  }};
})();
