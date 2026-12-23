window.ReckoningShow=(()=>{
 const esc=councilEscape,reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function play(root,g,{slides,awards,chronicles,correct},done){
   let index=-1,playing=true,muted=!councilVoiceEnabled,stamp=0,space,music,advance,timeout,stopped=false;
   const get=s=>root.querySelector(s);
   root.innerHTML='<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><filter id="rk-cut" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 4 4 4 0 -0.08"/></filter></defs></svg><section class="rk-theatre"><header><small></small><div class="rk-progress"><i></i></div><strong></strong></header><main></main><footer><div><button id="rk-prev">‹ Back</button><button id="rk-pause"></button><button id="rk-voice"></button></div><div><button id="rk-exit">End show</button><button class="rk-primary" id="rk-next"></button></div></footer></section>';
   const main=get('main'),voice=get('#rk-voice'),pause=get('#rk-pause'),next=get('#rk-next');
   const queue=new Map(),lines=new Map(),controller=new AbortController();
   const track=new Audio('coronation.mp3');track.preload='auto';
   function write(i){
     if(lines.has(i))return lines.get(i);
     const slide=slides[i];
     const request=(async()=>{
       if(!g.ai||slide.type!=='award'||slide.seats.length!==1)return slide.line;
       const p=g.roster[slide.seats[0]];
       try{
         const r=await fetch('/api/council-live',{method:'POST',headers:{'Content-Type':'application/json'},
           body:JSON.stringify({op:'honour',kind:0,player:p.name,faction:p.faction,other:slide.title,statement:slide.evidence,mood:'triumphant'}),
           signal:AbortSignal.any([controller.signal,AbortSignal.timeout(7000)])});
         const {line}=await r.json();
         if(r.ok&&line&&!/\bdraft\b|\bseated\b|\bwelcome\b|\bopening\b|\d/i.test(line)&&!line.toLowerCase().includes(slide.title.toLowerCase()))return slide.title+'. '+line;
       }catch{}
       return slide.line;
     })();
     lines.set(i,request);return request;
   }
   function prepare(i){
     if(i>=slides.length||controller.signal.aborted)return;
     const slide=slides[i],mode=slide.type==='award'?'achievement':'verdict';
     const text=write(i);
     if(!muted&&councilVoiceEnabled&&!queue.has(i)){
       queue.set(i,text.then(line=>councilFetchSpeechBytes(line,mode,controller.signal,'',slide.mood||'composed')).catch(()=>null));
     }
   }
   function clear(){
     stamp++;clearTimeout(advance);clearTimeout(timeout);councilStopVoice();
     track.pause();track.currentTime=0;
     if(music){try{music.stop()}catch{}music=null}
     space?.close();space=null;
   }
   function sting(i){
     if(muted||!councilVoiceEnabled)return;
     try{
       ensureAudio();
       const ctx=audioCtx,t=ctx.currentTime,group=ctx.createGain();group.gain.value=.038;group.connect(ctx.destination);
       const notes=[196,293.66,392,493.88,587.33];
       notes.forEach((freq,k)=>{
         const tone=ctx.createOscillator(),gain=ctx.createGain(),at=t+k*.082;
         tone.type='triangle';tone.frequency.value=freq*(1+(i%3)*.125);gain.gain.setValueAtTime(.001,at);
         gain.gain.exponentialRampToValueAtTime(.85,at+.02);gain.gain.exponentialRampToValueAtTime(.001,at+1.3);
         tone.connect(gain);gain.connect(group);tone.start(at);tone.stop(at+1.35);
       });
       music={stop:()=>group.disconnect()};
     }catch{}
   }
   function render(slide){
     const {type,title,kicker,detail,evidence,seat,grades}=slide;
     const p=g.roster[seat??slide.seats?.[0]],f=p&&factions.find(f=>f.name===p.faction);
     const profile=f&&GalaxyProfiles.of(f);
     main.className='rk-'+type;
     main.style.setProperty('--tone',profile?.tint||'#eeb964');
     const portrait=f?.portrait?.url?'<img class="rk-portrait" alt="" src="'+esc(f.portrait.url)+'" style="object-position:'+esc(f.portrait.position||'center')+'">':'';
     const art=type==='banana'?'<img class="rk-fruit" src="golden-banana.webp" alt="The Golden Banana">':
       type==='award'?portrait+GalacticReckoning.icon(slide.icon):type==='review'?portrait:'';
     const forecast=grades?'<div class="rk-grades">'+grades.map(c=>'<div><small>'+esc(c.label)+'</small><span>'+esc(c.name)+' → '+esc(c.actual||'Unscored')+'</span><b>'+ (c.hit===null?'—':c.hit?'Correct':'Miss')+'</b></div>').join('')+'</div>':'';
     main.innerHTML=(type==='crown'?'<canvas aria-hidden="true"></canvas>':'')+
       '<div class="rk-visual">'+art+'</div><div class="rk-copy"><div class="rk-id"><div class="council-lens incident-orb"></div><small>'+esc(kicker)+'</small></div><h1>'+esc(title)+'</h1>'+
       (detail?'<h2>'+esc(detail)+'</h2>':'')+(evidence?'<small>'+esc(evidence)+'</small>':'')+forecast+'<p></p></div>';
     main.scrollTop=0;
     CouncilLens.set(get('.council-lens'),slide.mood||'composed');
     if(type==='crown'&&profile){
       try{space=GalaxySpace.make(get('canvas'),reduce());space.set(profile,[],false)}catch{get('.rk-visual').innerHTML=portrait}
     }
   }
   function controls(){
     get('header small').textContent=(g.practice?'Rehearsal · ':'')+'The Galactic Reckoning';
     get('header strong').textContent=String(index+1).padStart(2,'0')+' / '+slides.length;
     get('.rk-progress i').style.width=(index+1)*100/slides.length+'%';
     get('#rk-prev').disabled=index===0;
     pause.textContent=playing?'Pause':'Resume';
     voice.textContent=muted?'Sound off':'Sound on';
     voice.disabled=!councilVoiceEnabled;
     next.textContent=index===slides.length-1?'Finish ›':'Next ›';
   }
   function recap(){
     clear();playing=false;
     get('header strong').textContent='Filed';
     main.className='rk-summary';
     main.innerHTML='<div class="rk-copy"><small>Final record · '+g.finish.turnout+(g.finish.turnout===1?' ballot':' ballots')+'</small><h1>Long live '+esc(g.teams?.[g.finish.winner]?.name||g.roster[g.finish.winner].name)+'</h1><div class="rk-roll">'+awards.map(a=>'<div><span>'+esc(a.title)+'</span><b>'+esc(a.seats.map(i=>g.roster[i].name).join(' & '))+'</b></div>').join('')+'</div><p>'+(g.practice?'Rehearsal complete. Your real records are untouched.':'Result recorded in Galactic Archives.')+'</p></div>';
     get('footer').innerHTML='<button id="rk-replay">Replay ceremony</button><button class="rk-primary" id="rk-return">Return ›</button>';
     get('#rk-return').onclick=done;
     if(correct){
       get('#rk-return').insertAdjacentHTML('beforebegin','<button id="rk-correct">Correct result</button>');
       get('#rk-correct').onclick=correct;
     }
     if(chronicles){
       get('#rk-return').insertAdjacentHTML('beforebegin','<button class="rk-primary" id="rk-gazette">The Galactic Gazette</button>');
       get('#rk-gazette').onclick=chronicles;
     }
     get('#rk-replay').onclick=()=>{stop();Object.assign(handle,play(root,g,{slides,awards,chronicles,correct},done))};
   }
   async function show(i){
     if(stopped)return;
     if(i>=slides.length){recap();return}
     clear();index=i;
     const turn=stamp,slide=slides[i],current=()=>!stopped&&stamp===turn;
     render(slide);controls();
     const p=get('main p');p.textContent=slide.caption||slide.line;
     if(!playing)return;
     prepare(i);
     const line=await write(i);
     if(!current())return;
     slide.caption=line;p.textContent=line;
     if(slide.type==='award')sting(slide.icon);
     if(slide.type==='banana'&&!muted){track.volume=.48;track.play().catch(()=>{})}
     const finish=delay=>{
       if(!current())return;
       clearTimeout(timeout);clearTimeout(advance);
       advance=setTimeout(()=>{if(current())show(i+1)},delay);
     };
     const silent=()=>finish(Math.max(6200,line.split(/\s+/).length*375));
     if(muted||!councilVoiceEnabled){prepare(i+1);silent();return}
     timeout=setTimeout(()=>finish(1500),33000);
     const mode=slide.type==='award'?'achievement':'verdict';
     const bytes=await queue.get(i);
     if(!current())return;
     prepare(i+1);
     if(!bytes){silent();return}
     councilSpeak(line,mode,()=>finish(slide.type==='banana'?3200:1450),null,silent,Promise.resolve(bytes),'',slide.mood||'composed');
   }
   function halt(){
     if(!playing||stopped)return;
     playing=false;clear();controls();
   }
   function stop(){stopped=true;clear();controller.abort()}
   const handle={stop,pause:halt};
   pause.onclick=()=>{if(playing)halt();else{playing=true;show(index)}};
   voice.onclick=()=>{muted=!muted;show(index)};
   next.onclick=()=>show(index+1);get('#rk-prev').onclick=()=>show(Math.max(0,index-1));
   get('#rk-exit').onclick=recap;
   show(0);return handle;
 }
 return {play};
})();
