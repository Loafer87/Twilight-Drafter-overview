window.GalacticReckoning=(()=>{
 const esc=councilEscape, A=ReckoningAwards;
 const action=(id,text,primary=false)=>'<button type="button" id="rk-'+id+'" class="'+(primary?'rk-primary':'')+'">'+text+'</button>';
 const icon=n=>'<div aria-hidden="true" class="rk-trophy" style="background-position:'+([0,50,100][n%3])+'% '+([0,45,91][Math.floor(n/3)])+'%"></div>';
 function sessionFor(g){
   if(!g.practice)return councilLoadStore().sessions.find(s=>s.id===g.session);
   const players=g.roster.map((p,i)=>({...p,profileId:'demo-'+i}));
   return {players,forecasts:g.calls.map(([label,name])=>({faction:players.find(p=>p.name===name)?.faction})),status:'drafted'};
 }
 function result(g,f){
   const s=sessionFor(g);
   if(!s)throw Error('No draft record on this device. Return to the Chamber.');
   if(g.teams)return Protocol.complete(g,f,s);
   const winner=s.players.find(p=>p.faction===g.roster[f.winner].faction);
   if(!winner)throw Error('Review the draft roster before recording a winner.');
   const chamberResults={betrayal:f.betrayal,disaster:f.disaster};
   if(g.practice){
     const previous=s.players.find(p=>p.name===g.holder);
     return {...s,status:'complete',winnerId:winner.profileId,winnerName:winner.name,winnerVp:g.vp[f.winner],
      chamberResults,bananaAtStake:!!previous,bananaHolderBeforeId:previous?.profileId};
   }
   if(s.status==='complete'){
     if(s.winnerId!==winner.profileId)throw Error('This game already has a different winner. Check the Archives.');
     return s;
   }
   return councilCompleteSession(s.id,{winnerId:winner.profileId,vp:g.vp[f.winner],note:s.note,chamberResults,localOnly:true});
 }
 function open(g,bridge){
   const root=document.createElement('dialog');root.id='reckoning';root.setAttribute('aria-label','The Galactic Reckoning');
   document.body.append(root);root.showModal();
   const find=s=>root.querySelector(s),on=(name,fn)=>{const b=find('#rk-'+name);if(b)b.onclick=fn};
   const label=(g.practice?'Rehearsal':'Council')+' · Table '+g.room.slice(-5).toUpperCase();
   let busy=false,monitor,clock,stage=null,sample=false,ticket=0,seconds=0;
   const save=()=>bridge.persist();
   function leave(s){
     ++ticket;clearInterval(monitor);clearInterval(clock);stage?.stop();root.close();root.remove();bridge.back(s);
   }
   root.oncancel=e=>{e.preventDefault();if(stage)stage.pause();else if(!busy&&!g.finish)leave()};
   const error=msg=>{if(find('#rk-error'))find('#rk-error').textContent=msg};
   function sheet(revise=false){
     busy=false;
     if(revise){stage?.stop();stage=null}
     const teams=g.teams?.map((t,i)=>'<option value="'+i+'">'+esc(t.name)+'</option>').join('');
     const seats=g.roster.map((p,i)=>'<option value="'+i+'">'+esc(p.name)+'</option>').join('');
     const aired=g.log.filter(e=>e.status==='aired'),waiting=g.log.filter(e=>['pending','queued'].includes(e.status)).length;
     const field=(id,title)=>'<label>'+title+'<select id="rk-'+id+'"><option value="">Unknown · skip</option><option value="none">Nobody</option>'+seats+'</select></label>';
     root.innerHTML='<div class="rk-wrap"><div class="rk-book"><small>'+label+' · Final scores</small><h1>The Galactic Reckoning</h1>'+
       '<p>Only aired reports qualify for awards. Confirm events separately to count them in the season.</p>'+
       '<div class="rk-scores">'+g.roster.map((p,i)=>'<label>'+esc(p.name)+'<input aria-label="'+esc(p.name)+' final VP" type="number" min="0" max="30" step="1" required value="'+g.vp[i]+'"> VP</label>').join('')+'</div>'+
       '<div class="rk-fields"><label>Winner<select id="rk-winner"><option value="">Select winner</option>'+(teams||seats)+'</select></label>'+field('betrayal','First betrayal')+field('disaster','Biggest disaster')+'</div>'+
       (aired.length?'<details><summary>Confirm events for Archives · '+aired.length+' aired</summary>'+aired.map((e,i)=>'<label style="display:block"><input type="checkbox" data-confirm="'+i+'" '+(e.confirmed?'checked':'')+'> Round '+e.round+' · '+esc(CouncilIncidents.classify(e,g).claim)+'</label>').join('')+'</details>':'')+
       '<p>'+aired.length+' aired · '+waiting+' waiting. Opening the ballot ends reporting. '+(g.practice?'Rehearsal results are discarded.':'The preview saves this result in this browser only.')+'</p>'+
       '<p id="rk-error" role="alert"></p><nav>'+action('back','Back to table')+(g.practice&&!g.log.length?action('sample','Load sample game'):'')+action('skip','Skip voting')+action('open','Open phone voting ›',true)+'</nav></div></div>';
     if(revise){
       find('#rk-open').dataset.revise='1';find('#rk-open').textContent='Apply correction';
       find('#rk-skip').remove();find('#rk-sample')?.remove();
       find('#rk-back').textContent='Cancel correction';
       find('.rk-book h1').textContent='Correct result';
       find('.rk-book details')?.remove();
       find('.rk-fields + p').textContent='The ballot and all votes stay sealed.';
       find('#rk-betrayal').parentElement.hidden=true;
       find('#rk-disaster').parentElement.hidden=true;
     }
     const first=aired.find(e=>e.kind===0);
     if(first)find('#rk-betrayal').value=first.seat;
     root.querySelectorAll('[data-confirm]').forEach(el=>el.onchange=()=>{aired[+el.dataset.confirm].confirmed=el.checked;save()});
     const inputs=Array.from(root.querySelectorAll('input[type=number]'));
     const tracker=document.createElement('div');
     if(g.teams)find('.rk-scores').after(tracker);
     function leader(){
       const points=inputs.map(el=>el.valueAsNumber),leaders=g.teams?Alliance.leaders(g.teams,points):A.winners(points);
       if(g.teams)tracker.innerHTML=Alliance.tracker(g.teams,points,g.roster);
       find('#rk-winner').value=leaders.length===1?leaders[0]:'';
     }
     leader();inputs.forEach(el=>el.oninput=leader);
     if(revise)find('#rk-winner').value=g.finish.winner;
     on('back',()=>revise?ready():leave());
     on('sample',()=>{
       sample=true;
       inputs.forEach((el,i)=>el.value=[9,10,6,7,8,5,8,6][i]);
       if(g.teams)g.teams[0].seats.forEach((j,k)=>inputs[j].value=k?10:14);
       leader();find('#rk-betrayal').value='1';find('#rk-disaster').value='0';
       find('#rk-sample').disabled=true;
       find('.rk-fields + p').textContent='Rehearsal only · The sample is discarded after the ceremony.';
       error('Sample game loaded · 7 hours 12 minutes · 6 fictional reports. Phone votes are still real.');
     });
     async function begin(skip,confirmedOnPhone=false){
       if(busy)return;
       const points=inputs.map(i=>i.valueAsNumber),winner=find('#rk-winner').value;
       if(!inputs.every(i=>i.reportValidity()))return;
       if(winner==='')return error('Choose the winner, including any tiebreak.');
       const d=g.teams&&Alliance.decision(g.teams,points,winner);
       if(d?.error)return error(d.error);
       if(d&&!confirmedOnPhone&&!confirm(Protocol.message(d,points,g.roster)))return;
       if(!g.teams&&points[+winner]<Math.max(...points)&&!confirmedOnPhone&&!confirm('The selected winner has fewer points than the leader. Confirm this result?'))return;
       if(revise){
         try{
           const f={...g.finish,winner:+winner,override:d.house};
           if(f.saved&&!g.practice){
             const s=sessionFor(g);
             if(s.winningTeam!==g.finish.winner||s.live.vp.some((v,i)=>v!==g.vp[i]))throw Error('Result changed. Check the Archives.');
             Protocol.save(s,Alliance.record(s,s.teams,points,winner,d.house,Date.now()));
           }
           g.finish=f;g.vp=points;save();ready();
         }catch(e){error(e.message)}
         return;
       }
       if(!skip&&!g.form)return error('Phone reporting is still connecting. Try again in a moment.');
       if(!sessionFor(g))return error('Draft record unavailable on this device.');
       const actual=id=>{const v=find('#rk-'+id).value;return v===''||v==='none'?v:g.roster[+v].faction};
       busy=true;error(skip?'Preparing the ceremony…':'Opening voting…');
       root.querySelectorAll('button,input,select').forEach(b=>b.disabled=true);
       const f={winner:+winner,...(d?{override:d.house}:{}),disaster:actual('disaster'),betrayal:actual('betrayal'),time:Date.now(),turnout:0,counts:[],skip};
       try{
         const data=skip?null:await bridge.request('openVote');
         if(data&&!data.ballot)throw Error();
         if(data)bridge.intake(data);
         if(sample&&g.practice){
           g.started=f.time-432*60000;g.round=6;
           g.ticks=[];
           [0,5,1,2,3,6].forEach((kind,i)=>{
             const at=g.started+(i*67+27)*60000;
             const e={kind,seat:[1,1,0,2,3,4][i]%g.roster.length,other:i===0?2%g.roster.length:null,round:i+1,status:'aired',confirmed:true,at,number:g.after+i+1,note:'Rehearsal sample'};
             e.line=CouncilIncidents.classify(e,g).line;g.log.push(e);
             g.ticks.push({at,round:i+1,vp:points.map((v,j)=>Math.max(0,v-7+i+(i===4&&j===0?2:0)))});
           });
         }
         g.vp=points;g.finish=f;save();busy=false;
         if(skip){
           if(g.form)bridge.request('close').catch(()=>{});
           ready();
         }else vote(data);
       }catch{
         busy=false;root.querySelectorAll('button,input,select').forEach(b=>b.disabled=false);
         error('Could not confirm the ballot. Retry to reconnect to the same vote.');
       }
     }
     on('open',()=>begin(false));on('skip',()=>begin(true));
     for(const key of revise?['open']:['open','skip'])find('#rk-'+key).beginFromHost=approved=>begin(key==='skip',approved);
   }
   function vote(initial){
     const f=g.finish,link=g.form+'#'+g.room;
     root.innerHTML='<div class="rk-wrap"><div class="rk-vote"><div><small>'+label+' · Secret ballot</small><h1>The floor is yours</h1>'+
      '<p>Open the reporting page or scan again. Choose your seat and vote. Your choices stay off the TV.</p>'+
      '<div class="rk-tally"><strong id="rk-time">…</strong><div><small>Ballots sealed</small><h2 id="rk-count">…</h2></div></div>'+
      '<div class="rk-track"><i></i></div><p id="rk-error" role="status"></p>'+
      '<nav>'+action('extend','+30 seconds')+action('seal','Close voting ›',true)+'</nav></div>'+
      '<aside>'+CouncilQR(link)+'<a target="_blank" rel="noreferrer">Open ballot ↗</a></aside></div></div>';
     find('a').href=link;find('svg').setAttribute('aria-label','Scan to vote');
     const countdown=()=>{const n=Math.max(0,Math.ceil((seconds-Date.now())/1000));find('#rk-time').textContent=n+'s'};
     function update(data){
       if(!data.ballot)return;
       f.turnout=data.turnout;seconds=Date.now()+data.ballot.remaining*1000;
       if(data.ballot.locked){
         f.counts=data.counts;f.locked=true;save();ready();return;
       }
       countdown();find('#rk-count').textContent=data.turnout+' / '+g.roster.length;
       find('.rk-track i').style.width=(100*data.turnout/g.roster.length)+'%';
       error(!data.ballot.remaining?'Time’s up. Add time or close voting.':data.turnout===g.roster.length?'Everyone has voted. Close voting to reveal the awards.':'Voting is open · No self-votes');
     }
     async function poll(op){
       if(busy&&op==='read')return;
       const id=++ticket;
       if(op!=='read'){busy=true;root.querySelectorAll('button').forEach(b=>b.disabled=true)}
       try{
         const data=await bridge.request(op);
         if(ticket===id){bridge.intake(data);update(data)}
       }catch(e){
         if(ticket!==id)return;
         if(e.message==='closed'){
           clearInterval(monitor);clearInterval(clock);
           error('Room expired. Votes are unavailable. Continue with aired incidents only.');
           find('nav').innerHTML=action('skip','Continue without votes',true);
           on('skip',()=>{f.skip=true;f.turnout=0;save();ready()});
         }else error('Trying to reconnect. Your votes stay sealed.');
       }finally{
         if(ticket===id&&busy){busy=false;root.querySelectorAll('button').forEach(b=>b.disabled=false)}
       }
     }
     on('extend',()=>poll('extend'));
     // The paired controller confirms early closure on the phone.
     find('#rk-seal').sealFromHost=()=>poll('seal');
     on('seal',()=>{if(f.turnout<g.roster.length&&seconds>Date.now()&&!confirm('Close now? Missing players will lose their vote.'))return;poll('seal')});
     monitor=setInterval(()=>poll('read'),2200);clock=setInterval(countdown,400);
     if(initial)update(initial);else poll('read');
   }
   function ready(){
     clearInterval(monitor);clearInterval(clock);++ticket;busy=false;
     const f=g.finish;
     root.innerHTML='<div class="rk-wrap"><div class="rk-ready">'+icon(8)+'<small>'+label+' · '+(f.skip?'No ballot':f.turnout+(f.turnout===1?' ballot sealed':' ballots sealed'))+'</small>'+
       '<div class="rk-winner-banner"><small>Victor of the galaxy</small><h1>'+esc(g.teams?.[f.winner]?.name||g.roster[f.winner].name)+'</h1><p>'+(g.teams?esc(Alliance.score(g.teams[f.winner],g.vp,g.roster)):esc(g.roster[f.winner].faction)+' · '+g.vp[f.winner]+' VP')+' · '+A.honours(g,f).length+' awards</p></div>'+
       '<p>'+(g.practice?'Practice only. Nothing goes on your permanent record.':'Starting the ceremony records the winner and awards in Galactic Archives.')+'</p>'+
       '<p id="rk-error" role="alert"></p><nav>'+action('return','Exit ceremony')+(g.teams?action('correct','Correct result'):'')+action('play',f.saved?'Replay ceremony':'Start ceremony ›',true)+'</nav></div></div>';
     on('correct',()=>sheet(true));
     on('return',()=>{
       if(!f.saved&&!confirm('Exit without recording a winner? The table will close and this ballot will be discarded.'))return;
       bridge.request('close').catch(()=>{});
       leave(f.saved?result(g,f):{abandoned:true});
     });
     on('play',()=>{
       if(busy)return;
       busy=true;
       try{
         const s=result(g,f);
         if(!s)throw Error('Could not record the result.');
         const show=A.build(g,f,s);
         if(g.teams)show.correct=()=>sheet(true);
         f.saved=true;g.honours=show.awards;save();
         try{if(!g.teams)show.chronicles=window.GalacticChronicles?.endgame(g,s)}catch{ /* The ceremony can run offline. */ }
         bridge.request('close').catch(()=>{});
         stage=ReckoningShow.play(root,g,show,()=>leave(s));
       }catch(e){busy=false;error(e.message)}
     });
   }
   if(!g.finish)sheet();
   else if(g.finish.skip||g.finish.locked)ready();
   else vote();
 }
 return {open,icon};
})();
