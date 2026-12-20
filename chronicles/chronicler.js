window.GalacticChronicles=(()=>{
 const R=ChronicleRecord,esc=councilEscape,cache=new WeakMap();
 const button=(key,text,primary=false)=>'<button data-gc="'+key+'" '+(primary?'class="gc-primary"':'')+'>'+text+'</button>';
 async function write(issue){
   const r=await fetch('/api/council-live',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op:'press',...issue.facts}),signal:AbortSignal.timeout(9800)});
   const {title,line}=await r.json();
   if(!r.ok||(!title&&!line))throw Error('offline');
   return {title,line,stamp:issue.stamp};
 }
 function list(book){return CrewLedger.build(book).games}
 function edition(s,i,fiction,events){
   return R.build({...s,press:cache.get(s)||s.press},i,fiction,events);
 }
 function auto(s,i,fiction,events,force=false){
   const d=edition(s,i,fiction,events);
   if(!force&&(!d.ai||d.generated))return;
   return write(d).then(copy=>{
     if(!fiction){
       const b=councilLoadStore(),target=b.sessions.find(g=>g.id===s.id);
       if(!target||target.status!=='complete'||R.build(target,i).stamp!==copy.stamp)return;
       target.press=copy;councilSaveStore(b);
     }
     cache.set(s,copy);
     return copy;
   });
 }
 function archive(demo=false,book=councilLoadStore(),session=null,mode='paper'){
   const games=list(book);
   if(!games.length)return;
   let number=games.findIndex(s=>s.id===session)+1||games.length;
   const root=document.createElement('dialog');
   root.id='chronicles';root.setAttribute('aria-label','Galactic Chronicles');document.body.append(root);
   const get=s=>root.querySelector(s);
   let version=0,stopFilm=null,cv=null,file=null,writing=false,playing=null;
   function stop(){if(stopFilm){stopFilm();stopFilm=null}councilStopVoice();playing=null}
   function close(){++version;stop();root.close();root.remove()}
   function timeline(d){
     const missing=d.timeline.some(e=>!e.at);
     return '<section class="gc-list"><small>Galactic timeline · '+d.date+'</small><h2>'+esc(d.winner.name)+' wins</h2>'+
       '<p>Times are shown on this device. Incident times reflect when reports were filed. Only confirmed reports appear here.'+(missing?' Entries without a recorded time follow the dated events.':'')+'</p>'+
       d.timeline.map((e,i)=>{
         const pic=GazettePress.face(e.faction);
         return '<article><time>'+esc(R.time(e.at)||'—')+'</time><div class="gc-thumb">'+(pic?'<img alt="" loading="lazy" src="'+esc(pic.url)+'" style="object-position:'+esc(pic.position||'center')+'">':'✦')+'</div><div><small>'+esc(e.label)+(e.round?' · Round '+Number(e.round):'')+'</small><h3>'+esc(e.title)+'</h3>'+(e.info?'<span>'+esc(e.info)+'</span>':'')+
           (e.line?'<p>“'+esc(e.line)+'”</p>'+button('say'+i,'Replay commentary'):'')+'</div></article>';
       }).join('')+'</section>';
   }
   const b=key=>get('[data-gc="'+key+'"]');
   function status(msg){const el=get('[role=status]');if(el)el.textContent=msg}
   function film(preview){
     stop();version++;
     const d=edition(games[number-1],number,demo,book.events);
     stopFilm=ChronicleFilm.play(root,d,preview,()=>{stopFilm=null;render()});
   }
   async function render(msg=''){
     stop();file=cv=null;const ticket=++version,s=games[number-1],d=edition(s,number,demo,book.events);
     root.innerHTML='<header><small>'+(demo?'Sample season · Fictional results':'Season 01 · Archives')+'</small><select aria-label="Game edition">'+games.map((x,i)=>'<option value="'+(i+1)+'" '+(i+1===number?'selected':'')+'>No. '+R.pad(i+1)+' · '+esc(x.winnerName)+' · '+esc(R.build(x,i+1).date)+'</option>').reverse().join('')+'</select>'+button('close','Close ×')+'</header>'+
      '<div class="gc-scroll"><div class="gc-desk"><aside><small>The Galactic Chronicles</small><h1>'+(mode==='paper'?'The Galactic Gazette':'Game timeline')+'</h1>'+
      '<nav>'+button('paper','Gazette',mode==='paper')+button('timeline','Timeline',mode==='timeline')+'</nav>'+
      '<h3>'+esc(d.title)+'</h3><p>'+esc(d.text)+'</p><div class="gc-actions">'+button('play','▶ Watch documentary')+button('intro','Preview next opening')+'</div>'+
      (mode==='paper'?'<div class="gc-actions">'+button('save','Save PNG',true)+button('share','Share image')+button('zoom','Enlarge')+'</div><small>1,800 × 2,320 · Front page</small>'+
      '<div class="gc-actions">'+button('edit',d.generated?'Rewrite with AI':'Ask the AI editor')+'</div><p class="gc-note">The AI editor receives event categories and the title outcome. Names, quotes and notes stay out of the writing request.</p>':'')+
      '<p role="status"></p></aside><main></main></div></div>';
     get('select').onchange=e=>{number=+e.target.value;render()};
     if(mode==='timeline'){get('main').innerHTML=timeline(d);return}
     b('save').disabled=b('share').disabled=b('zoom').disabled=true;b('share').hidden=true;b('edit').disabled=writing;
     status(msg||'Setting the type…');
     get('main').innerHTML='<div class="gc-loading">The Galactic Gazette</div>';
     try{
       const canvas=await GazettePress.draw(d);
       if(ticket!==version)return;
       cv=canvas;cv.setAttribute('role','img');cv.setAttribute('aria-label',d.lead+'. '+d.deck);
       const page=document.createElement('div');page.className='gc-paper';page.append(cv);
       get('main').replaceChildren(page);
       get('main').insertAdjacentHTML('beforeend','<details><summary>Read as text</summary><h2>'+esc(d.lead)+'</h2><p>'+esc(d.deck)+'</p><p>'+esc(d.order.map(p=>p.name+' '+(p.vp??'—')+' VP').join(' · '))+'</p>'+d.columns.map(c=>'<h3>'+esc(c.title)+'</h3><p>'+esc(c.body)+'</p>').join('')+'</details>');
       b('zoom').disabled=false;
       cv.onclick=()=>b('zoom').click();
       const blob=await new Promise(ok=>cv.toBlob(ok,'image/png'));
       if(ticket!==version)return;
       if(!blob)throw Error();
       file=new File([blob],'Galactic-Gazette-'+(demo?'Sample-':'Season-1-')+R.pad(number)+'.png',{type:'image/png'});
       b('save').disabled=false;
       b('share').hidden=!navigator.canShare?.({files:[file]});b('share').disabled=false;
       status(msg||'');
     }catch{
       if(ticket===version)status('The press could not prepare the image. Reopen Gazette to retry.');
     }
   }
   root.onclick=async e=>{
     const key=e.target.closest('[data-gc]')?.dataset.gc;if(!key)return;
     const ticket=version,s=games[number-1];
     if(key==='close')return close();
     if(key==='play'||key==='intro')return film(key==='intro');
     if(key==='timeline'||key==='paper'){mode=key;return render()}
     if(key==='zoom'){
       const wide=get('.gc-paper').classList.toggle('wide');
       b('zoom').textContent=wide?'Fit page':'Enlarge';get('.gc-paper').scrollIntoView({block:'nearest'});return;
     }
     if(key==='save'&&file){
       const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000);return;
     }
     if(key==='share'&&file){
       try{await navigator.share({files:[file]})}catch(err){if(err.name!=='AbortError')status('Use Save PNG to share a copy.')}return;
     }
     if(key==='edit'&&!writing){
       writing=true;b('edit').disabled=true;status('The editor is dictating…');
       let msg='The editor has filed a new edition.';
       try{
         const copy=await auto(s,number,demo,book.events,true);
         if(!copy?.line)msg='AI chapter title ready. The original editorial stays in print.';
         else if(!copy?.title)msg='New AI editorial ready. The original chapter title stays in print.';
       }catch{msg='AI editor unavailable. Your current edition is still ready.'}
       writing=false;
       if(ticket===version)return render(msg);
       if(b('edit'))b('edit').disabled=false;
     }
     if(key.startsWith('say')){
       const e=edition(s,number,demo,book.events).timeline[+key.slice(3)];
       if(!e?.line)return;
       const prior=playing;
       if(prior)prior.textContent='Replay commentary';councilStopVoice();playing=null;
       if(prior===b(key))return;
       if(!councilVoiceEnabled)return status('Turn on AI Voice in the main controls to listen.');
       const active=playing=b(key);active.textContent='Stop replay';
       const done=()=>{if(playing===active){active.textContent='Replay commentary';playing=null}};
       councilSpeak(e.line,'verdict',done,null,()=>{done();status('Voice unavailable. The original text is shown here.')});
     }
   };
   root.oncancel=e=>{e.preventDefault();if(stopFilm){stop();render()}else close()};
   root.showModal();render();
 }
 function endgame(g,session){
   const practice={...session,id:'rehearsal',startedAt:g.started,completedAt:g.finish.time,
     live:{roster:g.roster,vp:g.vp,started:g.started,log:g.log,honours:g.honours,ticks:g.ticks,ai:g.ai}};
   const book=g.practice?{sessions:[practice],profiles:practice.players.map(p=>({id:p.profileId,displayName:p.name})),events:[],achievements:{}}:councilLoadStore();
   const games=list(book),idx=g.practice?0:games.findIndex(s=>s.id===session.id);
   const s=games[idx];if(!s)return;
   const writing=auto(s,idx+1,g.practice,book.events);
   writing?.catch(()=>{});
   return ()=>archive(g.practice,book,s.id);
 }
 function previous(){
   const book=councilLoadStore(),games=list(book);
   if(!games.length)return [];
   return R.previous(edition(games.at(-1),games.length,false,book.events));
 }
 return {archive,endgame,previous};
})();
