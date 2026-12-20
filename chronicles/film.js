window.ChronicleFilm=(()=>{
 const esc=councilEscape;
 function script(d,preview=false){
   if(preview)return ChronicleRecord.previous(d).map(x=>({tag:x.tag,title:x.title,line:x.line,portrait:x.portrait,detail:x.sub}));
   const w=d.winner,top=d.topic,a=d.awards[0],speaker=d.seats.find(p=>p.speaker);
   const scenes=[];
   function scene(tag,title,line,portrait,detail,mood='composed',more={}){scenes.push({tag,title,line,portrait,detail,mood,...more})}
   scene('The Galactic Chronicles · Film '+ChronicleRecord.pad(d.number),'The age of optimism',
    d.seats.length+' delegations sat down to decide the fate of the galaxy. '+(speaker?speaker.name+' held the Speaker token. ':'')+'At this point, everyone still had plans.',
    speaker?.faction,d.seats.length+' delegations'+(d.duration?' · '+d.duration:''));
   const picks=d.seats.filter(p=>p.faction);
   const early=picks.find(p=>d.appeals.includes(p.name))||picks.find(p=>!p.win)||w;
   if(picks.length)scene('I   /   The draft',early.name,early.name+' chose '+early.faction+'. '+(d.appeals.length?
     d.appeals.join(' and ')+' invoked the Collins Mulligan. The clerk has begun charging by the sigh.':
     'Our correspondents described the mood as hopeful. We have since dismissed our correspondents.'),early.faction,early.faction,'suspicious');
   if(top)scene('II   /   Round '+top.round,top.title,top.title+'. '+top.body,top.faction,top.section,'irritated');
   else scene('II   /   Diplomatic affairs','The sealed minutes','No incidents were confirmed for the record. It would be irresponsible to call that peace. We have settled on insufficient evidence.',null,'Council records','suspicious');
   const twist=d.reports.find(e=>e!==top&&e.kind!==top?.kind);
   if(twist)scene('Field dispatch   /   Round '+twist.round,twist.title,twist.title+'. '+twist.body,twist.faction,twist.section,'intrigued');
   const race=d.ticks.filter(t=>t.vp.some(v=>v>0)).at(-2);
   const leaders=race?d.seats.filter(p=>p.seat>=0&&race.vp[p.seat]===Math.max(...race.vp)):[];
   const lead=leaders.length===1?leaders[0]:null;
   const gap=d.order[1]?.vp!=null&&w.vp!=null?w.vp-d.order[1].vp:null;
   scene('III   /   The final hours',d.duration||'The final count',
    (lead?'In round '+race.round+', '+lead.name+' led the recorded standings with '+race.vp[lead.seat]+' points. ':'The count is in. ')+
    (gap===1?'A single point separated victory from an entire evening of explaining what nearly worked.':gap===0?'The top scores were tied. Only one name made it onto the throne.':'The arithmetic has been checked. The losing delegations are now disputing the concept of arithmetic.'),
    null,'Final standings','composed',{ranking:d.order});
   scene('The coronation',w.name,w.name+' won the galaxy'+(w.faction?' with '+w.faction:'')+(w.vp!=null?' at '+w.vp+' victory points':'')+'. '+(d.fruit?'The Golden Banana was '+d.fruit+'.':'The history books have been altered accordingly.'),w.faction,w.faction,'gold');
   if(a)scene('Epilogue   /   The damage assessment',a.title,'For the record, '+a.names+' received '+a.title+'. All appeals must be submitted in writing to a distant and uninhabited moon.',null,a.names,'suspicious');
   scene('From the editors of the Galactic Gazette','The last word',d.text,null,d.reports.length+' confirmed reports','irritated');
   const credits=d.seats.map(p=>[p.win?'Galactic Emperor':d.awards.find(a=>a.names===p.name)?.title||(p.speaker?'Speaker of the Council':p.faction||'Delegate'),p.name]);
   credits.push(['Emotional support fruit','The Golden Banana']);
   scene('A Collins Prime production','The cast','No friendships were permanently damaged during the making of this production. This statement remains under investigation.',null,'','composed',{credits});
   const jokes=d.timeline.filter(e=>e.line&&e.line.length<=310).sort((a,b)=>Number(!!b.round)-Number(!!a.round)||a.line.length-b.line.length);
   for(const e of [...new Map(jokes.map(e=>[e.line,e])).values()].slice(0,2))
     scene('After the credits   /   Council outtakes',e.title,e.line,e.faction,'Original commentary · Voiced again','unstable');
   return scenes;
 }
 function play(root,d,preview,back){
   const scenes=script(d,preview);
   let index=0,paused=false,voice=councilVoiceEnabled,token=0,clock,guard,ended=false;
   const controller=new AbortController(),queue=new Map();
   const music=new Audio('coronation.mp3');music.loop=true;music.volume=.125;
   let score=!!(typeof musicOn!=='undefined'&&musicOn);
   root.classList.add('gc-cinema');
   root.innerHTML='<header><small>'+(d.fiction?'Rehearsal · ':'')+(preview?'Next opening':'The Galactic Chronicles')+'</small><span></span><button data-end>Exit film</button></header><section aria-live="polite"></section><footer><button data-prev>‹ Back</button><button data-play>Pause</button><button data-voice></button><button data-music></button><button data-next>Next ›</button></footer>';
   const get=s=>root.querySelector(s),stage=get('section');
   function clear(){token++;clearTimeout(clock);clearTimeout(guard);councilStopVoice()}
   function stop(){
     if(ended)return;
     ended=true;clear();controller.abort();music.pause();if(typeof hushScore==='function')hushScore(false);
     root.classList.remove('gc-cinema');
   }
   function exit(){stop();back()}
   function controls(){
     get('[data-prev]').disabled=index===0;
     get('[data-play]').textContent=paused?'Resume':'Pause';
     get('[data-next]').textContent=index===scenes.length-1?'Finish ›':'Next ›';
     get('[data-voice]').textContent=voice?'Voice on':'Voice off';
     get('[data-music]').textContent=score?'Score on':'Score off';
     get('header span').textContent=ChronicleRecord.pad(index+1)+' / '+ChronicleRecord.pad(scenes.length);
     stage.classList.toggle('paused',paused);
     if(score&&!paused)music.play().catch(()=>{score=false;if(!ended)get('[data-music]').textContent='Score off'});
     else music.pause();
   }
   function speech(i){
     const s=scenes[i];if(!s||!voice||!councilVoiceEnabled||ended)return;
     if(!queue.has(i))queue.set(i,councilFetchSpeechBytes(s.line,'verdict',controller.signal,'',s.mood||'composed').catch(()=>null));
     return queue.get(i);
   }
   async function show(n){
     if(ended)return;
     if(n>=scenes.length)return exit();
     clear();index=Math.max(0,n);
     const ticket=token,s=scenes[index],pic=GazettePress.face(s.portrait);
     const rows=s.credits||s.ranking?.map(x=>[x.name,x.vp==null?'–':x.vp+' VP']);
     stage.className=rows?'gc-billing':'';
     stage.innerHTML=(pic?'<img src="'+esc(pic.url)+'" alt="" style="object-position:'+esc(pic.position||'center')+'">':'')+
       '<article><small>'+esc(s.tag)+'</small><h2>'+esc(s.title)+'</h2>'+
       (s.detail?'<strong>'+esc(s.detail)+'</strong>':'')+
       (rows?'<div class="gc-credits">'+rows.map(([a,b],i)=>'<div style="--n:'+i+'"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>').join('')+'</div>':'')+
       '<p>'+esc(s.line)+'</p></article>';
     stage.scrollTop=0;controls();
     if(paused)return;
     const finish=ms=>{
       if(ended||ticket!==token)return;
       clearTimeout(guard);clearTimeout(clock);clock=setTimeout(()=>show(index+1),ms);
     };
     const silent=()=>finish(Math.max(s.credits?9500:6400,s.line.split(/\s+/).length*365));
     if(!voice||!councilVoiceEnabled)return silent();
     guard=setTimeout(silent,30000);
     const bytes=await speech(index);
     if(ended||ticket!==token)return;
     speech(index+1);
     if(!bytes)return silent();
     councilSpeak(s.line,'verdict',()=>finish(s.credits?3000:1150),null,silent,Promise.resolve(bytes),'',s.mood||'composed');
   }
   if(typeof hushScore==='function')hushScore(true);
   get('[data-end]').onclick=exit;
   get('[data-prev]').onclick=()=>show(index-1);get('[data-next]').onclick=()=>show(index+1);
   get('[data-play]').onclick=()=>{paused=!paused;if(paused){clear();controls()}else show(index)};
   get('[data-voice]').onclick=()=>{if(!voice&&!councilVoiceEnabled)councilToggleVoice();voice=!voice;show(index)};
   get('[data-music]').onclick=()=>{score=!score;controls()};
   show(0);return stop;
 }
 return {script,play};
})();
