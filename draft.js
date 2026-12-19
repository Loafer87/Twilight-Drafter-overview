function syncLaunchSetup(){const shown=Number($('#playerCount')?.textContent),inputs=[...document.querySelectorAll('#names [data-name]')];if(Number.isFinite(shown))state.players=Math.max(2,Math.min(8,Math.round(shown)));state.names=Array.from({length:state.players},(_,i)=>String(inputs[i]?.value??state.names[i]??'').trim());state.names.length=state.players;saveNames();$('#playerCount').textContent=state.players;if(inputs.length!==state.players)renderNames();return state.players}
function validateStart(){const available=expFactions().length,need=state.perPlayer+state.players-1;if(need>available){toast(`Need at least ${need} factions • only ${available} enabled`);return false}return true}
function dealFactionOptions(assignment){if(!assignment)return[];if(Array.isArray(assignment.options)&&assignment.options.length)return assignment.options;if(!Array.isArray(state.factionDeck))state.factionDeck=[];const chosen=new Set(state.picks.map(p=>p.faction.name));state.factionDeck=state.factionDeck.filter(f=>!chosen.has(f.name));assignment.options=state.factionDeck.splice(0,state.perPlayer);return assignment.options}
function recycleRejectedOptions(assignment,chosenFaction,pickNumber){if(!assignment||!chosenFaction)return;const rejected=(assignment.options||[]).filter(f=>f.name!==chosenFaction.name);if(!rejected.length)return;if(!Array.isArray(state.factionDeck))state.factionDeck=[];state.factionDeck=shuffle([...state.factionDeck,...rejected],rngFrom(`${state.seed}|recycle|${pickNumber}|${chosenFaction.name}`))}
function restoreFactionPoolAfterUndo(lastPick){if(!lastPick)return;const idx=state.assignments.findIndex(a=>a.playerIdx===lastPick.playerIdx);if(Array.isArray(lastPick.deckBeforeConfirm))state.factionDeck=[...lastPick.deckBeforeConfirm];if(idx>=0){for(let i=idx+1;i<state.assignments.length;i++){if(!state.assignments[i].chosen)state.assignments[i].options=[]}}}
function begin(){const requestedPlayers=syncLaunchSetup();if(!validateStart())return;clearTimeout(renderSpeakerReveal.t);saveNames();state.phase='order';state.current=0;state.picks=[];state.assignments=[];state.selected=null;const rng=rngFrom(state.seed);state.speakerOrder=shuffle(Array.from({length:requestedPlayers},(_,i)=>i),rng);state.factionDeck=shuffle(expFactions(),rng);state.assignments=state.speakerOrder.map((playerIdx,pos)=>({playerIdx,pos,speaker:pos===0,options:[],chosen:null}));if(state.assignments.length!==requestedPlayers||state.speakerOrder.length!==requestedPlayers){console.error('Council player-count mismatch',{requestedPlayers,speakerOrder:state.speakerOrder.length,assignments:state.assignments.length});state.phase='setup';state.assignments=[];state.speakerOrder=[];toast(`Council roster mismatch • expected ${requestedPlayers} players`);return}state.players=requestedPlayers;
  window.CouncilPersonality.start();
  const cinematic = window.CouncilProcession && $('#procession-enabled').checked;
  state.openingIntel=cinematic ? null : prepareCouncilOpening();
  $('#setupScreen').hidden=true;$('#stageScreen').hidden=false;document.body.classList.add('drafting');
  // The archive wrapper creates the session when begin returns in the order phase.
  if(cinematic) queueMicrotask(() => {
    if(state.phase==='order') window.CouncilProcession.start();
  });
  else renderSpeakerReveal();
  playCouncilStinger();
}
function renderSpeakerReveal(){state.phase='order';const s=$('#stageScreen'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;s.innerHTML=`<div class="order-stage"><div class="stage-head"><div class="stage-kicker">The Speaker Token Has Chosen</div><div class="stage-title">Council Order</div><div class="stage-sub">Delegations are being called to the chamber.</div></div><div class="order-grid order-grid-ceremony">${state.assignments.map((a,i)=>`<div class="order-card" style="animation-delay:${reduced?0:i*.16}s"><div class="order-num">${i+1}</div><div class="order-name">${councilUiEsc(playerName(a.playerIdx))}</div>${i===0?'<div class="speaker-tag">✦ Speaker</div>':'<div class="speaker-tag muted-tag">Pick '+(i+1)+'</div>'}</div>`).join('')}</div><div class="order-loading"><span></span> Council Intelligence reviewing delegation records</div></div>`;const delay=reduced?500:Math.max(2500,1450+state.players*180);renderSpeakerReveal.t=setTimeout(async()=>{if(state.phase!=='order')return;state.phase='opening';const intel=state.openingIntel||prepareCouncilOpening(),result=await intel.promise;if(state.phase!=='opening')return;showCouncilOpening(result,intel.ctx,()=>{state.openingIntel=null;state.phase='pick';renderPick()})},delay)}
function councilStrip(){return `<div class="council-strip">${state.assignments.map((a,i)=>{const done=i<state.current,active=i===state.current,chosen=a.chosen,isSpeaker=Boolean(a.speaker??i===0);return `<div class="council-chip ${done?'done':''} ${active?'active':''}"><div class="council-pos">${isSpeaker?'✦':i+1}</div><div class="council-chip-copy"><b>${councilUiEsc(playerName(a.playerIdx))}</b><span>${done&&chosen?chosen.name:active?'Choosing now':'Awaiting call'}</span></div></div>`}).join('')}</div>`}
function renderPick(){state.phase='pick';const a=state.assignments[state.current];if(!a){renderFinal();return}dealFactionOptions(a);const chosen=new Set(state.picks.map(p=>p.faction.name));const pct=(state.current/state.players)*100;$('#stageScreen').innerHTML=`${councilStrip()}<div class="pick-stage-enter"><div class="pick-banner"><div><div class="who">${councilUiEsc(playerName(a.playerIdx))} — choose your civilization</div><div class="meta">Pick ${state.current+1} of ${state.players}${a.speaker?' • Speaker':''}</div></div><div><div class="progress"><i style="width:${pct}%"></i></div><div class="locked-count">${state.current}/${state.players} locked</div></div></div><div class="faction-grid">${a.options.map(f=>factionCard(f,{selected:state.selected===f.name,locked:chosen.has(f.name)})).join('')}</div><div class="stage-actions"><button class="btn" id="undoBtn" ${state.picks.length?'':'disabled'}>↶ Undo Last Pick</button><button class="btn blue" id="archiveBtn">Faction Archive</button><button class="btn primary" id="confirmBtn" ${state.selected?'':'disabled'}>Lock In Faction</button></div></div>`;$('#confirmBtn').onclick=confirmSelection;$('#undoBtn').onclick=undoPick;$('#archiveBtn').onclick=()=>switchView('guide')}
function selectFaction(name){const a=state.assignments[state.current];if(!a||!a.options.some(x=>x.name===name))return;state.selected=name;$$('#stageScreen .faction-card').forEach(card=>{const selected=card.dataset.faction===name;card.classList.toggle('selected',selected);card.setAttribute('aria-pressed',selected?'true':'false');card.setAttribute('aria-label',`${card.dataset.faction||'Faction'}${selected?' selected — activate again for full reference':' — activate to select and inspect'}`)});const btn=$('#confirmBtn');if(btn)btn.disabled=false}
function confirmSelection(){
  if(!state.selected)return;
  const a=state.assignments[state.current],f=a.options.find(x=>x.name===state.selected);
  if(!f||a.chosen)return;
  const intel=prepareCouncilReaction(a,f);
  async function lock(cinematic){
    if(a.chosen||state.assignments[state.current]!==a)return;
    const achievement=councilRecordPick(intel.ctx),memoryId=councilEventId(intel.ctx),deckBeforeConfirm=[...(state.factionDeck||[])];
    a.chosen=f;
    state.picks.push({playerIdx:a.playerIdx,pos:a.pos,speaker:Boolean(a.speaker),faction:f,memoryId,deckBeforeConfirm});
    recycleRejectedOptions(a,f,state.picks.length);state.selected=null;
    const isFinal=state.current>=state.players-1,verdict=isFinal?prepareCouncilVerdict():null;
    const interruption=window.CouncilPersonality.live?.incident(intel.ctx.player,intel.ctx.pickNumber,state.players);
    const advance=()=>{
      if(state.assignments[state.current]!==a||a.chosen!==f)return;
      state.current++;
      if(isFinal)renderFinal();else renderPick();
    };
    if(cinematic){
      window.CouncilGalaxy.transmit({intel,achievement,interruption,verdict},advance);
      return;
    }
    const result=await intel.promise;
    if(interruption&&window.CouncilProcession){
      await window.CouncilProcession.interrupt(interruption);
      if(state.phase!=='pick'||state.assignments[state.current]!==a)return;
    }
    showCouncilIntelligence(result,intel.ctx,achievement,async()=>{
      if(!verdict){advance();return}
      state.phase='verdict';
      const finalResult=await verdict.promise;
      if(state.phase==='verdict')showCouncilVerdict(finalResult,verdict.ctx,advance);
    });
  }
  if(window.CouncilGalaxy?.enabled())lock(true);
  else showCeremony(playerName(a.playerIdx),f,()=>lock(false));
}
function undoPick(){if(!state.picks.length)return;const last=state.picks.pop();restoreFactionPoolAfterUndo(last);councilForgetPick(last.memoryId);state.current=Math.max(0,state.current-1);state.assignments[state.current].chosen=null;state.selected=null;renderPick();toast('Last pick returned to the void')}
function showCeremony(player,f,done){const c=$('#ceremony'),btn=$('#ceremonyContinue'),sig=$('#ceremonySigil'),isFinal=state.current===state.players-1;$('#ceremonyPlayer').textContent=player;$('#ceremonyName').textContent=f.name;$('#ceremonyPrelude').textContent='The choice is sealed';btn.textContent=isFinal?'Submit to Council Intelligence →':'Continue to Council Intelligence →';btn.disabled=true;c.classList.remove('settled','ready','leaving');sig.style.setProperty('--accent',f.color);sig.innerHTML=f.art?`<img src="${f.art}" alt="" onerror="this.outerHTML='<span>${initials(f.name)}</span>'">`:`<span>${initials(f.name)}</span>`;c.classList.add('open');playFactionStinger();requestAnimationFrame(()=>requestAnimationFrame(()=>c.classList.add('settled')));const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;const armDelay=reduced?250:2200;const armTimer=setTimeout(()=>{btn.disabled=false;c.classList.add('ready');btn.focus({preventScroll:true})},armDelay);const finish=()=>{if(btn.disabled)return;clearTimeout(armTimer);btn.disabled=true;c.classList.add('leaving');setTimeout(()=>{c.classList.remove('open','settled','ready','leaving');done()},reduced?20:820)};btn.onclick=finish}
function rosterHtml(){return state.picks.map(p=>{const f=p.faction,isSpeaker=Boolean(p.speaker);return `<div class="roster-card" style="--accent:${f.color}"><div class="roster-sigil">${f.art?`<img src="${f.art}" alt="" onerror="this.outerHTML='${initials(f.name)}'">`:initials(f.name)}</div><div><div class="roster-player">${isSpeaker?'✦ ':''}${playerName(p.playerIdx)}${isSpeaker?'<span class="crown">SPEAKER</span>':''}</div><div class="roster-faction">${f.name}</div><div class="roster-meta">Pick ${p.pos+1} • ${E[f.exp].short} • ${f.tag}</div></div></div>`}).join('')}
function renderFinal(){state.phase='final';$('#stageScreen').innerHTML=`<div class="stage-head"><div class="stage-kicker">The Galaxy Has Witnessed</div><div class="stage-title">The Council Chamber</div><div class="stage-sub">Factions locked. Speaker crowned. Grudges may now begin.</div></div><div class="roster">${rosterHtml()}</div><div class="stage-actions"><button class="btn" id="undoFinal">↶ Undo Last Pick</button><button class="btn blue" id="copyRoster">⧉ Copy Roster</button><button class="btn blue" id="copyLinkFinal">⧉ Copy Draft Link</button><button class="btn primary" id="newDraft">New Draft</button></div>`;$('#undoFinal').onclick=()=>{if(state.picks.length){const last=state.picks.pop();restoreFactionPoolAfterUndo(last);councilForgetPick(last.memoryId);state.current=state.players-1;state.assignments[state.current].chosen=null;state.selected=null;renderPick()}};$('#copyRoster').onclick=()=>copyText(rosterText(),'Council roster copied');$('#copyLinkFinal').onclick=()=>copyText(draftUrl(),'Draft link copied');$('#newDraft').onclick=()=>{setSeed(newSeed());resetSetup()};playCouncilStinger()}
function rosterText(){return ['TI4 GALACTIC COUNCIL',`Seed: ${state.seed}`,'',...state.picks.map(p=>`${p.pos+1}. ${playerName(p.playerIdx)} — ${p.faction.name}${p.speaker?' (SPEAKER)':''}`)].join('\n')}
function resetSetup(){clearTimeout(renderSpeakerReveal.t);state.openingIntel=null;state.factionDeck=[];state.phase='setup';document.body.classList.remove('drafting');$('#setupScreen').hidden=false;$('#stageScreen').hidden=true;$('#stageScreen').innerHTML='';renderExpansions();updateCounts()}
