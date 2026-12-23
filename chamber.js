// The live finale and both rehearsal routes share this presentation. Practice
// has a separate in-memory score sheet and never calls the result writer.
window.CouncilChamber=(()=>{
  const esc=councilEscape,F=ChamberForecasts;
  let current=null,playing=false,generation=0;
  function plan(){
    const trial=!!state.rehearsing,store=trial?null:councilLoadStore();
    const holder=trial?null:councilBananaHolder(store);
    const rows=state.picks.map((pick,i)=>{
      const raw=playerName(pick.playerIdx),profile=trial?null:councilFindProfile(store,raw);
      return {name:profile?.displayName||raw,id:profile?.id||'demo-'+i,f:pick.faction,
        speaker:pick.speaker,tribunal:state.assignments[i].tribunal,
        holder:trial?i===1:!!holder&&(holder.id?profile?.id===holder.id:councilNormalizeName(raw)===councilNormalizeName(holder.displayName)),
        history:profile?councilHistoryFor(profile.id):null};
    });
    const forecasts=F.make(rows,state.seed);
    const [w,b,d]=forecasts.map(c=>rows.find(r=>r.f.name===c.faction).name);
    const reads=[
      'I’m backing '+w+' to win. '+b+' breaks the first deal. '+d+' will be explaining what went wrong for the entire drive home.',
      'The throne goes to '+w+'. I give '+b+' one handshake before the first betrayal. '+d+', I’ve already opened an incident report.',
      w+' takes the crown. '+b+' sells out a friend. '+d+' will soon be using the phrase, technically, that was legal.',
      'My money is on '+w+'. Get any deal with '+b+' in writing. And '+d+', the disaster relief fund is not a personal account.'
    ];
    const summary=reads[hashSeed(state.seed+'|closing')%reads.length];
    const players=rows.map((r,i)=>({profileId:r.id,name:r.name,faction:r.f.name,speaker:r.speaker,order:i+1}));
    const data={rows,trial,forecasts,summary,holder:holder?.displayName||rows.find(r=>r.holder)?.name,
      session:{players,forecasts,status:'drafted'}};
    if(state.alliance)Protocol.plan(data);
    return data;
  }
  function show(data,verdict){
    stop();state.phase='final';councilObserverState().turn=null;
    if(!data.trial){
      councilUpdateSessionRoster();
      const store=councilLoadStore(),s=councilCurrentSession(store);
      if(s){
        if(data.teams){s.teams=data.session.teams;s.players=data.session.players}
        s.forecasts??=data.forecasts;
        data.session=s;councilSaveStore(store);
        data.saved=!!councilCurrentSession()?.forecasts;
      }
    }
    current=data;data.mood=verdict?.ctx?.councilMood||'suspicious';
    data.line=data.summary;
    draw();
    const ticket=generation;
    if(data.teams){
      verdict?.promise?.then(r=>{if(current===data&&generation===ticket&&r?.source==='llm'){data.line=r.text;$('#cc-line').textContent=r.text}});
      Protocol.reveal(data.teams,data.rows,{practice:data.trial});return}
    // If service latency outlasts the reveal, the signed calls speak for themselves.
    const fallback=new Promise(resolve=>setTimeout(()=>resolve(null),3200));
    Promise.race([verdict?.promise||Promise.resolve(null),fallback]).then(result=>{
      if(current!==data||ticket!==generation)return;
      if(result?.source==='llm'&&result.text&&result.text.length<520)data.line=result.text;
      $('#cc-line').textContent=data.line;
      if(councilVoiceEnabled&&!document.hidden)play();
    });
  }
  function stop(){
    generation++;
    if(playing)councilStopVoice();
    playing=false;
    const b=$('#cc-read');if(b)b.textContent='Hear Council';
  }
  function play(){
    if(!current)return;
    if(playing){stop();return}
    if(!councilVoiceEnabled){toast('Turn on AI Voice to hear the Council');return}
    const ticket=++generation;
    playing=true;$('#cc-read').textContent='Stop voice';
    const end=()=>{if(ticket===generation){playing=false;$('#cc-read').textContent='Replay Council';councilRestoreMusic()}};
    councilSpeak(current.line,'verdict',end,null,end,null,'',current.mood);
  }
  function leave(){
    const trial=current.trial;stop();current=null;
    if(trial){GalaxyTable.exit();$('#cc-demo').focus({preventScroll:true})}
    else{window.AllianceSetup?.clear();setSeed(newSeed());resetSetup()}
  }
  function refresh(s,silent=false){
    if(!current)return;
    stop();current.session=s;current.previewOpening=false;
    if(s.teams){current.line=s.teams[s.winningTeam].name+' wins. '+Alliance.score(s.teams[s.winningTeam],s.live.vp,s.players);draw();return}
    current.line=F.recap(s)||current.summary;
    const score=F.judge(s);
    current.mood=score.hits===score.graded?'intrigued':'irritated';
    if(current.trial){
      if(current.rows.some(r=>r.holder))current.holder=s.winnerName;
    }else current.holder=councilBananaHolder()?.displayName;
    draw();
    if(!silent&&councilVoiceEnabled&&$('#setupView').classList.contains('active'))play();
  }
  function portrait(r,i,s,holder){
    const f=r.f,tint=GalaxyProfiles.of(f).tint,winner=s.teams?s.teams[s.winningTeam]?.seats.includes(i):s.status==='complete'&&s.winnerId===r.id;
    const fruit=holder&&councilNormalizeName(r.name)===councilNormalizeName(holder);
    const flags=[r.speaker?'Speaker':'',fruit?'Golden Banana':'',winner?'Winner':''].filter(Boolean);
    return `<button type="button" class="cc-seat ${winner?'cc-winner':''}" style="--ink:${tint};--seat:${i}" data-cc-seat="${i}">
      <span class="cc-portrait"><span class="cc-monogram" aria-hidden="true">${esc(initials(f.name))}</span>
      ${f.portrait?.url?`<img alt="" src="${esc(f.portrait.url)}" style="object-position:${esc(f.portrait.position||'center')}">`:''}</span>
      <span class="cc-rank">${String(i+1).padStart(2,'0')}</span>
      <span class="cc-info"><small>${flags.join(' · ')}</small><strong>${esc(r.name)}</strong><span>${esc(f.name)}</span></span>
    </button>`;
  }
  function prediction(c,i,done){
    const result=c.hit===null?done?'Unscored':'':c.hit?'Correct':'Actual · '+esc(c.actual);
    const icon=['M3 6l5 5 4-8 4 8 5-5-2 12H5z M6 21h12','M4 4l16 16M4 20l6-6m4-4 6-6M3 14l7 7M14 21l7-7M4 4l1 5m-1-5 5 1m11-1-1 5m1-5-5 1','M12 2L2 20h20L12 2zM12 9v4m0 3v1'][i];
    return `<article class="cc-call" style="--accent:${['#ffdb88','#74e0f1','#ff9188'][i]}">
      <small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${c.label}</small>
      <h3>${esc(c.name)}</h3><p>${esc(c.line)}</p>
      ${result?`<b class="cc-grade ${c.hit?'hit':''}">${result}</b>`:''}</article>`;
  }
  function copy(){
    const s=current.session,{calls}=F.judge(s);
    const lines=['THE COUNCIL CHAMBER',...current.rows.map((r,i)=>
      (i+1)+'. '+r.name+' · '+r.f.name+(r.speaker?' (Speaker)':'')),
      'Golden Banana · '+(current.holder||'Vacant'),'','Council predictions',
      ...calls.map(c=>c.label+' · '+c.name+(c.actual?' (Actual · '+c.actual+')':''))];
    if(s.status==='complete')lines.push('',F.recap(s));
    copyText(lines.join('\n'),'Roster and predictions copied');
  }
  function demoForm(){
    const s=current.session;
    const dialog=document.createElement('dialog');
    dialog.className='cc-sample';dialog.setAttribute('aria-label','Rehearse game result');
    dialog.innerHTML=`<form><small>Rehearsal · No game saved</small><h2>How did it end?</h2>
      <label><span>Winner</span><select id="cc-winner" required><option value="">Choose a player</option>
      ${s.players.map(p=>`<option value="${esc(p.profileId)}" ${p.profileId===s.winnerId?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
      ${F.fields(s)}<div><button type="button">Cancel</button><button class="cc-primary">Score predictions</button></div></form>`;
    document.body.append(dialog);
    dialog.onclose=()=>dialog.remove();
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const winner=s.players.find(p=>p.profileId===$('#cc-winner').value);
      if(!winner)return;
      Object.assign(s,{winnerId:winner.profileId,winnerName:winner.name,status:'complete',chamberResults:F.readFields(s)});
      dialog.close();dialog.remove();refresh(s);
    };
    dialog.showModal();
  }
  function draw(){
    const {trial,rows,session:s,holder,line,mood}=current;
    const done=s.status==='complete'||s.status==='alliance-complete',{calls,hits,graded}=F.judge(s);
    const present=holder&&rows.some(r=>councilNormalizeName(r.name)===councilNormalizeName(holder));
    const caption=done?'Winner · '+(s.teams?.[s.winningTeam]?.name||s.winnerName)+(s.winnerVp!=null?' · '+s.winnerVp+' VP':''):rows.length+' delegations · Draft complete';
    const stage=$('#stageScreen');
    stage.inert=false;
    stage.innerHTML=`<section class="cc-room" aria-label="Council chamber">
      <header class="cc-head"><div><small>${trial?'Rehearsal · ':''}${esc(caption)}</small>
        <h1>The Council Chamber</h1></div>
        <aside><img alt="" src="golden-banana.webp"><div><small>Golden Banana</small>
          <strong>${esc(holder||'Vacant')}</strong>${holder&&!present?'<span>Absent · Title protected</span>':''}</div></aside></header>
      <section class="cc-assembly" aria-label="Galactic assembly" style="--count:${rows.length}">${rows.map((r,i)=>portrait(r,i,s,holder)).join('')}</section>
      <div class="cc-heading"><small>${done?'Council score · '+hits+' / '+graded+' correct':'Council predictions'}</small><i></i>
        <span>${trial?'Practice only':current.saved?done?'Result recorded':'Filed in Council Archives':'Storage unavailable'}</span></div>
      <section class="cc-calls" aria-label="Council predictions">${calls.map((c,i)=>prediction(c,i,done)).join('')}</section>
      <section class="cc-voice"><div class="council-lens incident-orb" data-mood="${esc(mood)}"></div>
        <p id="cc-line" aria-live="polite">${esc(line)}</p><button id="cc-read">Hear Council</button></section>
      <footer><div><button id="cc-galaxy">Galaxy briefing</button><button id="copyRoster">Copy roster</button>
        ${trial?'':'<button id="copyLinkFinal">Copy draft link</button>'}</div>
        <div>${trial&&done?'<button id="cc-next-night">Preview next opening</button>':''}<button id="newDraft">${trial?'End rehearsal':'New draft'}</button>
        ${done?'':'<button id="cc-live" class="cc-primary">Start Live Council ›</button>'}
        <button id="sessionCloseBtn" class="${done?'cc-primary':''}">${trial?done?'Change sample result':'Rehearse result':done?'Edit game result':'Record game result'} ›</button></div></footer></section>`;
    stage.querySelectorAll?.('[data-cc-seat]').forEach(b=>{
      b.onclick=()=>{stop();openFaction(rows[Number(b.dataset.ccSeat)].f.name)};
      const img=b.querySelector('img');
      if(img){img.onerror=()=>img.remove();if(img.complete&&!img.naturalWidth)img.remove()}
    });
    $('#cc-galaxy').onclick=()=>{stop();CouncilGalaxy.brief()};
    window.PlayerTerminals?.attach();
    $('#copyRoster').onclick=copy;
    if(!trial)$('#copyLinkFinal').onclick=()=>copyText(draftUrl(),'Draft link copied');
    if(trial&&done)$('#cc-next-night').onclick=()=>{
      stop();
      const opening=current.previewOpening=!current.previewOpening;
      const incident=F.callback(s.players.map(p=>({id:p.profileId})),[s]);
      current.line=opening?incident.line:F.recap(s);
      current.mood=opening?incident.mood:graded===hits?'intrigued':'irritated';
      $('#cc-line').textContent=current.line;
      $('#cc-next-night').textContent=opening?'Back to result':'Preview next opening';
      if(councilVoiceEnabled)play();
    };
    $('#newDraft').onclick=leave;
    if(!done)$('#cc-live').onclick=()=>LiveCouncil.start(current);
    $('#cc-read').onclick=play;
    $('#sessionCloseBtn').onclick=()=>{stop();if(trial)demoForm();else if(s.id)councilOpenSessionForm(s.id);else toast('Session unavailable on this device')};
    if(current.teams)Protocol.chamber(current,stop,refresh);
    window.scrollTo?.(0,0);
  }
  $('#voiceBtn')?.addEventListener('click',()=>{if(current)stop()});
  return {show,plan,active:()=>!!current,refresh,stop};
})();
