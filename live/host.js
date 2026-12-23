window.LiveCouncil=(()=>{
  const I=CouncilIncidents,esc=councilEscape,endpoint='https://dwngxrdmpbknjzzphkjd.supabase.co/functions/v1/council-live-v3';
  const key='ti4-live-preview-v1';
  const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
  let live=null;
  function cache(g){try{sessionStorage.setItem(key,JSON.stringify(g))}catch{}}
  function archive(g){
    if(g.practice)return;
    const store=councilLoadStore(),s=store.sessions.find(s=>s.id===g.session);
    if(!s)return;
    if(s.status==='alliance-complete'&&(!g.finish?.saved||s.winningTeam!==g.finish.winner||s.live.vp.some((v,i)=>v!==g.vp[i])))return;
    const {roster,vp,round,started,log}=g;
    if(g.teams)s.teams=Protocol.strip(g.teams);
    s.live={roster:g.teams?roster.map(({photo,...r})=>r):roster,vp,round,started,ticks:g.ticks,ended:g.finish?.time,ai:g.ai,honours:g.honours,turnout:g.finish?.turnout,log:log.filter(e=>e.status!=='dismissed')};
    councilSaveStore(store);
  }
  async function post(url,body){
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(14000)});
    const data=await r.json();
    if(!r.ok||data.error)throw new Error(data.error||'offline');
    return data;
  }
  function start(data){
    if(live)return;
    CouncilChamber.stop();
    const roster=data.rows.map(r=>({...data.teams&&{photo:r.photo,profileId:r.id},name:r.name,faction:r.f.name,speaker:!!r.speaker}));
    const past=data.trial?null:councilCurrentSession()?.live;
    if(!data.teams&&!data.trial&&window.PlayerTerminals?.enabled())AllianceSetup.clear();
    if(data.teams&&!data.trial){
      data.teams.forEach((t,i)=>{const current=councilCurrentSession()?.teams?.[i];if(current)Object.assign(t,current)});
      AllianceSetup.clear();
    }
    open({...(data.teams?{teams:data.teams}:{}),room:hex(16),host:hex(32),practice:data.trial,session:data.session.id,roster,holder:data.holder,
      calls:ChamberForecasts.judge(data.session).calls.map(c=>[c.label,c.name]),
      round:past?.round||1,vp:past?.vp||roster.map(()=>0),started:past?.started||Date.now(),log:past?.log||[],after:0,
      ticks:past?.ticks||[],review:false,pace:30,quiet:false,ai:past?.ai!==false,asides:0});
  }
  function open(g,resume=false){
    g.review=!!g.review;
    g.fullChaos=!g.review&&g.fullChaos===true;
    g.adaptive??=true;g.bulletins??=true;g.fxVolume??=55;
    const director=window.CouncilDirector?.open(g);
    const signal=window.CouncilSignal?.open(g,director);
    let fxReady=0,nuclearReady=0;
    const dialog=document.createElement('dialog');dialog.id='liveCouncil';dialog.setAttribute('aria-label','Live Council');
    live=dialog;document.body.append(dialog);
    const get=s=>dialog.querySelector(s);
    let finale=false,timer,pollTimer,airTimer,waiting=false,air=null,closing=false,closed=false,online=false,nextAir=0,nextAside=0;
    const pad=n=>String(n).padStart(2,'0');
    const persist=()=>{window.ChronicleRecord?.capture(g);cache(g);archive(g)};
    const who=g.room.slice(-5).toUpperCase();
    const request=op=>post(op==='create'?'/api/council-live':endpoint,{op,room:g.room,host:g.host,after:g.after,
      ...(op==='create'?{practice:g.practice,roster:g.roster.map(({name,faction})=>({name,faction}))}:{})});
    dialog.innerHTML=`<div class="lc-shell">
      <header><div><small><i class="lc-dot"></i>${g.practice?'Rehearsal':'Live Council'} · Table ${who}</small>
      <h1>The Council is watching</h1></div>
      <div class="lc-clock"><small>Elapsed</small><strong></strong></div>
      <div class="lc-round"><small>Round</small><div><button data-step-round="-1" aria-label="Previous round">−</button><strong></strong><button data-step-round="1" aria-label="Next round">+</button></div></div></header>
      <div class="lc-main">
        <section class="lc-scores" aria-label="Victory points">
          ${g.roster.map((p,i)=>{
            const f=factions.find(f=>f.name===p.faction),tint=f?GalaxyProfiles.of(f).tint:'#ffd897';
            return `<div class="lc-seat" style="--tint:${tint}">
              <div class="lc-face" style="background-image:url('${f?.portrait?.url||'galaxy-sky.webp'}');background-position:${f?.portrait?.position||'center'}"></div>
              <div><b>${esc(p.name)}</b> <em>${g.teams?'<span class="ap-tag"></span>':''}${[p.speaker?'Speaker':'',p.name===g.holder?'Golden Banana':''].filter(Boolean).join(' · ')}</em><span>${esc(p.faction)}</span></div>
              <div class="lc-points"><button data-idx="${i}" data-delta-vp="-1" aria-label="Remove point from ${esc(p.name)}">−</button><strong id="lc-p${i}"></strong><small>VP</small><button data-idx="${i}" data-delta-vp="1" aria-label="Add point for ${esc(p.name)}">+</button></div>
              </div>`;
          }).join('')}
        </section>
        <aside class="lc-panel">
          <small id="lc-status" role="status">Opening channel…</small>
          <button id="lc-qr" aria-label="Enlarge incident QR code" disabled></button>
          <h2>Report an incident</h2><p>Scan with your phone · No account</p>
          <div class="lc-links"><a id="lc-phone" target="_blank" rel="noreferrer" hidden>Open reporter ↗</a><button id="lc-copy" disabled>Copy link</button></div>
          <p id="lc-expiry"></p>
          ${g.teams?'<details class="ap-codes"><summary>Team grievance codes</summary>Report one teammate. Start the note with a code.<br>'+Alliance.categories.map(([k],j)=>'#'+(j+1)+' · '+esc(k)).join('<br>')+'</details>':''}
          <button id="lc-retry" hidden>Reconnect</button>
        </aside>
      </div>
      ${g.teams?'<div id="ap-points"></div>':`<div class="lc-predictions">${g.calls.map(([label,name])=>`<div><small>${esc(label)}</small><b>${esc(name)}</b></div>`).join('')}</div>`}
      <div class="lc-feed"><div class="council-lens incident-orb" data-mood="composed"></div><div aria-live="polite"><small></small><p></p></div><button class="lc-hot" id="lc-review-now" hidden>Review report ›</button></div>
      <footer><div>${g.teams?'<button id="ap-manager">Alliances</button>':''}<button id="lc-log">Incident log</button><button id="lc-quiet"></button><button id="lc-settings">Settings</button></div>
      <div><button id="lc-pair">Pair phone</button><button id="lc-tv">TV mode</button><button id="lc-end">Exit table</button><button class="lc-hot" id="lc-finish">Conclude game ›</button></div></footer>
    </div>
    <section class="lc-override" hidden aria-live="assertive">
      <small></small><div class="council-lens incident-orb"></div><h2></h2><p></p><b></b><button>Dismiss ›</button>
    </section>
    <dialog class="lc-popup"><button id="lc-x" aria-label="Close panel">×</button><section></section></dialog>`;
    const popup=get('.lc-popup'),panel=get('.lc-popup section'),overlay=get('.lc-override');
    const isOpen=()=>dialog===live;
    const ops=g.teams&&Protocol.operations(g,()=>{scores();controls()},persist,()=>!!air||closing||finale);
    if(ops)get('#ap-manager').onclick=()=>{if(!air)ops.menu()};
    function scores(){
      if(g.teams){
        get('#ap-points').innerHTML=Alliance.tracker(g.teams,g.vp,g.roster);
        dialog.querySelectorAll('.ap-tag').forEach((el,i)=>{
          const t=Alliance.teamAt(g.teams,i);el.textContent=t.name+' · ';el.style.color=Alliance.colour(t.color);
        });
      }
      get('.lc-round strong').textContent=pad(g.round);
      g.vp.forEach((v,i)=>get('#lc-p'+i).textContent=v);
      const lead=Math.max(...g.vp);
      dialog.querySelectorAll('.lc-seat').forEach((el,i)=>el.classList.toggle('leading',lead>0&&g.vp[i]===lead));
    }
    function panelFor(name,body){
      popup.dataset.name=name;panel.innerHTML=body;
      if(!popup.open)popup.showModal();popup.scrollTop=0;
    }
    function feed(){
      const item=I.feed(g,air?.writing,nextAir-Date.now());
      const label=get('.lc-feed small'),claim=get('.lc-feed p'),review=get('#lc-review-now');
      if(label.textContent!==item.label)label.textContent=item.label;
      const privateCase=item.entry?.status==='pending'&&(g.review||get('#lc-pair').classList.contains?.('paired'));
      const text=privateCase?'Awaiting a private ruling from the host.':item.claim;
      if(claim.textContent!==text)claim.textContent=text;
      review.hidden=!item.review;
      review.onclick=item.review?()=>log(item.entry):null;
    }
    function controls(){
      const count=g.log.filter(e=>e.status==='pending'||e.status==='queued').length;
      get('#lc-log').textContent='Incident log · '+g.log.length+(count?' ('+count+' waiting)':'');
      get('#lc-log').disabled=!!air?.writing;
      get('#lc-quiet').textContent=g.quiet?'Resume Council':'Pause interruptions';
      get('#lc-quiet').setAttribute('aria-pressed',String(g.quiet));
      feed();
    }
    function stopAir(){
      signal?.release();
      if(!air)return;
      clearTimeout(airTimer);air.audio?.abort();air=null;councilStopVoice();overlay.hidden=true;
      get('.lc-shell').inert=false;controls();
    }
    function updateHolds(){
      if(air?.writing?.status==='queued'&&I.holds(g,air.writing))stopAir();
      for(const e of g.log)if(e.status==='queued'&&I.holds(g,e))e.status='pending';
      persist();controls();
    }
    function reviewAll(enabled){
      g.review=enabled;
      if(enabled)g.fullChaos=false;
      updateHolds();
    }
    function chaos(enabled){
      if(g.review)return false;
      g.fullChaos=enabled;
      updateHolds();return true;
    }
    // Older statements were filed under private review. Include them only on
    // a separate host action, and only if the set shown is still current.
    const waitingKey=()=>I.waitingNotes(g).map(e=>e.number).join(',');
    function queueNotes(key){
      if(!g.fullChaos||g.review||!key||key!==waitingKey()||air?.writing)return false;
      for(const e of I.waitingNotes(g))e.status='queued';
      persist();controls();return true;
    }
    function settings(){
      panelFor('settings',`<small>Host controls</small><h2>Council behaviour</h2>
        <label><input type="checkbox" id="lc-review" ${g.review?'checked':''}> Review all reports before airing</label>
        <label><input type="checkbox" id="lc-chaos"> <b>Full Chaos Mode</b></label>
        <p id="lc-chaos-help"></p>
        <button id="lc-queue-notes" class="lc-hot" hidden></button>
        <label><input type="checkbox" id="lc-ai" ${g.ai?'checked':''}> AI commentary</label>
        <p>With AI on, airing sends names and statements to the Council service for a roast. With AI off, scripted lines ignore the text.</p>
        <label><input type="checkbox" id="lc-speech" ${councilVoiceEnabled?'checked':''}> AI voice</label>
        <label>Minimum time between interruptions<select id="lc-pace">${[15,30,60,120].map(n=>`<option value="${n}" ${g.pace===n?'selected':''}>${n} seconds</option>`).join('')}</select></label>
        <label>Unsolicited commentary<select id="lc-asides">${[0,15,30,60].map(n=>`<option value="${n}" ${g.asides===n?'selected':''}>${n?'Every '+n+' minutes':'Off'}</option>`).join('')}</select></label>
        <button id="lc-sample">Hear a table update</button>`);
      const mode=get('#lc-chaos'),batch=get('#lc-queue-notes');
      function syncMode(){
        mode.disabled=g.review;mode.checked=g.fullChaos;
        get('#lc-chaos-help').textContent=g.review?'Turn off Review all reports to allow automatic airing.':
          'Full Chaos automatically airs new written grievances for this table. Emergency rulings still need approval.';
        const key=waitingKey(),count=I.waitingNotes(g).length;
        batch.hidden=!g.fullChaos||!count;
        batch.textContent='Queue '+count+' waiting comment'+(count===1?'':'s');
        batch.onclick=()=>{queueNotes(key);syncMode()};
      }
      syncMode();
      get('#lc-review').onchange=e=>{reviewAll(e.target.checked);syncMode()};
      mode.onchange=e=>{chaos(e.target.checked);syncMode()};
      get('#lc-ai').onchange=e=>{g.ai=e.target.checked;cache(g)};
      get('#lc-speech').onchange=()=>councilToggleVoice();
      get('#lc-pace').onchange=e=>{g.pace=+e.target.value;cache(g)};
      get('#lc-asides').onchange=e=>{g.asides=+e.target.value;nextAside=Date.now()+g.asides*60000;cache(g)};
      get('#lc-sample').onclick=()=>{popup.close();announce(null)};
    }
    function log(single){
      panelFor(single?'review':'log',`<small>Case files · ${who}</small><h2>${single?'Review report':'Incident log'}</h2>
        <p>${single?I.reviewReason(single):'Reports are allegations. Air for a joke. Confirm an aired report separately to count it in the Archives. Dismissed reports stay out of the saved game.'}</p>
        ${g.log.length?(single?[single]:[...g.log].reverse()).map(e=>{
          const i=g.log.indexOf(e),c=I.classify(e,g);
          return `<article><small>Case ${pad(e.number)} · Round ${e.round} · ${e.status==='pending'?'Needs host approval':e.status}</small><h3>${esc(c.claim)}</h3>
          ${e.note&&e.status!=='dismissed'?'<p>“'+esc(e.note)+'”</p>':''}
          ${e.line?'<p>'+esc(e.line)+'</p>':''}${e.award?'<b>✦ '+esc(e.award)+'</b>':''}
          ${e.status==='aired'?'<button data-verify="'+i+'">'+(e.confirmed?'Confirmed · Undo':'Confirm for Archives')+'</button>':''}
          ${['pending','queued'].includes(e.status)?`<div><button data-air="${i}">Air report</button> <button data-dismiss="${i}">Dismiss</button></div>`:''}</article>`;
        }).join(''):'<p>No reports yet.</p>'}`);
      panel.querySelectorAll('[data-air]').forEach(b=>b.onclick=()=>{popup.close();announce(g.log[+b.dataset.air])});
      panel.querySelectorAll('[data-verify]').forEach(b=>b.onclick=()=>{const e=g.log[+b.dataset.verify];e.confirmed=!e.confirmed;persist();log()});
      panel.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>{const e=g.log[+b.dataset.dismiss];e.status='dismissed';e.note='';persist();controls();if(single)popup.close();else log()});
    }
    async function announce(e,cue=null){
      if(air||!isOpen())return;
      const tick=Date.now(),c=e?I.classify(e,g):null;
      const special=cue||director?.incident(e);
      const mood=special?.mood||I.mood((tick-g.started)/60000,g.log.filter(x=>x.status==='aired').length,e?.kind);
      const turn=air={id:tick,style:special?.style};nextAir=tick+g.pace*1000;nextAside=tick+g.asides*60000;
      let line=cue?.line||special?.response||(e?c.line:I.aside(g,tick));
      if(!e&&!cue)g.lastAside=line;
      if(e&&g.ai){
        turn.writing=e;controls();
        const {player,other}=c;
        try{
          const data=await post('/api/council-live',{op:'write',kind:e.kind,player:player.name,faction:player.faction,other,mood,statement:e.note||'',...(g.teams?{alliances:Protocol.context(g.teams,g.roster,g.practice?null:councilLoadStore(),g.log)}:{})});
          if(data.line)line=data.line;
        }catch{}
      }
      if(!isOpen()||turn!==air||closing)return;
      if(popup.open){
        await new Promise(resolve=>popup.addEventListener('close',resolve,{once:true}));
        if(!isOpen()||turn!==air||closing)return;
      }
      delete turn.writing;
      if(e){
        if(!['queued','pending'].includes(e.status)){air=null;controls();return}
        Object.assign(e,{line,award:c.award,status:'aired',airedAt:Date.now()});persist();controls();
      }
      // Add the callback for narration only, after storing the incident itself.
      if(special?.prefix)line=special.prefix+line;
      overlay.dataset.alert=special?.style||'';
      overlay.hidden=false;get('.lc-shell').inert=true;overlay.dataset.mood=mood;
      if(special?.sound)signal?.sound(special.sound,councilVoiceEnabled);
      CouncilLens.set(overlay.querySelector('.council-lens'),mood);
      overlay.querySelector('small').textContent=e?(special?.tag||'Reported incident')+' · Case '+pad(e.number):cue?.tag||'Unsolicited analysis';
      overlay.querySelector('h2').textContent=e?c.claim:cue?.title||'A point of order';
      overlay.querySelector('p').textContent=line;
      const badge=overlay.querySelector('b'),award=c?.award;
      badge.classList.remove('lc-awarded');
      badge.textContent=award?'✦ Achievement unlocked · '+award:'';
      overlay.querySelector('button').focus({preventScroll:true});
      const schedule=(delay,fn=stopAir)=>{
        if(air!==turn)return;
        clearTimeout(airTimer);airTimer=setTimeout(()=>{if(air===turn)fn()},delay);
      };
      const reveal=()=>{if(award&&air===turn)badge.classList.add('lc-awarded')};
      const silent=()=>{reveal();schedule(Math.max(8000,line.split(/\s+/).length*400))};
      turn.mute=silent;
      if(!councilVoiceEnabled){silent();return}
      const speech=award?'Achievement unlocked! '+award.replace(/([^.?!])$/,'$1.'):'';
      let prepared;
      const prepare=()=>{
        if(!speech||air!==turn)return;
        turn.audio=new AbortController();
        prepared=councilFetchSpeechBytes(speech,'achievement',turn.audio.signal,'achievement-hijack').catch(()=>null);
      };
      const afterRoast=()=>{
        if(!speech){schedule(1800);return}
        schedule(320,async()=>{
          const fallback=()=>{reveal();schedule(3400)};
          schedule(3500,()=>{turn.audio.abort();fallback()});
          const bytes=await prepared;
          if(air!==turn)return;
          if(!bytes||turn.audio.signal.aborted){fallback();return}
          schedule(14000);
          councilSpeak(speech,'achievement',()=>schedule(2000),reveal,fallback,Promise.resolve(bytes),'achievement-hijack');
        });
      };
      schedule(42000,()=>{turn.audio?.abort();councilStopVoice();reveal();schedule(3400)});
      const lead=special?.style==='nuclear'?1460:special?.sound?560:0;
      const start=()=>councilSpeak(line,'pick',afterRoast,prepare,silent,null,'',mood);
      if(!lead)start();
      else{
        turn.audio=new AbortController();
        const speechBytes=councilFetchSpeechBytes(line,'pick',turn.audio.signal,'',mood).catch(()=>null);
        await new Promise(resolve=>setTimeout(resolve,lead));
        const bytes=await speechBytes;
        if(air!==turn||turn.audio.signal.aborted)return;
        if(!bytes||!councilVoiceEnabled)return silent();
        councilSpeak(line,'pick',afterRoast,prepare,silent,Promise.resolve(bytes),'',mood);
      }
    }
    function clock(){
      if(window.PlayerTerminals?.managing())return;
      if(ops&&(ops.showing()||document.querySelector('dialog.ap-box[open]')))return;
      const now=Date.now();
      if(!finale&&!closing)signal?.update(!!air||popup.open);
      get('.lc-clock strong').textContent=I.elapsed(now-g.started);
      if(!air&&!popup.open&&!g.quiet&&now<=nextAir+1000)feed();
      CouncilLens.set(get('.lc-feed .council-lens'),I.mood((now-g.started)/60000,g.log.length));
      if(finale||g.quiet||air||popup.open||closing||document.hidden||now<nextAir)return;
      const queued=g.log.find(e=>e.status==='queued');
      if(queued)announce(queued);else if(g.asides&&now>=nextAside)announce(null);
    }
    function intake(data){
      const incoming=I.merge(g,data.reports||[]);
      if(!incoming.length)return;
      persist();controls();
      if(popup.open&&popup.dataset.name==='log')log();
    }
    function channel(label,ok=false){
      online=ok;get('#lc-status').textContent=label;
      get('.lc-dot').classList.toggle('connected',ok);
      get('#lc-retry').hidden=ok||closed;
    }
    function connectLink(){
      const url=g.form+'#'+g.room;
      get('#lc-phone').href=url;get('#lc-phone').hidden=false;
      const qr=get('#lc-qr');qr.innerHTML=CouncilQR(url);qr.disabled=false;
      qr.onclick=()=>panelFor('qr','<small>Table '+who+'</small><h2>Report an incident</h2>'+qr.innerHTML+'<p>Anyone with the game link can see the roster and file reports until this room closes.</p>');
      get('#lc-copy').disabled=false;get('#lc-copy').onclick=async()=>{
        try{await navigator.clipboard.writeText(url);get('#lc-copy').textContent='Copied ✓';setTimeout(()=>get('#lc-copy').textContent='Copy link',2300)}
        catch{panelFor('link','<h2>Copy phone link</h2><input readonly aria-label="Phone link">');panel.querySelector('input').value=url;panel.querySelector('input').select()}
      };
      get('#lc-expiry').textContent='Closes at '+new Date(g.expires).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
    }
    async function poll(){
      if(g.finish||(finale&&g.form)||waiting||closed||closing||!isOpen())return;
      waiting=true;clearTimeout(pollTimer);
      try{
        const data=await request(g.form?'read':'create');
        if(!isOpen()||closing||g.finish){
          if(!g.form&&data.form)request('close').catch(()=>{});
          return;
        }
        if(!g.form){g.form=data.form;g.expires=data.expires;connectLink();cache(g)}
        intake(data);channel('Phone reporting open',true);
      }catch(err){
        if(!isOpen())return;
        if(err.message==='closed'){
          closed=true;channel('Room expired');get('#lc-qr').hidden=true;get('.lc-links').hidden=true;
        }else channel('Reconnecting…');
      }finally{
        waiting=false;
        if(isOpen()&&!closed&&!closing&&!g.finish&&(!finale||!g.form))pollTimer=setTimeout(poll,online?4200:10500);
      }
    }
    function conclude(){
      if(finale)return;
      finale=true;stopAir();signal?.close();if(g.form)clearTimeout(pollTimer);
      GalacticReckoning.open(g,{request,persist,intake,back(s){
        if(!s){finale=false;controls();poll();return}
        closed=true;exit();
        if(!resume&&!s.abandoned&&CouncilChamber.active())CouncilChamber.refresh(s,true);
      }});
    }
    get('#lc-finish').onclick=conclude;
    async function finish(){
      if(closing)return;
      closing=true;stopAir();clearTimeout(pollTimer);
      get('#lc-confirm').disabled=true;
      if(!closed){
        try{intake(await request('close'))}
        catch(e){
          if(e.message!=='closed'){
            closing=false;get('#lc-confirm').disabled=false;get('#lc-warning').textContent='Could not close reporting. Reconnect and try again. The room also expires automatically.';
            get('#lc-detach').hidden=false;pollTimer=setTimeout(poll,7000);return;
          }
        }
      }
      exit();
    }
    function exit(){
      window.PlayerTerminals?.stop();
      signal?.close();
      remote?.stop();
      closing=true;clearInterval(timer);clearTimeout(pollTimer);stopAir();archive(g);
      try{sessionStorage.removeItem(key)}catch{}
      if(popup.open)popup.close();dialog.close();dialog.remove();live=null;
      if($('#lc-resume'))$('#lc-resume').hidden=true;
      if(resume&&!g.practice) switchView('history');
    }
    function confirmEnd(){
      stopAir();panelFor('end',`<small>Host controls</small><h2>End Live Council?</h2>
        <p id="lc-warning">Phone reporting will close. ${g.practice?'Rehearsal results are discarded.':'Scores and the incident log stay in Galactic Archives. Record the winner separately.'}</p>
        <button id="lc-confirm">Close reporting &amp; return</button>
        <button id="lc-detach" hidden>Exit without closing the phone link</button>`);
      get('#lc-confirm').onclick=finish;get('#lc-detach').onclick=exit;
    }
    get('#lc-x').onclick=()=>{if(!closing)popup.close()};popup.oncancel=e=>{if(closing)e.preventDefault()};
    dialog.oncancel=e=>{e.preventDefault();if(air)stopAir();else confirmEnd()};
    get('#lc-end').onclick=confirmEnd;get('#lc-settings').onclick=settings;get('#lc-log').onclick=()=>log();
    get('#lc-tv').onclick=toggleFullscreen;get('#lc-retry').onclick=poll;
    get('#lc-quiet').onclick=()=>{g.quiet=!g.quiet;if(g.quiet)stopAir();cache(g);controls()};
    overlay.querySelector('button').onclick=stopAir;
    dialog.querySelectorAll('[data-delta-vp]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.idx;g.vp[i]=Math.max(0,Math.min(30,g.vp[i]+Number(b.dataset.deltaVp)));scores();persist();
    });
    dialog.querySelectorAll('[data-step-round]').forEach(b=>b.onclick=()=>{
      g.round=Math.max(1,Math.min(99,g.round+Number(b.dataset.stepRound)));scores();persist();
    });
    const remote=window.CouncilConsole?.attach({g,button:get('#lc-pair'),popup,panel,panelFor,reviewAll,controls,
      mute:()=>{if(air?.mute){air.audio?.abort();air.mute()}},
      online:()=>online&&!closed&&!closing,
      live:()=>({...(ops?{revealing:ops.showing()}:{}),quiet:g.quiet,review:g.review,fullChaos:g.fullChaos,waitingNotes:waitingKey(),ai:g.ai,pace:g.pace,asides:g.asides,air:air?.id||null,
        adaptive:g.adaptive,bulletins:g.bulletins,fxVolume:g.fxVolume,fxStatus:signal?.status(),level:director?.level(),
        grudges:director?.grudges().map(({a,b})=>[a,b]),cooling:Date.now()<nuclearReady,
        alert:air?.style,
        broadcast:air?.writing?'Preparing commentary…':air?overlay.querySelector('h2').textContent:''}),
      run(c){
        if(!isOpen()||closing||finale||popup.open)return false;
        if(ops&&!ops.showing()&&document.querySelector('dialog.ap-box[open]'))return false;
        if(ops&&c.op==='alliance')return ops.command(c);
        if(ops?.showing())return false;
        if(c.op==='queueNotes')return queueNotes(c.key);
        if(c.op==='setting'&&c.key==='fullChaos'&&c.before===g.fullChaos)return chaos(!g.fullChaos);
        if(c.op==='stop'&&air&&air.id===c.before){stopAir();return true}
        if(c.op==='pad'&&!air&&signal?.valid(c.key)&&Date.now()>=fxReady&&g.fxVolume){
          fxReady=Date.now()+650;signal.sound(c.key);return true;
        }
        if(c.op==='cue'&&!air&&director){
          const cue=director.cue(c);
          if(!cue)return false;
          if(c.mode==='nuclear'){
            if(Date.now()<nuclearReady||c.armed!==true)return false;
            nuclearReady=Date.now()+30000;
          }
          announce(null,cue);return true;
        }
        if(c.op==='fxVolume'&&c.before===g.fxVolume&&Number.isInteger(c.value)&&c.value>=0&&c.value<=100){
          g.fxVolume=c.value;signal?.volume(c.value);cache(g);return true;
        }
        if(c.op==='aside'&&!air){announce(null);return true}
        if(c.op==='quiet'&&g.quiet===c.before){get('#lc-quiet').click();return true}
        if(c.op==='step'&&[-1,1].includes(c.delta)){
          if(c.i==='round'&&g.round===c.before)get('[data-step-round="'+c.delta+'"]').click();
          else if(Number.isInteger(c.i)&&c.i>=0&&c.i<g.vp.length&&g.vp[c.i]===c.before)
            get('[data-idx="'+c.i+'"][data-delta-vp="'+c.delta+'"]').click();
          else return false;
          return true;
        }
        if(c.op==='setting'&&['review','ai','pace','asides','adaptive','bulletins'].includes(c.key)&&g[c.key]===c.before){
          if(c.key==='pace'&&[15,30,60,120].includes(c.value))g.pace=c.value;
          else if(c.key==='asides'&&[0,15,30,60].includes(c.value)){g.asides=c.value;nextAside=Date.now()+g.asides*60000}
          else if(c.key==='ai')g.ai=!g.ai;
          else if(c.key==='adaptive'||c.key==='bulletins')g[c.key]=!g[c.key];
          else if(c.key==='review'){reviewAll(!g.review);return true}
          else return false;
          persist();controls();return true;
        }
        if(c.op==='finish'&&!air){conclude();return true}
        const e=Number.isInteger(c.i)&&g.log[c.i];
        if(!e||c.number!==e.number||e.status!==c.status)return false;
        if(c.op==='verify'&&e.status==='aired'&&!!e.confirmed===c.before)e.confirmed=!e.confirmed;
        else if(c.op==='dismiss'&&['queued','pending'].includes(e.status)){
          if(air?.writing===e)stopAir();
          e.status='dismissed';e.note='';
        }else if(c.op==='air'&&!air&&['queued','pending'].includes(e.status)){announce(e);return true}
        else return false;
        persist();controls();return true;
      }
    });
    nextAside=Date.now()+g.asides*60000;
    dialog.showModal();scores();controls();persist();window.PlayerTerminals?.follow(g);if(g.form)connectLink();
    if(g.finish)conclude();
    clock();timer=setInterval(clock,1000);poll();
  }
  const resume=$('#lc-resume');
  try{
    const g=JSON.parse(sessionStorage.getItem(key));
    if(g?.room&&(g.finish||!g.expires||Date.parse(g.expires)>Date.now())){
      resume.hidden=false;resume.onclick=()=>{
        if(live)return;
        try{ensureAudio()}catch{}
        open(g,true);
      };
    }
  }catch{}
  return {start};
})();
