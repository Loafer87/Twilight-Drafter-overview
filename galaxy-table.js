// Use the archive portraits for recognition. The orbital stills cover missing artwork.
window.GalaxyTable=(()=>{
  const esc=councilUiEsc,pad=n=>String(n).padStart(2,'0');
  let saved=null,redraw=null,resizeTimer;
  window.addEventListener('resize',()=>{
    clearTimeout(resizeTimer);
    resizeTimer=setTimeout(()=>redraw?.(),175);
  });
  // Wide pick cards have less vertical room than the archive. Keep eyes,
  // helmets and the lower-set silhouettes in the visible part of each crop.
  const wideFocus={
    base:[37,9,7,17,9,8,9,10,3,6,55,38,11,6,8,9,14],
    pok:[12,12,9,6,9,9,45],
    te:[6,10,13,12,23,35]
  };
  function card(f){
    const p=GalaxyProfiles.of(f),focus=wideFocus[f.exp]?.[Number(f.id.split('-')[1])];
    const position=f.portrait?.position||'50% 20%';
    return `<article class="faction-card gt-choice" style="--ink:${p.tint}" data-faction="${esc(f.name)}">
      <div class="gt-window">
        <canvas aria-hidden="true"></canvas>
        ${f.portrait?.url?`<img class="gt-portrait" alt="" decoding="async" src="${esc(f.portrait.url)}" style="--portrait-position:${esc(position)};--wide-position:${focus==null?esc(position):'50% '+focus+'%'}" />`:''}
        <small>${esc(E[f.exp].short)}</small><span class="gt-check" aria-hidden="true">✓</span>
      </div>
      <div class="gt-caption">
        <small>${esc(f.tag)}</small><h2>${esc(f.name)}</h2>
        <p>${esc(f.blurb)}</p><b>View reference ↗</b>
      </div></article>`;
  }
  function draw(stage,a){
    const seat=state.current;
    stage.innerHTML=`<section class="gx-table">
      <header><b>✦ &nbsp; ${saved?'Pick rehearsal':'Galactic Council'}</b>
        <div>${saved?'<button id="gt-exit">End rehearsal</button>':''}
        <button id="archiveBtn">Faction archive</button></div></header>
      <div class="gt-lineup" aria-label="Draft order">${state.assignments.map((s,i)=>{
        const current=i===seat,title=s.chosen?.name||(current?'Choosing now':'Awaiting call');
        return `<div class="${current?'gt-now':''}" style="--ink:${current?'#ffdd94':s.chosen?GalaxyProfiles.of(s.chosen).tint:'#88849b'}" ${current?'aria-current="step"':''}>
          <i>${pad(i+1)}</i><div><b>${esc(playerName(s.playerIdx))}</b><span>${state.alliance?esc(Alliance.teamAt(state.alliance.teams,s.playerIdx).name)+' · ':''}${esc(title)}</span></div></div>`;
      }).join('')}</div>
      <div class="gt-heading"><small>Pick ${pad(seat+1)} / ${pad(state.players)}${a.speaker?' &nbsp; · &nbsp; Speaker':''}</small>
        <h1>${esc(playerName(a.playerIdx))}<span>Choose your civilization</span></h1></div>
      <div class="gt-options" style="--n:${a.options.length}">${a.options.map(card).join('')}</div>
      <footer><div><button id="undoBtn" disabled hidden>↶ Collins Mulligan</button>
        <span id="gt-help" aria-live="polite">Select a faction to review your choice.</span></div>
        <button id="confirmBtn" disabled>Lock in faction ›</button></footer>
      </section>`;
    if(saved)$('#gt-exit').onclick=exit;
    const strip=stage.querySelector('.gt-lineup'),now=stage.querySelector('.gt-now');
    strip.scrollLeft=now.offsetLeft-(strip.clientWidth-now.offsetWidth)/2;
    window.scrollTo({top:0,behavior:'instant'});
    const list=[...stage.querySelectorAll('canvas')];
    const frames=list.map(el=>el.parentElement.querySelector('.gt-portrait'));
    // Only run the fallback renderer for a missing, slow or broken portrait.
    const fallback=new Set();
    function paint(i){
      const el=list[i];
      if(!el.isConnected||!el.clientWidth)return;
      try{
        const renderer=GalaxySpace.make(el,true,true);
        try{renderer.set(GalaxyProfiles.of(a.options[i]),[],false)}finally{renderer.close()}
      }catch(error){console.warn('Faction still unavailable',error)}
    }
    frames.forEach((img,i)=>{
      function showStill(){
        if(fallback.has(i)||!list[i].isConnected)return;
        fallback.add(i);requestAnimationFrame(()=>paint(i));
      }
      if(!img){showStill();return}
      function failed(){img.remove();showStill()}
      if(img.complete){if(!img.naturalWidth)failed();return}
      const timer=setTimeout(showStill,1600);
      img.addEventListener('error',()=>{clearTimeout(timer);failed()},{once:true});
      img.addEventListener('load',()=>{
        clearTimeout(timer);fallback.delete(i);
        list[i].width=0;
      },{once:true});
    });
    redraw=()=>{
      if(!list[0]?.isConnected){redraw=null;return}
      if(list[0].clientWidth)fallback.forEach(i=>requestAnimationFrame(()=>paint(i)));
    };
  }
  function highlight(name){
    const help=$('#gt-help');
    if(help)help.textContent=name+' selected. Switch freely until lock-in.';
  }
  // A sandbox hand runs through the real pick, penalty and handoff functions.
  // It never starts a session, deals from the real deck, or writes pick history.
  function enter(demo=false){
    if(state.phase!=='setup'||saved)return;
    if(window.AllianceSetup&&!AllianceSetup.lock())return;
    saved={...state};
    const players=Math.max(2,Math.min(8,state.players));
    const names=Array.from({length:players},(_,i)=>(state.alliance||window.PlayerTerminals?.enabled())?playerName(i):state.names[i]||['Joshua','Chris','Shane','Ashley','Kevin','Spencer','J.D.','Guest'][i]);
    const front=['base-0','base-3','pok-6','te-3','base-6','pok-3','base-15','te-2','pok-0'];
    const pool=front.map(id=>factions.find(f=>f.id===id)).concat(factions.filter(f=>f.exp!=='ds'&&!front.includes(f.id)));
    const order=names.map((_,i)=>i);
    Object.assign(state,{players,names,rehearsing:true,phase:'pick',current:0,selected:null,seed:newSeed(),picks:[],speakerOrder:order,
      assignments:order.map(i=>({playerIdx:i,pos:i,speaker:i===0,chosen:null,options:[]})),factionDeck:pool,councilSessionId:null});
    if(!demo&&state.safetyNet)state.factionDeck=shuffle(expFactions(),rngFrom(state.seed));
    CouncilMulligan.clear();councilObserverReset();
    document.body.classList.add('drafting');
    $('#setupScreen').hidden=true;$('#stageScreen').hidden=false;
    if(demo){
      state.assignments.forEach((a,i)=>{
        const f=pool[i];
        a.options=[f];a.chosen=f;
        state.picks.push({playerIdx:i,pos:i,speaker:i===0,faction:f});
      });
      state.current=players;
      CouncilChamber.show(CouncilChamber.plan());
    }else renderPick();
  }
  function exit(){
    if(!saved)return;
    window.PlayerTerminals?.stop();
    CouncilMulligan.clear();redraw=null;
    for(const key of Object.keys(state))if(!(key in saved))delete state[key];
    Object.assign(state,saved);saved=null;councilObserverReset();
    document.body.classList.remove('drafting');
    $('#stageScreen').hidden=true;$('#stageScreen').innerHTML='';
    $('#setupScreen').hidden=false;$('#gx-picks').focus();
  }
  // Keep the existing audio sliders available without adding a second toolbar.
  const tools=document.querySelector('.tools');
  if(tools){
    const mixer=document.createElement('button');
    mixer.type='button';mixer.id='gt-mix';mixer.textContent='Volume';
    mixer.setAttribute('aria-expanded','false');
    function toggle(open){
      tools.classList.toggle('gt-mixing',open);
      mixer.setAttribute('aria-expanded',String(open));
    }
    mixer.onclick=()=>toggle(!tools.classList.contains('gt-mixing'));
    tools.append(mixer);
    document.addEventListener('pointerdown',e=>{if(tools.classList.contains("gt-mixing")&&!tools.contains(e.target))toggle(false)});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
  }
  $('#gx-picks').onclick=()=>enter();
  if($('#cc-demo'))$('#cc-demo').onclick=()=>enter(true);
  if($('#lc-demo'))$('#lc-demo').onclick=()=>{enter(true);$('#cc-live')?.click()};
  if($('#rk-demo'))$('#rk-demo').onclick=()=>{
    $('#lc-demo').click();$('#lc-finish')?.click();$('#rk-sample')?.click();
  };
  return {draw,highlight,exit};
})();
