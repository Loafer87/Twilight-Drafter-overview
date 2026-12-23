(()=>{
 const root=document.querySelector('#crewArchive');if(!root)return;
 const C=CrewCloud,L=CrewLedger,esc=councilEscape,old=councilRenderArchive;
 const pages=['Dossiers','Rivalries','Hall of Fame','Record book','Vault','Game files','Host controls','Alliances'];
 const initials=n=>esc(n.slice(0,2).toUpperCase());
 const date=t=>new Date(t).toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'});
 const button=(id,title,cls='')=>'<button class="'+cls+'" data-action="'+id+'">'+title+'</button>';
 const wrap=(heading,html)=>'<section class="ca-block"><h3>'+heading+'</h3>'+html+'</section>';
 const info=t=>'<p class="ca-muted">'+t+'</p>';
 const stats=values=>'<div class="ca-stats">'+values.map(([name,value])=>'<div><b>'+esc(String(value))+'</b><small>'+name+'</small></div>').join('')+'</div>';
 let page=0,person='',partner='',demo=false,book,data,selected;
 const profileButton=(p,text=esc(p.name))=>button('p'+data.players.indexOf(p),text,'ca-name');
 const row=(left,right)=>'<div class="ca-row"><span>'+left+'</span><b>'+right+'</b></div>';
 const faction=p=>factions.find(f=>f.name===p.history[0]?.faction)||factions.find(f=>f.id===['base-0','base-3','te-3','base-6','pok-6','pok-3'][data.players.indexOf(p)%6]);
 const colour=p=>{const f=faction(p);return f?GalaxyProfiles.of(f).tint:'#e5bf6e'};
 function sample(){
   const profiles=['Joshua','Chris','Shane','Ashley','Kevin','Spencer'].map((displayName,i)=>({displayName,id:'example'+i}));
   const players=profiles.map((p,i)=>({profileId:p.id,name:p.displayName,speaker:i===0,faction:factions.find(f=>f.id===['base-0','base-3','pok-6','te-3','base-6','pok-3'][i])?.name||'Seat '+i}));
   const events=[];
   let holder=1;
   const sessions=[1,1,4,4,0,0].map((w,i)=>{
     const vp=players.map((p,j)=>j===w?10:4+(7*i+j)%6),prior=holder;holder=w;
     const scenes=[[0,1,2],[9,0,3],[10,3,0],[11,2,1],[5,1,null]];
     if(i===4)scenes.splice(3,0,[2,4,5]);
     const log=scenes.slice(i%5).concat(scenes.slice(0,i%5)).map(([kind,seat,other],j)=>({kind,seat,other,status:'aired',confirmed:true,round:j+1}));
     const id='trial'+i,startedAt=new Date(2026,5+i,14,12,4).getTime(),started=startedAt+24*60000;
     const ticks=Array.from({length:7},(_,r)=>({at:started+r*70*60000,round:Math.min(6,r+1),vp:vp.map((n,j)=>r===6?n:Math.max(0,Math.round(n*r/6)+(j===1&&r===4?2:0)))}));
     log.forEach((e,j)=>{
       e.at=started+(j*64+41)*60000;
       e.line=CouncilIncidents.classify(e,{roster:players,log:[]}).line;
     });
     players.forEach((p,j)=>events.push({sessionId:id,playerId:p.profileId,faction:p.faction,ts:startedAt+(j+1)*180000,pickNumber:j+1}));
     return {id,players,startedAt,completedAt:started+432*60000,
       status:'complete',winnerId:profiles[w].id,winnerName:profiles[w].displayName,winnerVp:10,bananaAtStake:true,
       bananaHolderBeforeId:profiles[prior].id,bananaHolderAfterId:profiles[w].id,
       live:{vp,roster:players,log,ticks,started,honours:[{title:'The People’s Villain',seats:[1],category:'Biggest asshole',icon:0},{title:'4D Chess',seats:[w],category:'Best play',icon:1}]}};
   });
   return {profiles,sessions,events,achievements:{},meta:{bananaHolderId:profiles[holder].id,bananaHolderName:profiles[holder].displayName}};
 }
 function rail(){
   return '<aside class="ca-rail"><small>Delegations · '+data.players.length+'</small>'+data.players.map((p,i)=>button('select'+i,
    '<i style="--c:'+colour(p)+'">'+initials(p.name)+'</i><span>'+esc(p.name)+(p.id===book.meta.bananaHolderId?' ✦':'')+'<small>'+p.wins+' W · '+p.games+' G</small></span>',p===selected?'chosen':'')).join('')+'</aside>';
 }
 function dossier(p){
   const f=faction(p),r=p.rival,target=r&&(r.a===p?r.b:r.a);
   const hero='<div class="ca-hero" style="--c:'+colour(p)+'">'+(f?.portrait?.url?'<img alt="" src="'+esc(f.portrait.url)+'" style="object-position:'+esc(f.portrait.position||'center')+'">':'')+
    '<div><small>'+(book.meta.bananaHolderId===p.id?'Golden Banana holder · ':'')+'Intelligence file</small><h2>'+esc(p.name)+'</h2><h4>'+esc(p.title)+'</h4><p>'+esc(p.assessment)+'</p>'+
    button('card','Save player card')+button('listen',councilVoiceEnabled?'Hear Council':'Voice off')+(demo?'':button('lore','Edit table lore'))+'</div></div>';
   const panels=wrap('Campaign record',[
     ['Average VP',p.avg],['Winning streak',p.streak],['Best faction',p.top?p.top[0]+' × '+p.top[1]:'—'],['Lowest score',p.low?p.low.faction+' · '+p.low.score+' VP':'—'],['Mulligans',p.appeals],['Banana defences',p.defences]
    ].map(([label,v])=>row(label,esc(String(v)))).join(''))+
    wrap('Diplomatic file',row('Primary rival',target?button('nemesis',esc(target.name),'ca-name'):'None yet')+row('Betrayals committed',p.kinds[0])+row('Times betrayed',p.burned)+row('Deals honoured',p.kinds[10])+row('Rescues',p.kinds[9])+row('Confirmed events',p.items.length));
   const history=p.history.slice(0,8).map(x=>row(date(x.date)+' · '+esc(x.faction||'Unknown faction'),(x.won?'Win':'Defeat')+(x.score!=null?' · '+x.score+' VP':''))).join('');
   return hero+stats([['Wins',p.wins],['Games',p.games],['Win rate',p.rate],['Awards',p.awards.length]])+'<div class="ca-duo">'+panels+'</div>'+
     wrap('Recent campaigns',history||info('Record a game result to start the file. Rehearsals never count.'))+
     (p.lore?.length?'<details><summary>Table lore</summary>'+councilDossierLore(book.profiles.find(x=>x.id===p.id)).map(t=>'<p>'+esc(t)+'</p>').join('')+'</details>':'');
 }
 function editLore(id){
   const profile=book.profiles.find(p=>p.id===id);
   if(!profile)return;
   const before=JSON.stringify(profile.lore||[]);
   const box=document.createElement('dialog');
   box.className='ca-lore-edit';
   box.setAttribute('aria-labelledby','ca-lore-title');
   box.innerHTML='<form><small>Galactic Archives · Table lore</small><h2 id="ca-lore-title">'+esc(profile.displayName)+'</h2>'+
     '<label>One nickname, habit or story per line. Delete a line to remove it.'+
     '<textarea rows="9" autofocus placeholder="Once traded away the winning point for a promise of peace."></textarea></label>'+
     '<p>The Council may send these notes to the AI and read them aloud. Only include stories the crew is happy to share.</p>'+
     '<p role="alert"></p><footer><button type="button">Cancel</button><button type="submit">Save lore</button></footer></form>';
   const input=box.querySelector('textarea');
   input.value=councilDossierLore(profile).join('\n');
   box.querySelector('button').onclick=()=>box.close();
   box.onclose=()=>box.remove();
   box.querySelector('form').onsubmit=e=>{
     e.preventDefault();
     if(!input.value.trim()&&profile.lore?.length&&!confirm('Clear all table lore for '+profile.displayName+'?'))return;
     const error=councilSaveTableLore(id,before,input.value);
     if(error){box.querySelector('[role=alert]').textContent=error;return}
     box.close();councilRenderArchive();toast('Table lore saved');
   };
   document.body.append(box);box.showModal();
   input.setSelectionRange(input.value.length,input.value.length);
 }
 function rivalries(p){
   const other=e=>e.a===p?e.b:e.a;
   let edge=p.relations.find(e=>other(e).id===partner)||p.rival||p.relations.find(e=>e.entries.length)||p.relations[0];
   let q=edge?other(edge):data.players.find(x=>x!==p);
   if(partner&&partner!==p.id&&data.byId.has(partner)){q=data.byId.get(partner);edge=p.relations.find(e=>other(e)===q)}
   const list=[p,...data.players.filter(x=>x!==p&&x!==q).slice(0,6),...(q?[q]:[])];
   const pos=list.map((x,i)=>i?{x:50+36*Math.sin(2*Math.PI*(i-1)/(list.length-1)),y:50-36*Math.cos(2*Math.PI*(i-1)/(list.length-1))}:{x:50,y:50});
   const lines=data.edges.map(e=>{
     const a=pos[list.indexOf(e.a)],b=pos[list.indexOf(e.b)];
     if(!a||!b)return '';
     return '<line x1="'+a.x+'" y1="'+a.y+'" x2="'+b.x+'" y2="'+b.y+'" stroke="'+e.colour+'" stroke-width="'+(e===edge?1.1:e.heat?.48:.22)+'" opacity="'+(e===edge?1:e.heat?.65:.24)+'"/>';
   }).join('');
   const map='<div class="ca-map"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="24"/>'+lines+'</svg>'+
    list.map((x,i)=>'<button style="left:'+pos[i].x+'%;top:'+pos[i].y+'%;--c:'+colour(x)+'" data-action="'+(i?'pair'+data.players.indexOf(x):'profile')+'" class="'+(x===p||x===q?'chosen':'')+'"><i>'+initials(x.name)+'</i><span>'+esc(x.name)+'</span></button>').join('')+'</div>';
   const items=(edge?.entries||[]).slice().reverse().map(x=>row(esc(x.a.name)+' → '+esc(x.b.name)+'<small>'+date(x.date)+' · R'+x.round+'</small>',esc(x.label))).join('');
   return '<div class="ca-orbit">'+map+'<section class="ca-pair"><small>Choose a connection</small><h2>'+esc(p.name)+(q?' & '+esc(q.name):'')+'</h2>'+
    '<select aria-label="Compare with">'+data.players.map((x,i)=>x===p?'':'<option value="'+i+'" '+(x===q?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select>'+
    '<h4 style="color:'+(edge?.colour||'#c1c8d2')+'">'+(edge?.title||'No shared games')+'</h4>'+
    stats([['Together',edge?.games.length||0],['Conflicts',edge?.opposed||0],['Alliances / aid',edge?.helped||0]])+
    (edge?row('Wins at shared tables',[p,q].map(x=>edge.games.filter(s=>s.winnerId===x.id).length).join(' – ')):'')+
    row((edge?.heat||0)<0?'Trust':'Rivalry',Math.abs(edge?.heat||0)+' / 100')+
    '<details><summary>How the Council scores this</summary>'+info('Only confirmed events in completed games count. Betrayal, extortion or revenge adds 30 hostility per game. An alliance, rescue or honoured deal subtracts 25. Each side counts once per game. Blood feud begins at 85. Trust grows below zero.')+'</details></section></div>'+
    wrap('The receipts',items||info('No confirmed events between these delegates. The host can verify aired reports in Game files.'));
 }
 function hall(){
   const current=book.meta.bananaHolderName||'Vacant throne',line=data.games.filter(s=>s.bananaAtStake);
   const name=id=>data.byId.get(id)?.name||'Unassigned';
   return '<section class="ca-temple"><img alt="" src="golden-banana.webp"><small>Order of the Golden Banana</small><h2>'+esc(current)+'</h2>'+info('The title stays protected whenever the holder is absent.')+'</section>'+
    wrap('Line of succession',line.slice().reverse().map(s=>row(date(s.completedAt)+' · '+esc(s.players.find(p=>p.profileId===s.winnerId)?.faction||''),s.winnerId===s.bananaHolderBeforeId?esc(name(s.winnerId))+' defended':esc(name(s.bananaHolderBeforeId))+' → '+esc(name(s.winnerId)))).join('')||info('No title games this season. The first defence awaits.'))+
    wrap('Royal register',data.players.map(p=>row(profileButton(p),p.takes+' captures · '+p.defences+' defences · '+p.bestDefence+' in a row')).join(''));
 }
 function records(){
   const list=[['Most victories',p=>p.wins],['Longest win streak',p=>p.best],['Best win rate · 3+ games',p=>p.games>=3?Math.round(100*p.wins/p.games):0,'%'],['Winning factions',p=>p.variety],['Speaker wins',p=>p.speakerWins],['Banana defences',p=>p.defences],
    ['Times betrayed',p=>p.burned],['Longest losing streak',p=>p.lossRecord],['Collins Mulligans',p=>p.appeals],['Betrayals',p=>p.kinds[0]],['People’s Villain',p=>p.villains],['Runner-up finishes',p=>p.seconds]];
   return '<div class="ca-duo">'+['Distinguished service','Considerable concern'].map((title,k)=>wrap(title,list.slice(k*6,k*6+6).map(([label,get,suffix])=>{
     const high=Math.max(0,...data.players.map(get));
     return row(label,high?data.players.filter(p=>get(p)===high).map(p=>profileButton(p)).join(' · ')+' '+high+(suffix||''):'—');
   }).join(''))).join('')+'</div>'+info('Records use completed games from Season 1. Missing scores are excluded. Equal leaders share the record.');
 }
 function vault(p){
   const teamAwards=book.sessions.filter(s=>s.status==='alliance-complete').flatMap(s=>
     (s.live?.honours||[]).filter(a=>a.seats.some(j=>s.players[j].profileId===p.id)).map(a=>({...a,category:'Alliance · '+a.category})));
   return '<small>Achievement vault · '+p.vault.filter(v=>v.earned).length+' / '+p.vault.length+'</small><h2>'+esc(p.name)+'</h2><div class="ca-vault">'+p.vault.map((v,i)=>'<article class="'+(v.earned?'earned':'locked')+'">'+GalacticReckoning.icon([8,7,3,1,6,0,5,8,4][i])+'<small>'+v.rarity+' · '+(v.earned?'Earned':'Locked')+'</small><h3>'+v.title+'</h3>'+info(v.hint)+'</article>').join('')+'</div>'+
     wrap('Ceremony honours & draft achievements',[...p.awards,...p.badges,...teamAwards].map(a=>row(esc(a.title),esc(a.category||'Achievement'))).join('')||info('Nothing filed yet.'));
 }
 function syncPanel(){
   const s=C.stateOf(),backup=button('export','Export season JSON');
   const common=info('Sync stores an encrypted copy of Season 1 in Supabase, including crew names, lore, game results and incident notes. Ballot choices and room keys stay out. Only pair trusted host devices.');
   if(!s.linked)return common+'<div class="ca-controls">'+button('start','Enable private sync','primary')+backup+(s.backup?button('recover','Recover local copy'):'')+'</div><label>Already paired elsewhere?<input type="password" autocomplete="off" maxlength="128" placeholder="Private pairing code" aria-label="Private pairing code"></label>'+button('join','Link this device')+info('Keep your pairing code in a password manager. It grants read and write access. The server cannot recover it.');
   return common+'<p><b>'+esc(s.status)+'</b></p><div class="ca-controls">'+(s.conflict?
     button('pull','Use cloud version')+button('overwrite','Keep this version'):button('sync','Sync now','primary'))+button('copy','Copy private pairing code')+button('recovery','Save recovery file')+backup+'</div>'+
     info('Save your code before switching devices. To pair another host, open Host controls there and paste the code. If stored in a recovery file, use the crewKey value.')+
     '<details><summary>Manage connection</summary>'+button('disconnect','Disconnect this device')+button('erase','Erase cloud copy')+'</details>';
 }
 function files(){
   const prior=councilPreseason();
   const earlier=(prior?.sessions||[]).filter(s=>s.status==='complete');
   const reports=data.games.slice().reverse().flatMap(s=>(s.live?.log||[]).map((e,i)=>({s,e,i})).filter(x=>x.e.status==='aired'));
   const log=reports.map(({s,e,i})=>row(esc(CouncilIncidents.classify(e,s.live).claim)+'<small>'+date(s.completedAt)+' · R'+e.round+'</small>',button('confirm'+data.games.indexOf(s)+'-'+i,e.confirmed?'Confirmed · Undo':'Confirm event',e.confirmed?'':'primary'))).join('');
   return wrap('Confirm the record',info('Only confirm what actually happened. An aired report alone never changes a rivalry.')+(log||info('No aired incidents from completed games yet.')))+
     wrap('Season 1 game cards',data.games.slice().reverse().map(s=>row(date(s.completedAt)+' · '+esc(s.winnerName),button('poster'+data.games.indexOf(s),'Save game card'))).join('')||info('Complete your first game to unlock a card.'))+
     '<details class="ca-past"><summary>Before Season 1 · '+earlier.length+' recorded games</summary>'+info('This device only. Old scores and starting bonuses do not count toward the new season.')+
     earlier.map(s=>row(date(s.completedAt),esc(s.winnerName||'Unknown')+(s.winnerVp!=null?' · '+Number(s.winnerVp)+' VP':''))).join('')+
     (prior?button('previous','Export old records'):'')+'</details>';
 }
 function download(data,name){
   const link=document.createElement('a'),url=URL.createObjectURL(data);link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
 }
 async function card(p,s){
   await document.fonts.ready;
   const cv=document.createElement('canvas');cv.width=1200;cv.height=1500;
   const c=cv.getContext('2d'),bg=c.createRadialGradient(820,300,30,740,430,1200);
   bg.addColorStop(0,'#3b2252');bg.addColorStop(.5,'#101831');bg.addColorStop(1,'#030612');c.fillStyle=bg;c.fillRect(0,0,1200,1500);
   for(let n=0;n<780;n++){c.fillStyle=n%3?'#acdeff70':'#fff0cf80';c.fillRect(n*5323%1200,n*n*53%1500,n%3+1,n%3+1)}
   c.strokeStyle='#f4cc8177';c.lineWidth=2;c.strokeRect(46,46,1108,1408);
   function line(t,y,size,tone='#f6e4bb',face='Rajdhani'){
     c.fillStyle=tone;c.font='700 '+size+'px '+face;c.fillText(t,100,y,1000)
   }
   line((demo?'REHEARSAL   /   ':'')+'GALACTIC ARCHIVES    ✦    SEASON 01',150,36,'#8fe6ed');
   line(s?'GALACTIC EMPEROR':'PLAYER DOSSIER',290,42);line(s?s.winnerName:p.name,430,115,'#fff3d6','Cinzel');
   line(s?date(s.completedAt):p.title,520,55,'#f1c170');
   const entries=s?s.players.map(x=>[x.name,x.faction+(x.profileId===s.winnerId?'   ✦':'')]):[['Games',p.games],['Wins',p.wins],['Win rate',p.rate],['Best streak',p.best],['Banana defences',p.defences],['Honours',p.awards.length]];
   entries.forEach(([a,b],i)=>{const y=650+84*i;c.font='600 38px Rajdhani';c.fillStyle='#e9e6fa';c.fillText(a,100,y,370);c.fillStyle='#ffda8c';c.textAlign='right';c.fillText(String(b||0),1100,y,590);c.textAlign='left'});
   line(s?(s.live?.honours||[]).slice(0,2).map(a=>a.title+' · '+a.seats.map(i=>s.live.roster[i].name).join(' & ')).join('   /   ')||'THE COUNCIL HAS SPOKEN':'THE COUNCIL IS WATCHING',1380,34,'#a8e0eb');
   cv.toBlob(blob=>{if(blob)download(blob,s?'game-night.png':'player-dossier.png')});
 }
 function render(){
   const railOffset=root.querySelector('.ca-rail')?.scrollLeft||0;
   book=demo?sample():councilLoadStore();data=L.build(book);
   selected=data.byId.get(person)||data.players[0];person=selected?.id||'';
   const admin=document.querySelector('#councilArchive');admin.hidden=page!==5||demo;
   const side=[0,1,4].includes(page)&&selected;
   const html=page===7?Protocol.hall(book):page===5?files():page===6?wrap('Private cloud archive','<div id="ca-cloud">'+syncPanel()+'</div>'):page===2?hall():page===3?records():!selected?info('Your first draft will create the crew profiles.'):[dossier,rivalries,null,null,vault][page](selected);
   root.innerHTML='<div class="ca-header"><div><small>'+(demo?'Sample season · Fictional results':'Season 01 · '+data.games.length+' completed games')+'</small><h1>Galactic Archives</h1></div><div class="ca-controls">'+button('press',data.games.length?'The Galactic Gazette':'Preview the Galactic Gazette','ca-press')+button('sample',demo?'Return to Season 1':'Explore sample season')+(demo?'':button('cloud',esc(C.stateOf().status),'ca-sync'))+'</div></div>'+
    '<nav aria-label="Archive sections">'+pages.map((t,i)=>demo&&i>4?'':button('page'+i,t,i===page?'chosen':'')).join('')+'</nav>'+
    '<div class="ca-body '+(side?'split':'')+'">'+(side?rail():'')+'<div class="ca-main">'+html+'</div></div>';
   const select=root.querySelector('select');if(select)select.onchange=()=>{partner=data.players[+select.value].id;render()};
   const railEl=root.querySelector('.ca-rail');
   if(railEl)railEl.scrollLeft=railOffset;
   for(const el of root.querySelectorAll('nav .chosen,.ca-rail .chosen')){
     const container=el.parentElement;
     if(container.scrollWidth<=container.clientWidth)continue;
     const a=el.getBoundingClientRect(),b=container.getBoundingClientRect();
     container.scrollLeft+=Math.min(0,a.left-b.left)+Math.max(0,a.right-b.right);
   }
 }
 function syncUI(){
   if(demo)return;
   const b=root.querySelector('.ca-sync');if(b)b.textContent=C.stateOf().status;
   const panel=root.querySelector('#ca-cloud');if(panel&&!C.stateOf().running)panel.innerHTML=syncPanel();
 }
 window.addEventListener('crew-sync',syncUI);
 document.querySelector('.shell>.nav')?.addEventListener('click',e=>{
   if(demo&&e.target.closest('[data-view]:not([data-view="history"])')){
     demo=false;page=0;person=partner='';
   }
 });
 root.onclick=async e=>{
   const hit=e.target.closest('[data-action]');if(!hit)return;
   const key=hit.dataset.action,[,verb,n,m]=key.match(/^([a-z]+)(\d+)?(?:-(\d+))?$/)||[];
   if(verb==='press')return data.games.length?GalacticChronicles.archive(demo,book):GalacticChronicles.archive(true,sample());
   if(verb==='page'){page=+n;partner=''}
   else if(verb==='sample'){demo=!demo;person=partner='';page=0}
   else if(verb==='select'||verb==='p'){person=data.players[n].id;partner='';if(verb==='p')page=0}
   else if(verb==='pair')partner=data.players[n].id;
   else if(verb==='profile')page=0;
   else if(verb==='nemesis'){page=1;partner=''}
   else if(verb==='card')return card(selected);
   else if(verb==='poster')return card(null,data.games[n]);
   else if(verb==='listen'){if(councilVoiceEnabled)councilSpeak(selected.name+'. '+selected.title+'. '+selected.assessment,'verdict');else toast('Turn on AI Voice to hear the Council');return}
   else if(demo)return;
   else if(verb==='fix')return Protocol.edit(book.sessions[n],render);
   else if(verb==='lore')return editLore(selected.id);
   else if(verb==='cloud')page=6;
   else if(verb==='confirm'){
     const store=councilLoadStore(),s=data.games[n],game=store.sessions.find(x=>x.id===s.id);
     const item=game?.live?.log?.[m];
     if(!item||item.status!=='aired'||JSON.stringify(item)!==JSON.stringify(s.live.log[m]))return councilRenderArchive();
     item.confirmed=!item.confirmed;councilSaveStore(store);return councilRenderArchive();
   }else if(verb==='previous')return download(new Blob([JSON.stringify(councilPreseason())],{type:'application/json'}),'preseason.json');
   else if(verb==='copy')return C.copy();
   else if(verb==='export')return C.export();
   else if(verb==='recovery')return C.recovery();
   else if(verb==='recover'){if(confirm('Switch to the local copy from before pairing?'))C.recover();return}
   else if(verb==='disconnect'){if(confirm('Disconnect this browser? Keep your private code to regain access. Local records will stay.'))C.disconnect();return}
   else if(verb==='join')return C.sync('join',root.querySelector('input').value.trim());
   else if(verb==='start')return C.sync('start');
   else if(verb==='sync')return C.sync();
   else if(verb==='erase'){if(confirm('Permanently erase the synced cloud copy for all hosts? This browser keeps its records.'))return C.sync('erase');return}
   else if(verb==='pull'||verb==='overwrite'){if(confirm('Replace the '+(verb==='pull'?'local':'cloud')+' version? A recovery copy of it will be saved first.'))return C.sync(verb);return}
   render();
 };
 councilRenderArchive=function(){
   if(!document.querySelector('#crewArchive'))return old();
   old();render();
   const wipe=document.querySelector('#wipeCouncilMemory');
   if(wipe)wipe.onclick=()=>{
     if(C.linked())return toast('Disconnect cloud sync in Host controls before clearing local records.');
     if(!confirm('Clear Season 1 from this device? Earlier seasons will remain.'))return;
     if(confirm('Permanently remove all local Season 1 results and profiles?')){councilWipeAllMemory();councilRenderArchive()}
   };
 };
 window.CrewPublications={
   sample:()=>GalacticChronicles.archive(true,sample()),
   latest(){
     const store=councilLoadStore();
     if(L.build(store).games.length)GalacticChronicles.archive(false,store);
     else this.sample();
   }
 };
 function previewPress(){
   if(location.hash!=='#gazette'||document.querySelector('dialog[open]')||document.body.classList.contains('drafting'))return;
   switchView('history');GalacticChronicles.archive(true,sample());
 }
 window.addEventListener('hashchange',previewPress);
 previewPress();
})();
