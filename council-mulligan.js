/* Collins Mulligan: undo UI + Council-context rollback for erased picks. */
(function(){
  const PICK_TRACES=new Map(),pending=new Map();
  let rulingTimer,voiceTimer;
  let latestVerdictTrace=null;
  const mulliganUsedByPlayer=new Set();
  const mulliganPenaltyByPlayer=new Map();
  const RULES_KEY='ti4-collins-mulligan-rules-v1';
  const mulliganRules={dropOrder:false,dropFaction:false,mode:'chaos',weights:Tribunal.weights()};
  function loadMulliganRules(){
    let saved={};
    try{saved=JSON.parse(localStorage.getItem(RULES_KEY)||'{}')||{}}catch{}
    const p=new URLSearchParams(location.search);
    mulliganRules.dropOrder=p.has('cmOrder')?p.get('cmOrder')==='1':Boolean(saved.dropOrder);
    mulliganRules.dropFaction=p.has('cmFaction')?p.get('cmFaction')==='1':Boolean(saved.dropFaction);
    const mode=p.get('cmMode')||(p.has('cmOrder')||p.has('cmFaction')?'classic':saved.mode);
    mulliganRules.mode=Tribunal.modes.includes(mode)?mode:mulliganRules.dropOrder||mulliganRules.dropFaction?'classic':'chaos';
    mulliganRules.weights=Tribunal.weights(p.has('cmOdds')?p.get('cmOdds').split(','):saved.weights);
  }
  function saveMulliganRules(){try{localStorage.setItem(RULES_KEY,JSON.stringify(mulliganRules))}catch{}}
  function renderMulliganRules(){
    const host=document.querySelector('#homeRules')||document.querySelector('#setupScreen .panel:nth-child(2)');if(!host)return;
    let box=document.querySelector('#mulliganRulesBox');
    if(!box){
      box=document.createElement('div');box.id='mulliganRulesBox';box.className='mulligan-rules-box';
      host.insertBefore(box,host.querySelector('.seedbox'));
    }
    Tribunal.setup(box,mulliganRules,saveMulliganRules);
  }
  function syncDraftUrlRules(){
    if(typeof draftUrl!=='function')return;
    const baseDraftUrl=draftUrl;
    draftUrl=function(){
      const raw=baseDraftUrl();
      try{const u=new URL(raw);u.searchParams.set('cmOrder',mulliganRules.dropOrder?'1':'0');u.searchParams.set('cmFaction',mulliganRules.dropFaction?'1':'0');u.searchParams.set('cmMode',mulliganRules.mode);u.searchParams.set('cmOdds',mulliganRules.weights.join(','));return u.toString()}catch(e){return raw}
    };
  }
  function syncSessionOrder(){
    try{
      const store=councilLoadStore(),session=councilCurrentSession(store);if(!session)return;
      const ordered=[];
      state.assignments.forEach((a,i)=>{
        const profile=councilFindProfile(store,playerName(a.playerIdx)),seat=profile?session.players.find(p=>p.profileId===profile.id):null;
        if(seat){seat.order=i+1;seat.speaker=Boolean(a.speaker);ordered.push(seat)}
      });
      session.players.forEach(seat=>{if(!ordered.includes(seat))ordered.push(seat)});
      if(state.alliance)session.teams=Alliance.assign(state.alliance.teams,state.assignments.map(a=>a.playerIdx)).map(({logo,...t})=>t);
      session.players=ordered;councilSaveStore(store);
    }catch(e){}
  }
  function applyMulliganPenalties(target){
    const details=[];let idx=state.assignments.findIndex(a=>a.playerIdx===target.playerIdx);if(idx<0)return details;
    state.assignments.forEach((a,i)=>{if(typeof a.speaker!=='boolean')a.speaker=state.speakerOrder?.[0]===a.playerIdx||i===0});
    const assignment=state.assignments[idx];
    if(mulliganRules.mode!=='classic'){
      const c=Tribunal.roll(mulliganRules,rngFrom(state.seed+'|ruling|'+target.playerIdx));
      const p=Tribunal.sentence(c,assignment.options.length,idx,state.assignments.length);
      Tribunal.release(assignment,p);
      state.assignments.splice(idx,1);state.assignments.splice(p.to,0,assignment);
      state.assignments.forEach((a,i)=>a.pos=i);
      if(p.to===idx){
        const n=Tribunal.deal(assignment).length;
        if(n<p.size)p.details[0]=n+' fresh choices · pool limit';
      }
      mulliganPenaltyByPlayer.set(String(target.playerIdx),p);
      if(!state.rehearsing){syncSessionOrder();Tribunal.record()}
      return p;
    }
    if(mulliganRules.dropFaction){
      const before=assignment.options.length;
      if(before>1&&assignment.options.some(f=>f.name===target.faction)){
        assignment.options=assignment.options.filter(f=>f.name!==target.faction);
        details.push(`${target.faction} burned`);
      }else if(before<=1)details.push('faction penalty waived — one option minimum');
    }
    if(mulliganRules.dropOrder&&idx<state.assignments.length-1){
      const [moved]=state.assignments.splice(idx,1);state.assignments.splice(idx+1,0,moved);
      state.assignments.forEach((a,i)=>a.pos=i);
      details.push('dropped one draft position');
      state.current=idx;
    }else{
      state.assignments.forEach((a,i)=>a.pos=i);
      state.current=state.assignments.findIndex(a=>a.playerIdx===target.playerIdx);
    }
    const penalty={used:true,dropOrder:Boolean(mulliganRules.dropOrder&&idx<state.assignments.length-1),dropFaction:Boolean(mulliganRules.dropFaction&&details.some(x=>x.endsWith(' burned'))),burnedFaction:details.find(x=>x.endsWith(' burned'))?.replace(/ burned$/,'')||null,details:[...details]};
    mulliganPenaltyByPlayer.set(String(target.playerIdx),penalty);
    Object.assign(penalty,{id:'classic',title:'Classic',rejected:[target.faction]});
    assignment.tribunal=penalty;
    if(!state.rehearsing){syncSessionOrder();Tribunal.record()}
    return penalty;
  }

  function clean(value){return String(value||'').replace(/\s+/g,' ').trim()}
  function removeRemembered(list,value,key){
    const target=clean(value).toLowerCase();
    if(!target)return list;
    const next=(Array.isArray(list)?list:[]).filter(x=>clean(x).toLowerCase()!==target);
    try{localStorage.setItem(key,JSON.stringify(next))}catch(e){}
    return next;
  }
  function forgetReactionTrace(result){
    if(!result||result.source!=='llm')return;
    const headline=clean(result.title||result.headline);
    if(headline)councilRecentHeadlines=removeRemembered(councilRecentHeadlines,headline,COUNCIL_RECENT_HEADLINES_KEY);
    const achievement=clean(result.achievement?.title);
    if(achievement)councilRecentAchievements=removeRemembered(councilRecentAchievements,achievement,COUNCIL_RECENT_ACHIEVEMENTS_KEY);
    const director=clean(result.directorMode||result.performanceShape);
    if(director)councilRecentPerformanceShapes=removeRemembered(councilRecentPerformanceShapes,director,COUNCIL_RECENT_SHAPES_KEY);
    const bodyPattern=clean(result.bodyPattern);
    if(bodyPattern)councilRecentBodyPatterns=removeRemembered(councilRecentBodyPatterns,bodyPattern,COUNCIL_RECENT_BODY_PATTERNS_KEY);
    for(const motif of Array.isArray(result.comedyMotifs)?result.comedyMotifs:[]){
      councilRecentComedyMotifs=removeRemembered(councilRecentComedyMotifs,motif,COUNCIL_RECENT_COMEDY_MOTIFS_KEY);
    }
  }
  function pauseImpatienceForMulligan(){
    window.__councilMulliganPauseImpatience=true;
    try{if(typeof councilImpatienceClear==='function')councilImpatienceClear({hide:true,stopVoice:false})}catch(e){}
  }
  function resumeDraft(){
    clearTimeout(voiceTimer);
    window.CouncilGalaxy?.fade();councilStopVoice();
    if(!window.__councilMulliganPauseImpatience)return;
    window.__councilMulliganPauseImpatience=false;
    $('#stageScreen').inert=false;
    councilObserverState().turn=null;
    const a=state.assignments[state.current];
    if(a.tribunal?.forced){
      state.selected=a.options[0].name;
      confirmSelection();
    }else renderPick();
  }
  function closeMulliganRuling(){
    const el=$('#mulliganRuling');
    if(el.querySelector('button').disabled)return;
    el.classList.remove('open');
    resumeDraft();
  }
  function ensureMulliganRulingUi(){
    if(!document.querySelector('#councilMulliganRulingStyle')){
      const style=document.createElement('style');style.id='councilMulliganRulingStyle';style.textContent=`
        .mulligan-ruling{position:fixed;inset:0;z-index:4900;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 50% 42%,rgba(27,44,83,.48),rgba(3,4,12,.94) 62%,#020207 100%);opacity:0;pointer-events:none;transition:opacity .18s ease;font-family:'Rajdhani',sans-serif}
        .mulligan-ruling.open{opacity:1;pointer-events:auto}
        .mulligan-ruling-card{width:min(760px,94vw);padding:32px 36px;border:1px solid rgba(118,166,255,.72);background:linear-gradient(145deg,rgba(9,15,34,.99),rgba(5,4,16,.995));box-shadow:0 28px 110px rgba(0,0,0,.82),0 0 70px rgba(80,135,255,.18);text-align:center}
        .mulligan-ruling-code{font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:#84b0ff;font-weight:800;margin-bottom:12px}
        .mulligan-ruling-title{font-family:'Cinzel',serif;font-size:clamp(27px,4.6vw,46px);line-height:1.05;color:#f0f5ff;text-transform:uppercase;margin-bottom:15px}
        .mulligan-ruling-text{font-size:20px;line-height:1.45;color:#d8e0ee;max-width:650px;margin:0 auto}
        .mulligan-ruling-consequences{display:grid;gap:8px;margin:20px auto 23px;max-width:610px}
        .mulligan-ruling-consequences div{padding:10px 12px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.025);color:#bfcbe0;font-size:14px;letter-spacing:.06em;text-transform:uppercase}
        .mulligan-ruling button{border:1px solid rgba(118,166,255,.66);background:rgba(82,130,230,.1);color:#e5eeff;font:800 12px 'Rajdhani',sans-serif;letter-spacing:.15em;text-transform:uppercase;padding:11px 18px;cursor:pointer}
        @media(max-width:650px){.mulligan-ruling-card{padding:25px 20px}.mulligan-ruling-text{font-size:18px}}
      `;document.head.appendChild(style);
    }
    let el=document.querySelector('#mulliganRuling');
    if(!el){
      el=document.createElement('div');el.id='mulliganRuling';el.className='mulligan-ruling';el.setAttribute('role','alertdialog');el.setAttribute('aria-modal','true');
      el.innerHTML=`<div class="mulligan-ruling-card"><div class="tr-dial"><div class="tr-wheel"></div><div class="council-lens incident-orb" data-mood="irritated"></div></div><div class="tr-shards" aria-hidden="true"></div><div class="mulligan-ruling-code">Council tribunal</div><div class="gx-evidence"></div><div class="mulligan-ruling-title">Collins Mulligan Approved</div><div class="mulligan-ruling-text" id="mulliganRulingText"></div><div class="mulligan-ruling-consequences" id="mulliganRulingConsequences"></div><button type="button">Accept Consequences →</button></div>`;document.body.appendChild(el);

    }
    return el;
  }
  function mulliganRulingCopy(target,penalty){
    const player=target?.player||'Delegate',bits=[];
    if(penalty?.dropFaction&&penalty.burnedFaction)bits.push(`FACTION REVOKED // ${penalty.burnedFaction}`);
    else if(mulliganRules.dropFaction)bits.push('FACTION PENALTY WAIVED // ONE OPTION MINIMUM');
    if(penalty?.dropOrder)bits.push('DRAFT ORDER // DROPPED ONE POSITION');
    else if(mulliganRules.dropOrder)bits.push('DRAFT ORDER PENALTY WAIVED // ALREADY AT THE BOTTOM');
    if(!bits.length)bits.push('OPTIONAL PENALTIES // NONE ACTIVE');
    let body=`${player}, the Council is allowing the Collins Mulligan to proceed. This is already more mercy than the procedure deserves.`;
    if(penalty?.dropFaction&&penalty?.dropOrder)body+=' You have now lost one faction and dropped one place in the draft order. The universe has charged a restocking fee.';
    else if(penalty?.dropFaction)body+=' You have now lost one faction. Apparently indecision has a disposal fee.';
    else if(penalty?.dropOrder)body+=' You have now dropped one place in the draft order. Someone else gets to benefit from your crisis.';
    else body+=mulliganRules.dropFaction||mulliganRules.dropOrder?' Your penalties have been waived. Enjoy the loophole.':' No optional penalties are active, which the Council finds embarrassingly lenient.';
    const spoken=[];
    if(penalty?.dropFaction&&penalty.burnedFaction)spoken.push(`Faction revoked: ${penalty.burnedFaction}`);
    else if(mulliganRules.dropFaction)spoken.push('Faction penalty waived. One option minimum.');
    if(penalty?.dropOrder)spoken.push('Draft order penalty: dropped one position.');
    else if(mulliganRules.dropOrder)spoken.push('Draft order penalty waived. Already at the bottom.');
    if(!spoken.length)spoken.push('No optional penalties are active.');
    const speech=`Collins Mulligan approved. ${body} ${spoken.join(' ')}`;
    return{body,bits,speech};
  }
  function showMulliganRuling(target,p,practice=false){
    const el=ensureMulliganRulingUi(),wheel=mulliganRules.mode!=='classic';
    const get=s=>el.querySelector(s),button=get('button'),title=get('.mulligan-ruling-title');
    button.onclick=closeMulliganRuling;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const delay=wheel&&!reduced?2950:0;
    const mood=p.id==='divine'||p.id==='force'||!practice&&councilPressure()>=4?'unstable':'irritated';
    const copy=wheel?{body:target.player+'. '+p.line+(practice?'':Tribunal.precedent(target.player)),
      bits:p.details}:mulliganRulingCopy(target,p);
    if(wheel){
      const cases=Tribunal.odds(mulliganRules),c=cases.find(x=>x.id===p.id);
      const dial=get('.tr-dial');
      dial.style.setProperty('--wheel','conic-gradient('+cases.map(x=>x.color+' '+x.start*360+'deg '+x.end*360+'deg').join(',')+')');
      dial.style.setProperty('--turn',(1440-(c.start+c.end)*180)+'deg');
      dial.style.setProperty('--glow',c.color);
      copy.speech=p.title+'. '+copy.body+' '+p.details.join('. ').replace('→', 'to').replaceAll('·','.');
      get('.tr-shards').innerHTML=p.rejected.map((name,i)=>{
        const f=factions.find(x=>x.name===name);
        const face=f?.portrait?.url?'<img src="'+councilUiEsc(f.portrait.url)+'" alt="">':councilUiEsc(initials(name));
        return '<span style="--i:'+i+'">'+Array.from({length:8},(_,j)=>'<i style="--j:'+j+';--x:'+((j%2?1:-1)*(20+j*6))+'px">'+face+'</i>').join('')+'</span>';
      }).join('');
    }
    el.dataset.practice=String(practice);
    el.classList.toggle('tr-active',wheel);el.classList.toggle('tr-spinning',Boolean(delay));
    get('.mulligan-ruling-code').textContent=(practice?'Rehearsal':'Collins Tribunal')+'  ·  '+mulliganRules.mode;
    get('.gx-evidence').textContent=wheel?'':target.faction;
    title.textContent=delay?'Deliberating…':'Collins Mulligan Approved';
    get('#mulliganRulingText').textContent='';
    get('#mulliganRulingConsequences').innerHTML='';
    window.CouncilGalaxy?.tribunal(false);
    window.CouncilLens.set(get('.incident-orb'),mood);
    button.disabled=Boolean(delay);button.textContent=practice?'Return to setup':p.forced?'Reveal assignment ›':'Accept consequences ›';
    el.classList.add('open');el.scrollTop=0;
    function reveal(){
      el.classList.remove('tr-spinning');
      if(wheel)title.textContent=p.title;
      get('#mulliganRulingText').textContent=copy.body;
      get('#mulliganRulingConsequences').innerHTML=copy.bits.map(x=>'<div>'+councilUiEsc(x)+'</div>').join('');
      button.disabled=false;button.focus({preventScroll:true});
      if(!practice)window.PlayerTerminals?.rule(target.playerIdx,el,button,copy.body+' '+copy.bits.join(' '));
      if(councilVoiceEnabled)voiceTimer=setTimeout(()=>councilSpeak(copy.speech,'pick',null,null,null,null,'',mood),100);
    }
    if(delay)rulingTimer=setTimeout(reveal,delay);else reveal();
  }
  function ensureAssassinationUi(){
    if(!document.querySelector('#councilMulliganAssassinationStyle')){
      const style=document.createElement('style');style.id='councilMulliganAssassinationStyle';style.textContent=`
        .mulligan-assassination{position:fixed;inset:0;z-index:5000;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 50% 45%,rgba(88,0,18,.58),rgba(3,0,8,.96) 58%,#020105 100%);opacity:0;pointer-events:none;transition:opacity .18s ease;font-family:'Rajdhani',sans-serif}
        .mulligan-assassination.open{opacity:1;pointer-events:auto}
        .mulligan-assassination-card{width:min(800px,94vw);border:1px solid rgba(255,76,94,.95);box-shadow:0 0 0 1px rgba(255,255,255,.04) inset,0 30px 120px rgba(0,0,0,.85),0 0 90px rgba(255,25,60,.32);background:linear-gradient(145deg,rgba(32,1,10,.99),rgba(7,2,13,.995));padding:34px 38px;text-align:center;position:relative;overflow:hidden}
        .mulligan-assassination-card:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 4px,rgba(255,255,255,.018) 5px);pointer-events:none}
        .mulligan-assassination-code{font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:#ff7584;font-weight:700;margin-bottom:15px}
        .mulligan-assassination-title{font-family:'Cinzel',serif;font-size:clamp(28px,5vw,52px);line-height:1.02;color:#fff2f3;text-transform:uppercase;text-shadow:0 0 26px rgba(255,52,82,.35);margin-bottom:18px}
        .mulligan-assassination-text{font-size:21px;line-height:1.42;color:#f1dfe4;max-width:690px;margin:0 auto 24px}
        .mulligan-assassination-kill{font-size:14px;letter-spacing:.18em;text-transform:uppercase;color:#ff5268;font-weight:800;margin:22px auto;max-width:690px}
        .mulligan-assassination button{border:1px solid rgba(255,107,126,.8);background:rgba(255,52,82,.08);color:#ffd9df;font:700 13px 'Rajdhani',sans-serif;letter-spacing:.16em;text-transform:uppercase;padding:11px 18px;cursor:pointer}
        .mulligan-assassination.open .mulligan-assassination-card{animation:mulliganAssassinationHit .18s linear 3}
        @keyframes mulliganAssassinationHit{50%{transform:translate(2px,-1px);filter:brightness(1.3)}75%{transform:translate(-2px,1px)}}
        @media(max-width:650px){.mulligan-assassination-card{padding:26px 20px}.mulligan-assassination-text{font-size:18px}}
        @media(prefers-reduced-motion:reduce){.mulligan-assassination.open .mulligan-assassination-card{animation:none}}
      `;document.head.appendChild(style);
    }
    let el=document.querySelector('#mulliganAssassination');
    if(!el){
      el=document.createElement('div');el.id='mulliganAssassination';el.className='mulligan-assassination';el.setAttribute('role','alertdialog');el.setAttribute('aria-modal','true');el.innerHTML=`<div class="mulligan-assassination-card"><div class="council-lens incident-orb" data-mood="unstable" role="img" aria-label="Council unstable"></div><div class="mulligan-assassination-code">COUNCIL ERROR // CM-02</div><div class="mulligan-assassination-title">Second Mulligan Detected</div><div class="mulligan-assassination-text" id="mulliganAssassinationText"></div><div class="mulligan-assassination-kill" id="mulliganAssassinationKill"></div><button type="button">Continue as Next of Kin →</button></div>`;document.body.appendChild(el);
      el.querySelector('button').onclick=()=>{
        el.classList.remove('open');resumeDraft();
      };
    }
    return el;
  }
  function assassinateSecondMulligan(target,a){
    const p=a.tribunal??={rejected:[],details:[]};
    const rejected=[...new Set([...p.rejected,...a.options.map(f=>f.name)])];
    Object.assign(p,{second:true,forced:true,size:1,rejected});
    Tribunal.release(a,p,'second');
    Tribunal.deal(a);
    Tribunal.record();
    window.CouncilGalaxy?.tribunal(true);
    const el=ensureAssassinationUi();
    const body=target.player+'. You were warned. Your appeal has been denied. Your next of kin has inherited a fleet of our choosing.';
    el.querySelector('#mulliganAssassinationText').textContent=body;
    el.querySelector('#mulliganAssassinationKill').textContent='Achievement unlocked · Died on This Hill';
    el.classList.add('open');el.querySelector('button').focus({preventScroll:true});
    window.PlayerTerminals?.rule(target.playerIdx,el,el.querySelector('button'),body);
    if(councilVoiceEnabled)voiceTimer=setTimeout(()=>councilSpeak('Second Mulligan detected. Assassin dispatched. '+body+' Achievement unlocked. Died on This Hill.','pick',null,null,null,null,'','unstable'),150);
  }
  // The button belongs to one specific turn. A stale click can never reach
  // through the handoff and revoke a different player's choice.
  function bind(button,a,locked=null,leave=null){
    if(!button||!a)return;
    const position=state.current,owner=playerName(a.playerIdx),key=String(a.playerIdx);
    const second=mulliganUsedByPlayer.has(key);
    if(a.tribunal?.forced){button.hidden=true;button.disabled=true;return}
    if(second){
      button.textContent='Appeal the Council’s decision';
      button.classList.add('tr-danger');
    }
    if(!locked&&mulliganRules.mode!=='classic'){
      button.hidden=false;button.disabled=false;
    }
    button.title=owner+' · '+mulliganRules.mode;
    button.setAttribute('aria-label',(second?'Second appeal for ':'Collins Mulligan for ')+owner);
    button.onclick=()=>request(false);
    button.fromTerminal=()=>request(true);
    function request(confirmed){
      const whole=mulliganRules.mode!=='classic'&&!locked&&!state.selected;
      const f=locked?.faction||a.options.find(f=>f.name===state.selected)||(whole?a.options[0]:null);
      const valid=()=>second===mulliganUsedByPlayer.has(key)&&!a.tribunal?.forced&&state.phase==='pick'&&state.current===position&&state.assignments[position]===a&&
        !window.__councilMulliganPauseImpatience&&f&&
        (locked?state.picks.at(-1)===locked&&locked.playerIdx===a.playerIdx&&a.chosen===f:
          !a.chosen&&(whole?!state.selected:state.selected===f.name)&&a.options.includes(f)&&state.picks.length===position);
      if(!valid()||button.disabled)return;
      const target={playerIdx:a.playerIdx,player:owner,faction:f.name};
      const perform=()=>{
        if(!valid())return;
        pauseImpatienceForMulligan();
        leave?.();councilStopVoice();
        if(locked){
          state.picks.pop();
          // Keep any deferred player's hand reserved when order penalties stack.
          state.factionDeck=[...locked.deckBeforeConfirm];
          if(!state.rehearsing)councilForgetPick(locked.memoryId);
          a.chosen=null;
        }
        if(!whole&&!state.rehearsing)councilObserverUndo({playerIdx:a.playerIdx,faction:f},'collins-mulligan');
        if(second){
          state.selected=null;$('#stageScreen').inert=true;
          assassinateSecondMulligan(target,a);return;
        }
        mulliganUsedByPlayer.add(key);
        applyMulliganPenalties(target);
        window.AllianceSetup?.checkpoint();
        state.selected=null;
        $('#stageScreen').inert=true;
        showMulliganRuling(target,mulliganPenaltyByPlayer.get(key));
      };
      if(confirmed||locked&&!second&&mulliganRules.mode==='classic'){perform();return}
      // Changing the highlighted card is free. Confirm before spending a
      // house-rule appeal on a provisional selection.
      const box=document.createElement('dialog');
      box.className='gx-confirm';
      box.innerHTML='<small>Collins Mulligan</small><h2></h2><p></p><button>Keep choosing</button> <button>Call Mulligan</button>';
      const wheel=mulliganRules.mode!=='classic';
      box.querySelector('h2').textContent=second?'You are about to make a historically significant mistake.':owner+' · '+(wheel?'Surrender the entire hand?':f.name);
      box.querySelector('p').textContent=second
        ?owner+', the assassination protocol will assign you a random faction. No further appeals.'
        :wheel?'All '+a.options.length+' current options go back into the pool. The '+mulliganRules.mode+' wheel may move you back, change your hand size or assign your faction.':
        'You can switch cards for free. Calling a Mulligan spends your one appeal.'+
          (mulliganRules.dropFaction&&a.options.length>1?' You lose this faction.':'')+
          (mulliganRules.dropOrder&&position<state.players-1?' You move back one place.':'');
      const go=box.querySelector('button:last-child');
      if(second)box.classList.add('tr-danger');
      go.textContent=second?'Proceed anyway':wheel?'Spin the wheel':'Call Mulligan';
      box.querySelector('button').textContent=locked?'Keep my faction':'Keep choosing';
      box.querySelector('button').onclick=()=>box.close();
      go.onclick=()=>{box.close();perform()};
      box.onclose=()=>box.remove();
      document.body.append(box);box.showModal();
    };
  }
  function clear(){
    clearTimeout(rulingTimer);clearTimeout(voiceTimer);
    mulliganUsedByPlayer.clear();mulliganPenaltyByPlayer.clear();PICK_TRACES.clear();
    latestVerdictTrace=null;pending.clear();window.__councilMulliganPauseImpatience=false;
  }
  window.CouncilMulligan={bind,clear,
    snapshot:()=>({rules:{...mulliganRules},used:[...mulliganUsedByPlayer],penalties:[...mulliganPenaltyByPlayer]}),
    restore(x){clear();if(x?.rules)Object.assign(mulliganRules,x.rules);x?.used.forEach(k=>mulliganUsedByPlayer.add(k));x?.penalties.forEach(([k,v])=>mulliganPenaltyByPlayer.set(k,v))}
  };

  const baseCouncilContextForMulligan=councilContext;
  councilContext=function(a,f){
    const ctx=baseCouncilContextForMulligan(a,f),penalty=mulliganPenaltyByPlayer.get(String(a?.playerIdx));
    if(penalty)ctx.collinsMulligan={...penalty};
    ctx.tribunalStory=Tribunal.story(a,f);
    if(ctx.tribunalStory)ctx.councilMood=penalty?.forced?'unstable':'intrigued';
    return ctx;
  };

  const baseRemote=councilRemoteReaction;
  councilRemoteReaction=async function(ctx){
    if(ctx?.tribunalStory)return {...ctx.tribunalStory,source:'local'};
    const verdict=ctx?.mode==='verdict';
    if(!verdict&&ctx?.mode&&ctx.mode!=='pick')return baseRemote(ctx);
    const id=verdict?'verdict':councilEventId(ctx),ticket={};
    pending.set(id,ticket);
    try{
      const result=await baseRemote(ctx);
      if(pending.get(id)!==ticket)forgetReactionTrace(result);
      else if(verdict)latestVerdictTrace=result;
      else PICK_TRACES.set(id,result);
      return result;
    }finally{if(pending.get(id)===ticket)pending.delete(id)}
  };
  const baseForgetPick=councilForgetPick;
  councilForgetPick=function(id){
    pending.delete(id);pending.delete('verdict');
    baseForgetPick(id);
    forgetReactionTrace(PICK_TRACES.get(id));PICK_TRACES.delete(id);
    forgetReactionTrace(latestVerdictTrace);latestVerdictTrace=null;
  };

  const baseResetSetup=resetSetup;
  resetSetup=function(){clear();ensureAssassinationUi().classList.remove('open');ensureMulliganRulingUi().classList.remove('open');const out=baseResetSetup();renderMulliganRules();return out};

  window.__councilMulliganDebug={
    pickTraceCount:()=>PICK_TRACES.size,
    hasVerdictTrace:()=>Boolean(latestVerdictTrace),
    uses:()=>[...mulliganUsedByPlayer].map(Number),
    usedByPlayer:()=>[...mulliganUsedByPlayer].map(key=>({playerIdx:Number(key),player:playerName(Number(key))})),
    rules:()=>({...mulliganRules}),
    penalties:()=>[...mulliganPenaltyByPlayer.entries()].map(([playerIdx,penalty])=>({playerIdx:Number(playerIdx),player:playerName(Number(playerIdx)),...penalty})),
    recent:()=>({headlines:[...councilRecentHeadlines],achievements:[...councilRecentAchievements],shapes:[...councilRecentPerformanceShapes],bodyPatterns:[...councilRecentBodyPatterns],motifs:[...councilRecentComedyMotifs]})
  };

  const rehearse=$('#gx-appeal');
  if(rehearse)rehearse.onclick=()=>{
    if(state.phase!=='setup')return;
    const n=state.perPlayer,old=expFactions().slice(0,n).map(f=>f.name);
    const p=mulliganRules.mode==='classic'
      ?{dropFaction:mulliganRules.dropFaction&&n>1,burnedFaction:old[0],dropOrder:mulliganRules.dropOrder}
      :{...Tribunal.sentence(Tribunal.roll(mulliganRules),n,0,state.players),rejected:old};
    showMulliganRuling({player:document.querySelector('#names input')?.value.trim()||'Chris',faction:old[0]},p,true);
  };
  loadMulliganRules();renderMulliganRules();syncDraftUrlRules();
})();
