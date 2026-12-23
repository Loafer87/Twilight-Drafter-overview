// Setup is deliberately indexed by original seat. Only the final presentation
// translates the pairs into pick order (including demotions and appeals).
window.AllianceSetup=(()=>{
 const A=Alliance,esc=A.esc,mode=$('#ap-mode'),box=$('#ap-form'),key='ti4-alliance-draft-v1';
 let teams=[],portraits={},pending=0,enabled=false;
 const names=()=>Array.from({length:state.players},(_,i)=>$('#names [data-name="'+i+'"]')?.value.trim()||'Player '+(i+1));
 const ids=()=>{
   const store=councilLoadStore();
   return names().map(n=>councilFindProfile(store,n)?.id||councilNormalizeName(n));
 };
 function pairs(n){
   return Array.from({length:n/2},(_,i)=>({name:teams[i]?.name||['Vanguard','Eclipse','Sovereign','Tempest'][i],
      color:teams[i]?.color||A.palette[i],logo:teams[i]?.logo||'',seats:[2*i,2*i+1]}));
 }
 function validate(){
   if(!enabled)return '';
   return pending?'Wait for the artwork to finish loading.':A.error(teams,state.players,ids());
 }
 function status(){
   if(!enabled)return;
   const error=validate();
   $('#ap-status').textContent=error||'All teams ready · Individual draft · Win at 14 / 10';
   $('#ap-status').classList.toggle('ap-warn',!!error);
 }
 function display(){
   box.hidden=!enabled;
   $('#hm-share').hidden=enabled;
   $('#ap-mode').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(enabled===!!i)));
   if(!enabled)return;
   const n=state.players,people=names();
   if(!A.sizes.includes(n)){
     box.innerHTML='<p id="ap-status" role="status"></p><div class="ap-actions">'+A.sizes.map(c=>'<button data-size="'+c+'">'+c+' players</button>').join('')+'</div>';status();return;
   }
   if(teams.length!==n/2)teams=pairs(n);
   box.innerHTML='<div class="ap-actions"><strong>Alliance command</strong><button data-action="shuffle">Shuffle teams</button><button data-action="preview">Preview face-off</button>'+(n>4?'<button data-action="versus">4-player VS demo</button>':'')+'<button data-action="rehearse">Rehearse alliance game</button><button data-action="rules">Rules</button></div>'+
   '<div class="ap-formation">'+teams.map((t,i)=>`<section style="--team:${A.colour(t.color)}">
     <div class="ap-identity"><input aria-label="Alliance ${i+1} colour" type="color" data-color="${i}" value="${A.colour(t.color)}">
     <input aria-label="Alliance ${i+1} name" maxlength="32" data-team="${i}" value="${esc(t.name)}"></div>
     ${t.seats.map((idx,j)=>`<div class="ap-slot"><select aria-label="Alliance ${i+1} member ${j+1}" data-seat="${2*i+j}">
       ${people.map((name,k)=>'<option value="'+k+'" '+(idx===k?'selected':'')+'>'+esc(name)+'</option>').join('')}</select>
       ${upload('portrait',idx,portraits[idx],people[idx])}</div>`).join('')}
     ${upload('logo',i,t.logo,'team '+(i+1))}</section>`).join('')+'</div>'+
     '<p id="ap-status" role="status"></p><small>Choosing a player swaps seats. Photos and logos stay in this browser. Rehearsals use example factions.</small>';
   status();
 }
 function upload(type,id,url,label){
   return '<label class="ap-upload">'+(url?'<img src="'+esc(url)+'" alt="">':'+ ')+(type==='logo'?'Logo':'Photo')+
    '<input type="file" accept="image/jpeg,image/webp,image/png" data-upload="'+type+'" data-id="'+id+'" aria-label="Upload '+type+' for '+esc(label)+'"></label>'+
    (url?'<button aria-label="Remove '+type+' for '+esc(label)+'" data-remove="'+type+'" data-id="'+id+'">×</button>':'');
 }
 async function compress(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12e6)throw Error();
   const img=await createImageBitmap(file),n=Math.min(img.width,img.height),cv=document.createElement('canvas');
   cv.width=cv.height=224;
   cv.getContext('2d').drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,224,224);
   img.close();
   const url=cv.toDataURL('image/webp',.75);
   if(url.length>68000)throw Error();
   return url;
 }
 function art(kind,i,url){if(kind==='logo')teams[i].logo=url;else portraits[i]=url}
 box.oninput=e=>{
   const {team,color}=e.target.dataset;
   if(team!=null)teams[team].name=e.target.value;
   if(color!=null){teams[color].color=e.target.value;e.target.closest('section').style.setProperty('--team',e.target.value)}
   status();
 };
 box.onchange=async e=>{
   const {seat,upload,id}=e.target.dataset;
   if(seat!=null){
     const next=+e.target.value,old=teams.flatMap(t=>t.seats)[seat];
     for(const team of teams)team.seats=team.seats.map(i=>i===next?old:i===old?next:i);
     display();
   }
   if(upload&&e.target.files[0]){
     pending++;status();
     try{art(upload,+id,await compress(e.target.files[0]))}catch{toast('Choose a smaller JPG, PNG or WebP image.')}
     finally{pending--;display()}
   }
 };
 box.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   const {action,remove,size,id}=b.dataset;
   if(size){state.players=+size;updateCounts();display();return}
   if(remove){art(remove,+id,'');display();return}
   if(action==='rules')return Protocol.rules();
   if(action==='shuffle'){
     const order=shuffle(names().map((_,i)=>i),rngFrom(newSeed()));
     teams.forEach((team,i)=>team.seats=order.slice(i*2,i*2+2));display();return;
   }
   if(!action||!lock())return;
   if(action==='preview'||action==='versus'){
     const pool=shuffle(expFactions(),rngFrom(state.seed+'|faceoff'));
     if(pool.length<state.players)return toast('Enable enough factions to preview the table.');
     // The VS demo uses the first two configured pairs without changing the table.
     const preview=action==='versus'?state.alliance.teams.slice(0,2):state.alliance.teams;
     Protocol.reveal(preview,names().map((name,i)=>({name,faction:pool[i].name,photo:portraits[i]})),{practice:true,exit:'Return to setup'});
   }
   if(action==='rehearse')$('#cc-demo').click();
 };
 function lock(){
   if(!enabled){delete state.alliance;return true}
   if(validate()){display();box.scrollIntoView({block:'center'});toast(validate());return false}
   state.alliance={teams:teams.map(t=>({...t,name:t.name.trim(),seats:t.seats.slice()})),portraits:{...portraits}};
   return true;
 }
 function saveForm(){
   try{sessionStorage.setItem('ti4-alliance-form',JSON.stringify({teams,portraits,players:state.players,names:names(),enabled}))}catch{}
 }
 mode.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   enabled=b.dataset.mode==='alliance';delete state.alliance;
   if(enabled&&!A.sizes.includes(state.players))state.players=A.sizes.find(n=>n>=state.players),updateCounts();
   display();saveForm();
 };
 new MutationObserver(()=>{if(state.phase==='setup')display()}).observe($('#names'),{childList:true});
 $('#names').addEventListener('input',e=>{
   if(!enabled)return;
   const i=e.target.dataset.name;
   if(i!=null){delete portraits[i];display()}
 });
 window.addEventListener('pagehide',()=>{if(enabled)saveForm()});
 function checkpoint(locked=false){
   if((!state.alliance&&!window.PlayerTerminals?.enabled())||state.rehearsing||!state.councilSessionId)return;
   const data={};
   for(const k of ['players','perPlayer','names','seed','speakerOrder','assignments','current','factionDeck','picks','safetyNet','councilSessionId','alliance'])data[k]=state[k];
   if(locked)data.current=state.picks.length;
   data.exp=[...state.exp];data.mulligan=CouncilMulligan.snapshot();
   try{sessionStorage.setItem(key,JSON.stringify(data))}catch{toast('Draft recovery unavailable. Keep this tab open.')}
 }
 function clear(){try{sessionStorage.removeItem(key);$('#ap-resume').hidden=true}catch{}}
 function restoreForm(){
   try{
     const form=JSON.parse(sessionStorage.getItem('ti4-alliance-form'));
     if(form?.enabled&&A.sizes.includes(form.players)&&!/[?&](players|names|seed)=/.test(location.search)){
       enabled=true;teams=form.teams;portraits=form.portraits;
       state.players=form.players;state.names=form.names.map((n,i)=>n==='Player '+(i+1)?'':n);
       updateCounts();
     }
     const saved=JSON.parse(sessionStorage.getItem(key));
     if(saved&&(!saved.alliance||!A.error(saved.alliance.teams,saved.players))&&councilLoadStore().sessions.some(s=>s.id===saved.councilSessionId&&s.status==='drafted')){
       const btn=$('#ap-resume');btn.hidden=false;
       if(!saved.alliance)btn.textContent='Resume phone draft ›';
       btn.onclick=()=>{
         const {mulligan,exp,...draft}=saved;
         if(!councilLoadStore().sessions.some(s=>s.id===saved.councilSessionId&&s.status==='drafted')){
           clear();toast('This game has already ended or moved. Check the Archives.');return;
         }
         Object.assign(state,draft,{exp:new Set(exp),phase:'pick',selected:null});
         enabled=!!state.alliance;if(enabled){teams=state.alliance.teams;portraits=state.alliance.portraits}
         setSeed(state.seed);CouncilPersonality.start();CouncilMulligan.restore(mulligan);window.PlayerTerminals?.follow();
         $('#setupScreen').hidden=true;$('#stageScreen').hidden=false;document.body.classList.add('drafting');
         if(state.current>=state.players)CouncilChamber.show(CouncilChamber.plan());else renderPick();
       };
     }
   }catch{}
   display();
 }
 restoreForm();
 if(!enabled&&new URLSearchParams(location.search).get('alliance')==='1')mode.querySelector('[data-mode=alliance]').click();
 return {lock,checkpoint,clear,active:()=>enabled};
})();
