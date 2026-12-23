function councilHistoryPayload(history){return{totalDraftPicks:history.total,factions:history.factions,speakerCount:history.speakerCount,achievements:history.achievements,games:history.games,wins:history.wins,winRate:history.winRate,winStreak:history.winStreak,holdsBanana:Boolean(history.holdsBanana),bananaDefenses:Number(history.bananaDefenses||0),bananaTakes:Number(history.bananaTakes||0),legacyRecord:history.legacyRecord,lastGame:history.lastGame}}
function councilOpeningContext(){
  const players=state.assignments.map((a,i)=>{
    const name=playerName(a.playerIdx),history=councilHistoryFor(name);
    return {name:history.profile?.displayName||name,playerId:history.profile?.id||null,order:i+1,speaker:Boolean(a.speaker??i===0),history:councilHistoryPayload(history)};
  });
  const store=councilLoadStore(),banana=councilBananaHolder(store),session=councilCurrentSession(store),bananaPreview=session?councilBananaPreviewForSession(session,store):{holder:banana,seated:Boolean(banana&&players.some(p=>p.playerId===banana.id)),atStake:Boolean(banana&&players.some(p=>p.playerId===banana.id))};
  return {mode:'opening',seed:state.seed,totalPlayers:state.players,speaker:players.find(p=>p.speaker)?.name||players[0]?.name||'',expansions:[...state.exp].map(id=>E[id]?.name||id),bananaHolder:banana?{playerId:banana.id,name:banana.displayName}:null,bananaAtStake:Boolean(bananaPreview.atStake),players};
}
function councilLocalOpening(ctx){
  const returning=ctx.players.filter(p=>p.history.totalDraftPicks>0||p.history.games>0).sort((a,b)=>(b.history.games||0)-(a.history.games||0)||b.history.totalDraftPicks-a.history.totalDraftPicks);
  const veterans=returning.length?`Prior violations are on file for ${returning.slice(0,3).map(p=>p.name).join(', ')}.`:'No prior violations are on file. The Council finds this suspicious rather than reassuring.';
  const achievements=ctx.players.flatMap(p=>(p.history.achievements||[]).map(a=>`${p.name}: ${a.title}`));
  const record=achievements.length?` Recorded honors include ${achievements.slice(0,2).join(' and ')}.`:'';
  const champion=ctx.players.find(p=>p.history.winStreak>0),wins=champion?` ${champion.name} enters with a personal recorded win streak of ${champion.history.winStreak}; confidence containment protocols have failed.`:'';
  const banana=state.alliance?' The Golden Banana is under diplomatic protection during alliance play.':ctx.bananaHolder?(ctx.bananaAtStake?` The Golden Banana is physically present via ${ctx.bananaHolder.name}. It is therefore legally vulnerable tonight.`:` The Golden Banana remains with ${ctx.bananaHolder.name}, who is not seated; tonight's winner may take a win, but not the fruit.`):' No Golden Banana holder is currently registered.';
  return `${ctx.totalPlayers} delegations detected. ${ctx.speaker} has acquired the Speaker token and therefore a medically inadvisable amount of confidence.\n\n${veterans}${record}${wins}${banana} Faction selection may now begin; future regret has been pre-authorized.`;
}
function prepareCouncilOpening(){
  const ctx=councilOpeningContext();window.CouncilPersonality.live?.direct(ctx);const local=councilLocalOpening(ctx);
  const promise=councilRemoteReaction(ctx).catch(error=>({text:local,source:'local',reason:error?.name==='AbortError'?'timeout':String(error?.code||error?.message||'uplink_failed')}));
  const incident=window.ChamberForecasts?.callback(ctx.players.map(p=>({id:p.playerId})),
    councilLoadStore().sessions.filter(s=>s.status==='complete').sort((a,b)=>b.startedAt-a.startedAt));
  return {ctx,promise:incident?promise.then(r=>({...r,text:incident.line+' '+r.text})):promise};
}
function councilVerdictContext(){
  const players=state.assignments.map((a,i)=>{
    const raw=playerName(a.playerIdx),history=councilHistoryFor(raw),chosen=a.chosen;
    return {name:history.profile?.displayName||raw,playerId:history.profile?.id||null,order:i+1,speaker:Boolean(a.speaker??i===0),faction:chosen?.name||null,tag:chosen?.tag||null,expansion:chosen?E[chosen.exp]?.name||chosen.exp:null,rejected:a.options.filter(f=>!chosen||f.name!==chosen.name).map(f=>f.name),history:councilHistoryPayload(history)};
  });
  const store=councilLoadStore(),banana=councilBananaHolder(store),session=councilCurrentSession(store),bananaPreview=session?councilBananaPreviewForSession(session,store):{holder:banana,seated:Boolean(banana&&players.some(p=>p.playerId===banana.id)),atStake:Boolean(banana&&players.some(p=>p.playerId===banana.id))};
  return {mode:'verdict',seed:state.seed,totalPlayers:state.players,speaker:players.find(p=>p.speaker)?.name||players[0]?.name||'',expansions:[...state.exp].map(id=>E[id]?.name||id),bananaHolder:banana?{playerId:banana.id,name:banana.displayName}:null,bananaAtStake:Boolean(bananaPreview.atStake),players};
}
function councilLocalVerdict(ctx){
  const speaker=ctx.players.find(p=>p.speaker)||ctx.players[0],chaos=ctx.players.find(p=>/chaos|aggressive|military/i.test(String(p.tag||'')))||ctx.players[ctx.players.length-1],repeat=ctx.players.find(p=>(p.history?.factions?.[p.faction]||0)>1);
  const repeatLine=repeat?` ${repeat.name} has returned to ${repeat.faction}; the pattern-recognition subsystem has stopped pretending this is coincidence.`:'';
  return `All ${ctx.totalPlayers} delegations are locked. ${speaker.name} used first priority on ${speaker.faction}, which the Council will classify as either leadership or an early confession.${repeatLine} ${chaos.name} currently carries the highest provisional entertainment risk. Final ruling: grudges are authorized, excuses are not.`;
}
function prepareCouncilVerdict(chamber){
  const ctx=councilVerdictContext();window.CouncilPersonality.live?.direct(ctx);
  if(chamber?.teams){
    ctx.tableLore.unshift('Announce these opposing alliances and one short, profane prediction for their matchup. No individual winner, no invented actions. '+chamber.summary);
  }else if(chamber){
    ctx.tableLore.unshift('The Council has just filed these predictions. '+chamber.summary+' Give one short, profane justification tied to their locked factions. Respect these exact calls. All three are speculation. Do not read out a list or invent actual results. Keep it under 45 words.');
  }else if(window.CouncilGalaxy&&$('#gx-enabled').checked){
    ctx.tableLore=[...(ctx.tableLore||[]),'Close with a short, specific prediction about a clash, bargain or betrayal between two named delegates based on their locked factions. Mark this clearly as speculation. No invented map positions, past incidents, scores or outcomes.'];
  }
  const local=chamber?.summary||councilLocalVerdict(ctx);
  const promise=councilRemoteReaction(ctx).catch(error=>({text:local,source:'local',reason:error?.name==='AbortError'?'timeout':String(error?.code||error?.message||'uplink_failed')}));
  return {ctx,promise};
}
function councilTransmissionBeats(raw,mode='pick'){
  const clean=String(raw||'').trim().replace(/\r/g,'');if(!clean)return[];
  const authored=clean.split(/\n{2,}/).map(x=>x.replace(/\s*\n\s*/g,' ').trim()).filter(Boolean);
  if(authored.length>1)return authored;
  const sentences=clean.replace(/\s*\n\s*/g,' ').split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map(x=>x.trim()).filter(Boolean);
  if(sentences.length<=2)return[clean.replace(/\s*\n\s*/g,' ')];
  const size=mode==='pick'&&sentences.length<=3?1:2,beats=[];
  for(let i=0;i<sentences.length;i+=size)beats.push(sentences.slice(i,i+size).join(' '));
  return beats;
}
function councilRenderTransmission(raw,mode='pick'){
  const el=$('#intelText');if(!el)return;el.innerHTML='';const beats=councilTransmissionBeats(raw,mode);
  (beats.length?beats:[String(raw||'')]).forEach((beat,i)=>{const p=document.createElement('p');p.className='intel-beat';if(i===beats.length-1)p.classList.add('intel-beat-final');p.textContent=beat;el.appendChild(p)});
}
function councilVerdictRoster(ctx){
  const text=$('#intelText');if(!text)return;
  let roster=$('#intelVerdictRoster');
  if(!roster){roster=document.createElement('div');roster.id='intelVerdictRoster';roster.className='verdict-roster';text.parentNode.insertBefore(roster,text)}
  roster.hidden=false;roster.innerHTML='';
  (ctx.players||[]).forEach((p,i)=>{
    const faction=factions.find(f=>f.name===p.faction),card=document.createElement('div');card.className='verdict-pick'+(p.speaker?' speaker':'');
    const art=document.createElement('div');art.className='verdict-faction-art';
    if(faction?.portrait){art.style.backgroundImage=`url(${faction.portrait.url})`;art.style.backgroundSize=faction.portrait.size||'cover';art.style.backgroundPosition=faction.portrait.position||'center top';art.style.backgroundRepeat='no-repeat'}
    else if(faction?.art){const img=document.createElement('img');img.src=faction.art;img.alt='';img.onerror=()=>{art.textContent=initials(p.faction||'TI')};art.appendChild(img)}
    else art.textContent=initials(p.faction||'TI');
    const copy=document.createElement('div'),player=document.createElement('b'),name=document.createElement('span'),meta=document.createElement('small');
    player.className='verdict-player';player.textContent=p.name;name.className='verdict-faction';name.textContent=p.faction||'Unclassified';meta.className='verdict-pick-meta';meta.textContent=`PICK ${p.order}${p.speaker?' · SPEAKER':''}`;
    copy.append(player,name,meta);card.append(art,copy);roster.appendChild(card);
  });
}
function councilHideVerdictRoster(){const roster=$('#intelVerdictRoster');if(roster)roster.hidden=true}
function councilSetSource(result){
  const source=$('#intelSource'),reason=String(result.reason||'uplink_failed').toUpperCase().replace(/_/g,' ');
  source.textContent=result.source==='llm'?'LIVE COGNITIVE LINK':`LOCAL CHAOS ENGINE // ${reason}`;
  source.dataset.state=result.source==='llm'?'live':'local';
}
const councilPickScreen=showCouncilIntelligence;
showCouncilIntelligence=function(result,ctx,achievement,done){
  const el=$('#councilIntel');
  councilHideVerdictRoster();el.classList.remove('opening','verdict');
  $('.intel-status b').textContent='COUNCIL INTELLIGENCE // UNSOLICITED ANALYSIS';
  const mood=councilTemper();
  $('.intel-kicker').textContent=({ceremonial:'Ceremonial',unrestricted:'Unrestricted',instability:'System instability'})[mood]+'  •  Assessment';
  $('.intel-title').textContent='The Council Has Opinions';
  councilPickScreen(result,ctx,achievement,done);
  councilRenderTransmission(result.text,'pick');
  if(ctx.pickNumber>=ctx.totalPlayers)$('#intelContinue').textContent='Summon Final Verdict →';
  councilSetSource(result);
};
function showCouncilOpening(result,ctx,done){
  const el=$('#councilIntel'),ach=$('#intelAchievement'),btn=$('#intelContinue');
  councilHideVerdictRoster();el.classList.add('opening');el.classList.remove('verdict');
  $('.intel-status b').textContent='COUNCIL INTELLIGENCE // SESSION AUTHORIZATION';
  $('.intel-kicker').textContent='Initial Delegation Assessment';
  $('.intel-title').textContent='Council Intelligence Online';
  $('#intelSubject').textContent=`${ctx.totalPlayers} DELEGATIONS // SPEAKER: ${ctx.speaker}`;
  councilRenderTransmission(result.text,'opening');
  councilSetSource(result);
  ach.hidden=true;ach.innerHTML='';
  btn.textContent='Begin Deliberations →';
  btn.disabled=true;
  el.classList.remove('ready','leaving');
  el.classList.add('open');
  councilIntelSound();
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('ready')));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const unlock=setTimeout(()=>{btn.disabled=false;btn.focus({preventScroll:true})},reduced?100:1100);
  btn.onclick=()=>{
    if(btn.disabled)return;
    clearTimeout(unlock);btn.disabled=true;el.classList.add('leaving');
    setTimeout(()=>{el.classList.remove('open','ready','leaving','opening');done()},reduced?20:720);
  };
}
function showCouncilVerdict(result,ctx,done){
  const el=$('#councilIntel'),ach=$('#intelAchievement'),btn=$('#intelContinue');
  el.classList.remove('opening');el.classList.add('verdict');
  $('.intel-status b').textContent='COUNCIL INTELLIGENCE // PROVISIONAL TABLE RULING';
  $('.intel-kicker').textContent='Draft Classification Complete';
  $('.intel-title').textContent='Final Preliminary Verdict';
  $('#intelSubject').textContent=`${ctx.totalPlayers} FACTIONS LOCKED // APPEALS: DENIED`;
  councilVerdictRoster(ctx);councilRenderTransmission(result.text,'verdict');councilSetSource(result);ach.hidden=true;ach.innerHTML='';
  btn.textContent=window.CouncilGalaxy&&$('#gx-enabled').checked?'Open galaxy briefing →':'Reveal the Council Chamber →';btn.disabled=true;
  el.classList.remove('ready','leaving');el.classList.add('open');
  playCouncilStinger();requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('ready')));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const unlock=setTimeout(()=>{btn.disabled=false;btn.focus({preventScroll:true})},reduced?100:1200);
  btn.onclick=()=>{if(btn.disabled)return;clearTimeout(unlock);btn.disabled=true;el.classList.add('leaving');setTimeout(()=>{el.classList.remove('open','ready','leaving','verdict');done()},reduced?20:760)};
}
