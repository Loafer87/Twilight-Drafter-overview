// All draft options still use the original controls, state and draft link format.
(()=>{
 const icons={
   arrow:'M3 12h17m-6-6 6 6-6 6',chevron:'m9 6 6 6-6 6',
   play:'M6 4 19 12 6 20Z',
   link:'M10 13a5 5 0 0 0 7 .1l4-4a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7-.1l-4 4a5 5 0 1 0 7 7l2-2',
   crew:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7.5m2 3a5 5 0 0 1 4 5V21',
   tune:'M2 6h5m4 0h11M2 18h11m4 0h5M11 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
   refresh:'M20 10a8 8 0 1 0-.6 5M20 4v6h-6',
   orbit:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M4 12C-7 23 14 15 21 8q4-5-3-3',
   paper:'M3 4h15v14a2 2 0 0 0 4 0V9h-4M3 4v14a2 2 0 0 0 2 2h15M6 8h4v4H6zm7 0h2m-2 4h2m-9 4h9',
   core:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
   crown:'M2 6l5 6 5-9 5 9 5-6-3 12H5ZM6 21h12',
   wave:'M2 10v4m5-8v12m5-16v20m5-15v10m5-7v4',
   scale:'M12 2v19M5 21h14M3 6h18M5 6l-4 9q4 5 8 0Zm14 0-4 9q4 5 8 0Z',
   spire:'M2 21h20M5 18v-7l4-4v11M10 18V6l2-4 2 4v12m1 0V7l4 4v7',
   cast:'M4 6a10 10 0 0 0 0 12M20 6a10 10 0 0 1 0 12M7 9a5 5 0 0 0 0 6M17 9a5 5 0 0 1 0 6M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
   trophy:'M6 3h12v5c0 10-12 10-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-4 0h8',
   music:'M9 17V5l12-3v13M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
   tv:'M2 4h20v14H2ZM8 21h8',lock:'M5 10h14v11H5ZM8 10V7a4 4 0 0 1 8 0v3',
   check:'m4 12 5 5 11-11'
 };
 const icon=k=>'<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 $$('[data-symbol]').forEach(el=>el.innerHTML=icon(el.dataset.symbol));
 const tool=(id,k,label)=>{
   const el=$(id);if(!el)return;
   el.style.setProperty('--hm-icon','url("data:image/svg+xml,'+encodeURIComponent(icon(k).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))+'")');
   el.dataset.caption=label;
   if(id==='#gt-mix')el.title='Adjust soundtrack and voice volume';
   if(id==='#tvBtn')el.title='Toggle full screen';
 };
 tool('#musicBtn','music','Music');tool('#voiceBtn','wave','AI voice');tool('#gt-mix','tune','Volume');tool('#tvBtn','tv','TV mode');
 function updateSound(){
   $('#musicBtn').setAttribute('aria-pressed',String(musicOn));
   $('#musicBtn').setAttribute('aria-label','Soundtrack');
   $('#voiceBtn').setAttribute('aria-label','AI voice');
   $('#musicBtn').dataset.caption=musicOn?'Music on':'Music off';
   $('#voiceBtn').dataset.caption=councilVoiceEnabled?'Voice on':'Voice off';
 }
 for(const id of ['#musicBtn','#voiceBtn'])new MutationObserver(updateSound).observe($(id),{childList:true});
 updateSound();
 const focusArt={base:['The Embers of Muaat',17],pok:['The Mahact Gene-Sorcerers',10],te:['The Crimson Rebellion',13]};
 const net=$('#hm-kevin');
 function syncNet(){
   const reason=SafetyNet.unavailable();
   const wasOn=state.safetyNet;
   if(reason)state.safetyNet=false;
   net.checked=state.safetyNet;
   net.disabled=!!reason;
   $('#hm-kevin-help').textContent=reason||'1 Base + 1 PoK or TE per hand. Extras stay random.';
   if(wasOn&&!state.safetyNet)toast('Safety Net off. '+reason);
 }
 net.onchange=()=>{
   state.safetyNet=net.checked;
   syncNet();
   if(state.safetyNet)toast('The Council has put the bumpers up for Kevin.');
 };
 function paintPool(){
   syncNet();
   $('#hm-count').textContent=expFactions().length+' factions';
   for(const el of $$('#expGrid button')){
     const id=el.dataset.exp,required=id==='base',enabled=state.exp.has(id);
     const [name,y]=focusArt[id]||['',38];
     const portrait=factions.find(f=>f.name===name)?.portrait;
     el.style.setProperty('--cover','url("'+(portrait?.url||'galaxy-sky.webp')+'")');
     el.style.setProperty('--focus',y+'%');
     el.setAttribute('aria-pressed',String(enabled));
     el.disabled=required;
     el.querySelector('.check').innerHTML=required?icon('lock'):enabled?icon('check'):'';
     el.querySelector('.exp-meta').textContent=factions.filter(f=>f.exp===id).length+' factions'+(required?' · Required':id==='ds'?' · Community':'');
   }
 }
 const pad=n=>String(n).padStart(2,'0');
 function seats(){
   syncNet();
   $$('#names input').forEach((input,i)=>{
     input.id='hm-player-'+i;
     input.setAttribute('aria-label','Player '+(i+1));
     const label=input.previousElementSibling;
     label.htmlFor=input.id;label.textContent=pad(i+1);
   });
   for(const btn of $$('#setupScreen [data-step]')){
     const players=btn.dataset.step==='players',v=players?state.players:state.perPlayer;
     btn.disabled=+btn.dataset.delta<0?v<=(players?2:1):v>=(players?8:5);
   }
 }
 function house(){
   const selection=$('#homeRules .tr-modes [aria-pressed=true]');
   $('#hm-rules b').textContent=selection?.textContent||'Classic';
 }
 const splash=[
   'The Council has reviewed your strategies. Several qualify as fiction.',
   'The treaties are ready. We’ve left the expiry dates in pencil.',
   'All delegations are presumed competent until the first pick.',
   'The Council has prepared a seating chart and six separate apologies.',
   'A reminder that “trust me” is not a binding agreement.'
 ];
 const quip=Math.floor(Math.random()*splash.length);
 function dispatch(){
   const book=councilLoadStore(),games=CrewLedger.build(book).games;
   const holder=councilBananaHolder(book),last=games.at(-1);
   $('#hm-session').textContent='Session '+pad(games.length+1);
   $('#hm-banana b').textContent=holder?.displayName||'Vacant throne';
   $('#hm-gazette b').textContent=last?'Issue '+pad(games.length)+' · '+last.winnerName:'Preview edition';
   $('#hm-bulletin').textContent=last?last.winnerName+' won the last game. The complaints department is still processing the paperwork.':splash[quip].replace('six separate',state.players+' separate');
 }
 function roster(){
   const book=councilLoadStore(),list=CrewLedger.build(book).players;
   const current=state.names.map(n=>councilFindProfile(book,n)?.id).filter(id=>list.some(p=>p.id===id));
   const buttons=$('#hm-roster'),apply=$('#hm-apply');
   buttons.replaceChildren();
   const selected=new Set(current.length?current:list.slice(0,Math.min(state.players,8)).map(p=>p.id));
   const update=()=>{
     const n=selected.size;
     apply.disabled=n<2||n>8;apply.textContent=n<2?'Select at least two players':'Use '+n+' players';
     for(const btn of buttons.children){
       btn.setAttribute('aria-pressed',String(selected.has(btn.dataset.id)));
       btn.disabled=n>=8&&!selected.has(btn.dataset.id);
     }
   };
   for(const p of list){
     const btn=document.createElement('button');btn.type='button';btn.dataset.id=p.id;
     btn.innerHTML=icon('check');btn.append(document.createTextNode(p.name));
     btn.onclick=()=>{if(!selected.delete(p.id))selected.add(p.id);update()};
     buttons.append(btn);
   }
   if(list.length<2)buttons.textContent='Enter player names on the setup screen to start building your crew.';
   update();
   apply.onclick=()=>{
     state.names=Array.from(selected,id=>list.find(p=>p.id===id)?.name).filter(Boolean);
     state.players=state.names.length;updateCounts();$('#homeCrew').close();
   };
 }
 for(const b of $$('[data-open]'))b.onclick=()=>{
   if(b.dataset.open==='homeCrew')roster();
   $('#'+b.dataset.open).showModal();
 };
 for(const dlg of $$('.hm-dialog')){
   dlg.addEventListener('click',e=>{
     if(e.target.closest('.hm-x')||dlg.id==='homeRehearsals'&&e.target.closest('button'))dlg.close();
     if(e.target===dlg){
       const r=dlg.getBoundingClientRect();
       if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
     }
   },true);
 }
 $('#hm-banana').onclick=()=>{switchView('history');$('#crewArchive [data-action=page2]')?.click();$('#crewArchive').scrollIntoView({block:'start'})};
 $('#hm-sample').onclick=()=>CrewPublications.sample();
 $('#hm-gazette').onclick=()=>CrewPublications.latest();
 $('#hm-share').onclick=()=>$('#shareBtn').click();
 new MutationObserver(paintPool).observe($('#expGrid'),{childList:true});
 new MutationObserver(()=>{seats();dispatch()}).observe($('#names'),{childList:true});
 new MutationObserver(house).observe($('#mulliganRulesBox'),{childList:true});
 new MutationObserver(()=>{
   if($('#setupView').classList.contains('active')&&!document.body.classList.contains('drafting'))dispatch();
   for(const btn of $$('.nav [data-view]')){
     if(btn.classList.contains('active'))btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');
   }
 }).observe($('#setupView'),{attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{if(!$('#setupScreen').hidden)dispatch()}).observe($('#setupScreen'),{attributes:true,attributeFilter:['hidden']});
 window.addEventListener('storage',e=>{if(e.key===COUNCIL_STORE_KEY)dispatch()});
 window.addEventListener('crew-sync',dispatch);
 window.addEventListener('council-crown',dispatch);
 window.addEventListener('focus',dispatch);
 paintPool();seats();house();dispatch();
})();
