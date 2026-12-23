// The host remains the only draft engine. Wire seats are original player indexes.
window.PlayerTerminals=(()=>{
 const endpoint='https://dwngxrdmpbknjzzphkjd.supabase.co/functions/v1/council-terminals-v1';
 const cacheKey='council-terminal-host-v1',esc=Alliance.esc;
 const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),v=>v.toString(16).padStart(2,'0')).join('');
 let room=null,live=null,ruling=null,stamp='',turn='',busy=false;
 const panel=$('#pt-lobby'),launch=$('#pt-launch');
 const pickAllowed=()=>!panel.open&&$('#setupView').classList.contains('active')&&!$('.gx-confirm[open],#modal.open,#councilImpatience.open,dialog[open]:not(#galaxy)');
 function card(f){
   return f?{id:f.id,name:f.name,pic:f.portrait?.url,art:f.art,tag:f.tag,blurb:f.blurb,color:f.color,cmd:AllianceIntel.card(f)}:null;
 }
 function board(){
   const h=room,a=state.assignments[state.current],ready=h.started&&!h.sleep;
   const s={phase:ready?'waiting':'lobby',practice:h.practice,actions:[],players:h.names.map((name,i)=>({
     name,team:h.teams?.find(t=>t.seats.includes(i))?.name,faction:ready?card(state.picks.find(p=>p.playerIdx===i)?.faction):null
   }))};
   if(live){
     s.phase='live';
     // Live scores and team indexes are in final pick order. Phone seats never move.
     s.order=h.order;
     live.roster.forEach((p,i)=>{
       s.players[h.order[i]]={name:p.name,vp:live.vp[i],team:live.teams&&Alliance.teamAt(live.teams,i)?.name,faction:card(factions.find(f=>f.name===p.faction))};
     });
     if(live.form)s.link=live.form+'#'+live.room;
   }else if(ready){
     s.order=state.assignments.map(x=>x.playerIdx);
     if(state.phase==='final')s.phase='chamber';
     else if(ruling?.el.classList.contains('open')){
       s.active=ruling.seat;s.phase='ruling';s.ruling=ruling.text;
       if(!ruling.button.disabled&&!panel.open)s.actions.push('accept');
     }else if(state.phase==='pick'&&a&&!window.__councilMulliganPauseImpatience){
       const cinema=$('#galaxy[open]'),ok=pickAllowed(),rules=CouncilMulligan.snapshot();
       const second=rules.used.includes(String(a.playerIdx));
       s.active=a.playerIdx;s.classic=rules.rules.mode==='classic';
       s.appeal=second?'Appeal the ruling':'Collins Mulligan';
       s.warning=second?'A second appeal triggers the assassination protocol. The Council will assign your faction.':
         s.classic?'Spend your Mulligan on this choice? '+(rules.rules.dropOrder?'You may drop in order. ':'')+(rules.rules.dropFaction?'You may lose an option.':''):
         'Surrender this entire hand and spin the '+rules.rules.mode+' wheel? Penalties can change your turn or assign your faction.';
       if(a.chosen&&cinema){
         const next=cinema.querySelector('[data-next]'),appeal=cinema.querySelector('[data-appeal]');
         s.phase='reveal';s.hand=[card(a.chosen)];s.next=next.textContent;
         if(ok&&!next.disabled)s.actions.push('next');
         if(ok&&appeal&&!appeal.hidden&&!appeal.disabled&&!a.tribunal?.forced)s.actions.push('mulligan');
       }else if(!a.chosen&&a.options.length&&ok&&!cinema&&!$('#stageScreen').inert&&
         (!councilImpatience||Date.now()-councilImpatience.startedAt<COUNCIL_AUTOPICK_SECONDS*1000)){
         s.phase='pick';s.hand=a.options.map(card);s.actions.push('lock');
         if(!a.tribunal?.forced)s.actions.push('mulligan');
         if(councilImpatience)s.left=Math.max(0,COUNCIL_AUTOPICK_SECONDS-Math.floor((Date.now()-councilImpatience.startedAt)/1000));
       }
     }
   }
   const next=JSON.stringify([s.phase,s.active,s.actions,s.hand?.map(f=>f.id),s.appeal,state.current]);
   if(stamp!==next){turn=hex(12);stamp=next}
   s.turn=turn;return s;
 }
 function perform(c){
   const s=board();
   if(!c||s.turn!==c.turn||s.active!==c.seat||!s.actions.includes(c.action))return false;
   if(c.action==='next')$('#galaxy[open] [data-next]').click();
   else if(c.action==='accept')ruling.button.click();
   else{
     const f=s.hand.find(x=>x.id===c.faction);if(!f)return false;
     const b=s.phase==='reveal'?$('#galaxy[open] [data-appeal]'):$('#undoBtn');
     if(c.action==='mulligan'&&!b?.fromTerminal)return false;
     if(s.phase==='pick')selectFaction(f.name);
     if(c.action==='lock')confirmSelection();
     else b.fromTerminal();
   }
   stamp='';return true;
 }
 async function post(url,body){
   const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8500)});
   const d=await r.json();if(!r.ok||d.error)throw Error(d.error||'offline');return d
 }
 const call=(h,op,data={})=>post(endpoint,{op,token:h.token,code:h.code,...data});
 const closeParent=h=>post('/api/council-live',{op:'close',host:h.token,room:h.parent}).catch(()=>{});
 function save(){
   if(!room)return;
   const {parent,token,code,form,names,teams,practice,started,session}=room;
   try{sessionStorage.setItem(cacheKey,JSON.stringify({parent,token,code,form,names,teams,practice,started,session,order:room.order,live:live?.room}))}catch{}
 }
 function stop(close=true){
   const old=room;if(!old)return;
   clearTimeout(old.timer);room=live=ruling=null;stamp='';
   try{sessionStorage.removeItem(cacheKey)}catch{}
   if(close)closeParent(old);
   if(panel.open)panel.close();
   $('#pt-manage')?.remove();$('#pt-live')?.remove();launch.disabled=false;
 }
 function draw(h){
   const claims=h.claims||{},joined=Object.values(claims).filter(c=>c.approved).length;
   const waiting=Object.keys(claims).length-joined;
   const label=h.offline?'Phones · Reconnecting':waiting?'Phones · '+waiting+' waiting':'Phones · '+joined+'/'+h.names.length;
   for(const b of [$('#pt-manage'),$('#pt-live')])if(b)b.textContent=label;
   if(!panel.open)return;
   $('#pt-status').textContent=h.offline?'Reconnecting · TV controls still work':joined+' of '+h.names.length+' paired · Match each code before approving';
   const html=h.names.map((name,i)=>{
     const c=claims[i];
     return '<div><b>'+esc(name)+'</b>'+(c?
       (c.approved?'<span>Paired</span>':'<strong>'+esc(c.pin)+'</strong><button data-choice="approve" data-i="'+i+'" data-request="'+esc(c.request)+'">Approve</button>')+
       '<button data-choice="release" data-i="'+i+'" data-request="'+esc(c.request)+'">'+(c.approved?'Release':'Decline')+'</button>':'<small>Unclaimed</small>')+'</div>';
   }).join('');
   if(h.html!==html||!$('#pt-seats').childElementCount){h.html=html;$('#pt-seats').innerHTML=html}
 }
 function manage(){
   if(!room)return;
   $('#pt-start').hidden=$('#pt-practice').hidden=room.started;
   $('#pt-back').textContent=room.started?'Return to table':'Cancel';
   $('#pt-stop').hidden=!room.started;
   panel.showModal();draw(room);
 }
 function attach(){
   if(!room)return;
   const head=$('.gx-table header>div')||$('#cc-galaxy')?.parentElement;
   if(head&&!$('#pt-manage')){
     const b=document.createElement('button');b.id='pt-manage';b.onclick=manage;head.prepend(b);draw(room)
   }
 }
 function heartbeat(h){
   let sent='',ack={},lastId='',lastTime=0;
   async function tick(){
     if(room!==h)return;
     let delay=live?3500:1100;
     try{
       const s=board(),json=JSON.stringify(s);
       const data=await call(h,'tick',{...ack,...(json===sent?{}:{screen:s})});
       if(room!==h)return;
       h.claims=data.claims;h.offline=false;sent=json;ack={};draw(h);
       const c=data.pending;
       if(c&&c.id!==lastId){
         lastId=c.id;ack={ack:c.id,ok:false};
         if(h.claims[c.seat]?.approved&&!h.editing)ack.ok=perform(c);
         delay=60;
       }
       if(!live&&s.phase==='pick')delay=720;
       if(ack.ack)delay=60;
       if(Date.now()-lastTime>12000){sent='';lastTime=Date.now()}
     }catch(err){
       if(room!==h)return;
       if(err.message==='closed'){stop(false);toast('Phone room closed. Continue on the TV.');return}
       h.offline=true;draw(h);delay=2600;
     }
     if(room===h)h.timer=setTimeout(tick,delay);
   }
   tick();
 }
 async function create(){
   if(busy||room||state.phase!=='setup')return;
   syncLaunchSetup();if(!validateStart())return;
   const names=Array.from({length:state.players},(_,i)=>playerName(i));
   if(new Set(names.map(councilNormalizeName)).size!==names.length)return toast('Give each delegate a distinct name first.');
   const h={names,teams:state.alliance&&Protocol.strip(state.alliance.teams),parent:hex(16),token:hex(32),code:hex(16)};
   busy=launch.disabled=true;launch.textContent='Opening room…';
   try{
     const d=await post('/api/council-live',{op:'create',terminal:true,room:h.parent,host:h.token,practice:true,roster:names.map(name=>({name,faction:''}))});
     if(!d.terminal)throw Error('setup');
     h.form=d.terminal;
     const result=await call(h,'open',{room:h.parent});h.claims=result.claims;
     if(state.phase!=='setup'||state.players!==names.length||names.some((n,i)=>playerName(i)!==n))throw Error('changed');
     room=h;prepare(h);manage();heartbeat(h);
   }catch(e){
     room=null;closeParent(h);toast(e.message==='changed'?'Roster changed. Open the lobby again.':'Phone connection unavailable. Retry or use the TV.');
   }finally{launch.textContent='Phone draft';busy=launch.disabled=false}
 }
 function prepare(h){
   const url=h.form+'#'+h.code;
   $('#pt-qr').innerHTML=CouncilQR(url).replace('Scan to report an incident','Scan to draft on your phone');
   $('#pt-open').href=url;$('#pt-copy').onclick=()=>copyText(url,'Player link copied');
 }
 function start(practice){
   const h=room;if(!h||h.started)return;
   h.started=true;h.practice=practice;panel.close();
   if(practice)$('#gx-picks').click();else $('#launchBtn').click();
   if(state.phase==='setup'){stop();return}
   h.session=state.councilSessionId;save();
 }
 function follow(g){
   if(!room){
     try{
       const h=JSON.parse(sessionStorage.getItem(cacheKey));
       if(!h||!h.started||!(g?h.live===g.room:!h.live&&h.session&&h.session===state.councilSessionId))return;
       room=h;prepare(h);if(g)live=g;heartbeat(h)
     }catch{return}
   }
   if(!g)return;
   room.order??=state.picks.map(p=>p.playerIdx);
   live=g;save();const b=document.createElement('button');
   b.id='pt-live';b.onclick=manage;$('#lc-pair').before(b);draw(room);
 }
 $('#pt-seats').onclick=async e=>{
   const b=e.target.closest('[data-choice]'),h=room;
   if(!b||!h||h.editing)return;
   const {choice,request,i}=b.dataset;
   if(choice==='release'&&h.claims[i]?.approved&&!confirm('Release '+h.names[i]+' from this phone?'))return;
   h.editing=true;b.disabled=true;
   try{
     const d=await call(h,choice,{request,seat:+i});
     if(h===room){h.claims=d.claims;draw(h)}
   }catch{if(h===room)$('#pt-status').textContent='Pairing changed or disconnected. Try again.'}
   finally{b.disabled=false;h.editing=false}
 };
 launch.onclick=create;
 $('#pt-start').onclick=()=>start(false);
 $('#pt-practice').onclick=()=>start(true);
 $('#pt-stop').onclick=()=>{if(confirm('Disconnect all player phones? The TV will continue.'))stop()};
 $('#pt-back').onclick=()=>panel.close();
 panel.onclose=()=>{if(room&&!room.started)stop()};
 return {stop,attach,follow,managing:()=>panel.open,enabled:()=>!!room,rule:(seat,el,button,text)=>{if(room)ruling={seat,el,button,text}}};
})();
