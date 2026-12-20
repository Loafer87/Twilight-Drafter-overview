// Build every public view from the same set of confirmed facts. Never copy guest notes,
// room identifiers, ballot choices or private result notes into an issue.
window.ChronicleRecord=(()=>{
 const verbs=['betrayed','lost a fleet','extorted','took Mecatol Rex','made a terrible decision','held up the table','put the Banana in danger','requested a ruling','allied with','rescued','honoured a deal with','got revenge on'];
 const rubrics=['Foreign affairs','Naval losses','Commerce','Capital dispatch','Strategic review','Time & space','Palace security','Legal notices','Diplomacy','Rescue services','Public trust','Historical debts'];
 const jokes=[
  'The treaty is now available in two convenient pieces. Both signatories have requested the larger half.',
  'The admiralty maintains the ships are exactly where it left them. In a bag, under the table.',
  'The treasury describes the transaction as voluntary, in the sense that breathing is voluntary.',
  'The new tenant has been handed the keys, the orbital defence codes and a disturbingly short lease.',
  'The plan looked better on the other side of the napkin. That side was blank.',
  'Local clocks have formed a union. Their first demand is a day off between actions.',
  'The palace has increased security and moved the succession documents to a second fruit bowl.',
  'The rulebook opened at the relevant page by itself. It just wants to go home.',
  'Both parties have agreed to trust each other until further notice. Notice may be served by cruiser.',
  'The obituary desk has been asked to hold the front page. For once, this is good news.',
  'A promise survived contact with a better offer. The museum would like to borrow it.',
  'The grievance department has stamped the account paid. A new file has been opened in the opposite direction.'
 ];
 const lateEdition=[
  'Both sides agree that the deal was binding. Where they differ is on whom it was supposed to bind.',
  'Our naval correspondent is now our underwater correspondent. The change is effective immediately.',
  'A new tariff has been introduced on the privilege of continuing to own your own things.',
  'The keys to the capital have changed hands. The locksmith has once again won the real economic victory.',
  'The strategy committee has requested a transcript of the exact moment this started sounding like a good idea.',
  'The delegation insists it was just thinking. Archaeologists hope to recover evidence of a second thought.',
  'The royal guard has purchased a decoy banana. It remains unclear which one they are currently guarding.',
  'After lengthy deliberations the judges reached a unanimous decision to check the internet.',
  'A joint statement promises full cooperation. A separate statement asks what the other party has offered.',
  'The rescue was so unexpected that the survivors initially assumed it was a second attack.',
  'Diplomats are calling this a worrying precedent. What happens if people start expecting it?',
  'Revenge has been served cold. The kitchen regrets the delay and will be adding a mandatory gratuity.'
 ];
 const date=t=>t?new Date(t).toLocaleDateString('en-CA',{month:'long',day:'numeric',year:'numeric'}):'Undated';
 const pad=n=>String(n).padStart(2,'0');
 const time=t=>t?new Date(t).toLocaleTimeString('en-CA',{hour:'numeric',minute:'2-digit'}):'';
 function capture(g){
   const ticks=g.ticks??=[],last=ticks.at(-1);
   if(last?.round===g.round&&last.vp.every((v,i)=>v===g.vp[i]))return;
   ticks.push({at:Date.now(),round:g.round,vp:g.vp.slice()});
 }
 function remember(ctx,result){
   if(!ctx?.sessionId||!result?.text)return;
   const book=councilLoadStore(),e=book.events.find(x=>x.id===councilEventId(ctx)&&x.faction===ctx.faction);
   if(!e||e.line)return;
   e.line=result.text.slice(0,540);councilSaveStore(book);
 }
 function build(s,number,fiction=false,picks=[]){
   const live=s.live||{},roster=live.roster||[],at=i=>Number.isInteger(i)?roster[i]:null;
   const seats=s.players.map(p=>{
     const seat=roster.findIndex(x=>x.faction&&x.faction===p.faction);
     const win=p.profileId===s.winnerId;
     return {name:p.name,faction:p.faction||'',speaker:!!p.speaker,win,seat,
       vp:(win?s.winnerVp:null)??live.vp?.[seat]??null};
   });
   const winner=seats.find(p=>p.win)||{name:s.winnerName||'Unknown',faction:'',vp:s.winnerVp};
   const order=[...seats].sort((a,b)=>Number(b.win)-Number(a.win)||(b.vp??-1)-(a.vp??-1));
   const reports=[],timeline=[],awards=[],appeals=[],ticks=live.ticks||[];
   const add=(at,label,title,info='',line='',faction='',round=null)=>timeline.push({at,label,title,info,line,faction,round});
   const started=live.started||s.startedAt,end=live.ended||s.completedAt;
   const mins=end&&live.started?Math.floor((end-live.started)/60000):0;
   const duration=mins>0?Math.floor(mins/60)+'h '+pad(mins%60)+'m':'';
   if(s.startedAt)add(s.startedAt,'Council convened','The draft opens',seats.length+' delegations');
   for(const p of s.players){
     if(p.tribunal){
       appeals.push(p.name);
       add(p.tribunal.at,'Collins Mulligan',p.name+' appealed',p.tribunal.title||'', '',p.faction);
     }
     const e=picks.find(x=>x.sessionId===s.id&&x.playerId===p.profileId&&x.faction===p.faction);
     if(p.faction)add(e?.ts,'Draft'+(e?.pickNumber?' · Pick '+pad(e.pickNumber):''),p.name+' chose '+p.faction,p.speaker?'Speaker':'',e?.line||'',p.faction);
   }
   if(live.started)add(live.started,'Live Council','The table opens');
   for(const e of live.log||[]){
     const p=at(e.seat),q=at(e.other),k=e.kind;
     if(e.status!=='aired'||e.confirmed!==true||!p||!verbs[k])continue;
     const targeted=[0,2,8,9,10,11].includes(k);
     const title=targeted&&!q?p.name+' · '+CrewLedger.labels[k]:p.name+' '+verbs[k]+(targeted?' '+q.name:'');
     const body=(number+reports.length)%2?lateEdition[k]:jokes[k];
     const item={title,kind:k,round:e.round,section:rubrics[k],body,faction:p.faction,at:e.at||e.airedAt,line:e.line||''};
     reports.push(item);
     add(item.at,'Confirmed report',title,e.award||'',item.line,p.faction,e.round);
   }
   ticks.forEach((t,i)=>{
     const prior=ticks[i-1];
     if(!prior||t.round!==prior.round)add(t.at,'Round tracker','Round '+t.round);
     if(prior)t.vp.forEach((v,j)=>{
       if(v!==prior.vp[j]&&at(j))add(t.at,'Scoreboard',at(j).name+' · '+v+' VP',prior.vp[j]+' → '+v+' VP','',at(j).faction,t.round);
     });
   });
   for(const a of live.honours||[]){
     const names=a.seats.map(i=>at(i)?.name).filter(Boolean).join(' & ');
     if(names)awards.push({title:a.title,names});
   }
   const fruit=s.bananaAtStake?(s.bananaHolderBeforeId===s.winnerId?'defended':'claimed'):'';
   const crown=winner.name+' '+fruit+' the Golden Banana';
   const final=winner.faction+(winner.vp!=null?' · '+winner.vp+' VP':'');
   add(s.completedAt,'Final result',winner.name+' wins',final,'',winner.faction);
   if(fruit)add(s.completedAt,'Succession',crown,'','','');
   for(const a of awards)add(s.completedAt,'Honours',a.title,a.names);
   timeline.sort((a,b)=>(a.at||Infinity)-(b.at||Infinity));
   const topic=reports.find(e=>[0,3,11,8].includes(e.kind))||reports[0];
   const title=topic?['The Price of a Handshake','An Ocean of Wreckage','An Offer Under Duress','A Very Short Lease','The Napkin Doctrine','An Age Between Turns','The Perilous Peel','A Question of Law','The Fragility of Friendship','A Debt in Orbit','The Last Honest Deal','A Debt Repaid'][topic.kind]:
     fruit?'The Weight of the Crown':appeals.length?'A Second Opinion':'The Cost of an Empire';
   const facts={kinds:reports.map(e=>e.kind).slice(0,24),fruit,appeals:appeals.length};
   const stamp=JSON.stringify(facts);
   const copy=s.press?.stamp===stamp?s.press:null;
   const text=copy?.line||[
     'The opposition has asked for a recount. Our office will be delighted to consider it as soon as someone puts all the plastic away.',
     'The winner called it a long-term strategy. Strangely enough, every single losing delegation used exactly the same words.',
     'History is written by the victors. We have made a small exception for the people who were actually paying attention.'
   ][number%3];
   const lead=winner.name.toUpperCase()+[' TAKES THE THRONE',' CROWNED EMPEROR',' RULES THE GALAXY'][(number-1)%3];
   const deck=winner.name+' led '+(winner.faction||'the winning delegation')+' to victory'+(winner.vp!=null?' with '+winner.vp+' VP':'')+(duration?' after '+duration+' at the table':'')+'.';
   const columns=[];
   const seen=new Set();
   for(const r of reports){
     if(seen.has(r.kind))continue;
     seen.add(r.kind);columns.push(r);
   }
   if(appeals.length)columns.push({section:'Appeals court',title:appeals[0]+' called a Collins Mulligan',body:'The first hand has been excused from duty. The appeals clerk has requested a second pension.'});
   if(awards.length)columns.push({section:'Arts & culture',title:awards[0].title,body:'Awarded to '+awards[0].names+'. The acceptance speech has been limited to one breath under the emergency powers act.'});
   if(fruit)columns.push({section:'Royal succession',title:crown,body:'Royal staff are under strict instructions to keep the crown at room temperature.'});
   columns.push({section:'Society',title:'A seat at the table',body:seats.length+' delegations entered the history books. '+(seats.find(p=>p.speaker)?.name?seats.find(p=>p.speaker).name+' held the Speaker token. ':'')+'All folding chairs have been granted diplomatic immunity.'},
     {section:'The markets',title:'Demand for shelf space rises',body:'Economists recommend a bigger box. Owners of bigger boxes recommend a bigger house.'},
     {section:'Letters',title:'To the editor',body:'Please stop describing my fleet as a deterrent. The only thing it has deterred so far is my retirement.'});
   return {number,fiction,winner,order,seats,awards,fruit,crown,reports,topic,appeals,ticks,timeline,duration,date:date(end),lead,deck,columns:columns.slice(0,3),
     title:copy?.title||title,text,generated:!!copy,stamp,facts,ai:live.ai!==false};
 }
 function previous(issue){
   const w=issue.winner;
   return [{tag:'Previously on Twilight Imperium',title:w.name+' prevailed',sub:w.faction,icon:'crown',portrait:w.faction,
     line:'Previously on Twilight Imperium. '+w.name+' won'+(w.vp!=null?' with '+w.vp+' victory points':'')+'. '+(issue.topic?issue.topic.title+'. '+issue.topic.body:issue.text)},
     {tag:'Season I  ·  Chapter '+pad(issue.number+1),title:issue.title,icon:'star',line:'Chapter '+(issue.number+1)+'. '+issue.title+'. The minutes of the previous meeting have been circulated. The apologies are still outstanding.'}];
 }
 return {build,time,pad,previous,capture,remember};
})();
