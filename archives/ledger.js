window.CrewLedger=(()=>{
 const labels=['Betrayal','Fleet disaster','Extortion','Mecatol taken','Terrible decision','Taking forever','Banana in danger','Emergency ruling','Alliance','Rescue','Deal honoured','Revenge'];
 const positive=new Set([8,9,10]),negative=new Set([0,2,11]);
 const ranks=[
  ['Fine Print','Diplomatic Liability','Treaty Executioner'],['Salvage Donor','Admiral of the Titanic','Lord of the Wreckage'],
  ['Used Ship Salesman','Protection Merchant','Galactic Loan Shark'],['Capital Visitor','Throne Collector','Permanent Resident'],
  ['Outside the Box','Strategic Hazard','The Fucking Menace'],['Deliberator','Human Loading Screen','Heat Death of the Universe'],
  ['Fruit Inspector','Banana Bandit','Enemy of the Peel'],['Junior Counsel','Rules Barrister','Chief Justice'],
  ['Coalition Builder','Galactic Diplomat','Architect of Peace'],['First Responder','The Cavalry','Guardian of the Galaxy'],
  ['As Promised','Trusted Partner','Keeper of the Oath'],['Score Settler','Grudge Collector','The Long Memory']
 ];
 function reputation(p){
   if(!p.games)return ['Unclassified','The file is open. Even the Council needs a little evidence.'];
   const top=Math.max(...p.kinds),k=p.kinds.indexOf(top);
   const list=[
    [p.defenceRun>=3,'Banana Dynasty','Three straight title defences. Has anybody checked the succession laws?'],
    [p.villains>=2,'The People’s Problem','The table keeps voting for you. Just never for the job you wanted.'],
    [p.seconds>=3,'The Eternal Runner-Up','Close enough to smell the crown. Again.'],
    [p.burned>=3,'The Professional Victim','Please have the next treaty inspected by a literate adult.'],
    [p.appeals>=3,'The Collins Disciple','Your opening hand is apparently a discussion.'],
    [p.streak>=3,'The Unstoppable','The Council would like the rest of the table to start trying.'],
    [p.quietWins>=2,'The Silent Assassin','Twice now, the table has failed to report you until it was time to applaud.'],
    [p.losing>=4,'The Long Winter','The trophy committee has stopped asking for your measurements.'],
    [p.variety>=3,'The Shapeshifter','Three different winning factions. We can rule out the plastic.'],
    [p.appeals>=2,'Serial Appellant','One day the Council is going to read the terms and conditions back to you.']
   ].find(x=>x[0]);
   if(list)return list.slice(1);
   if(top>=2)return [ranks[k][top>=6?2:top>=4?1:0],labels[k]+' appears in '+top+' confirmed entries. At this point we have a stamp.'];
   if(p.streak>=2)return ['Back-to-Back Champion','A coincidence, according to everyone who lost.'];
   if(p.takes)return ['Keeper of the Peel','The fruit has changed hands. The security detail has asked for hazard pay.'];
   if(p.wins)return ['Galactic Sovereign','A confirmed victory. The opposition has requested a recount.'];
   if(p.seconds)return ['Heir Apparent','One place away. The consolation speech has been filed under almost.'];
   if(p.burned)return ['Disappointed Signatory','Your next handshake comes with a witness.'];
   return ['Accredited Delegate','You survived a full session. Our minimum standard remains impressively low.'];
 }
 function vault(p){
   return [
    ['First Blood','Win a game',p.wins,'Common'],
    ['Read the Room','Win as Speaker',p.speakerWins,'Common'],
    ['Trust Issues','Be betrayed three times',p.burned>=3,'Uncommon'],
    ['Against All Odds','Win after a Collins Mulligan',p.redoWins,'Rare'],
    ['Many Faces','Win as three different factions',p.variety>=3,'Rare'],
    ['The Unforgiven','Beat the same rival in three successive shared games during a feud',p.unforgiven,'Epic'],
    ['Banana Emperor','Defend the Banana three times in a row',p.bestDefence>=3,'Legendary'],
    ['I Am the Senate','Win as Speaker, hold the Banana and earn People’s Villain in one game',p.senate,'Mythic'],
    ['The Witness Protection Program','Win a game after being betrayed twice in it',p.witness,'Secret']
   ].map(([title,hint,yes,rarity])=>({title:!yes&&rarity==='Secret'?'Classified':title,hint:!yes&&rarity==='Secret'?'The Council will know it when it sees it.':hint,earned:!!yes,rarity}));
 }
 function build(store){
   const games=store.sessions.filter(s=>s.status==='complete'&&s.winnerId&&!s.practice&&!s.rehearsal).sort((a,b)=>a.completedAt-b.completedAt);
   // Keep test seats available in the admin tools without crowding out the crew.
   const used=new Set(store.sessions.flatMap(s=>(s.players||[]).map(p=>p.profileId)));
   const placeholder=/^(?:test\s*\d*|player\s*\d+)$/i;
   const visible=store.profiles.filter(p=>!placeholder.test(p.displayName.trim())||used.has(p.id)||
     p.id===store.meta?.bananaHolderId||p.lore?.length||store.achievements[p.id]?.length||
     p.aliases?.some(a=>!placeholder.test(a.trim())));
   const all=visible.map(({id,displayName,lore})=>({id,name:displayName,lore,games:0,wins:0,streak:0,losing:0,best:0,lossRecord:0,defences:0,takes:0,defenceRun:0,bestDefence:0,
    speakers:0,speakerWins:0,appeals:0,redoWins:0,quietWins:0,seconds:0,burned:0,villains:0,history:[],awards:[],items:[],kinds:Array(12).fill(0),badges:store.achievements[id]||[],relations:[]}));
   const byId=new Map(all.map(p=>[p.id,p])),pairs=new Map(),events=[];
   function relation(a,b){
     const key=JSON.stringify([a.id,b.id].sort());
     if(!pairs.has(key)){
       const edge={a,b,games:[],entries:[],heat:0,history:[],opposed:0,helped:0,run:0};
       pairs.set(key,edge);a.relations.push(edge);b.relations.push(edge);
     }
     return pairs.get(key);
   }
   for(const s of games){
     const players=s.players.filter(x=>byId.has(x.profileId)),ids=[...new Set(players.map(x=>x.profileId))];
     const live=s.live;
     const actor=i=>byId.get(players.find(p=>p.faction===live?.roster?.[i]?.faction)?.profileId);
     const seen=new Set(),records=[];
     for(const e of live?.log||[]){
       if(!e.confirmed||e.status!=='aired'||!labels[e.kind]||e.id&&seen.has(e.id))continue;
       if(e.id)seen.add(e.id);
       const a=actor(e.seat),b=Number.isInteger(e.other)?actor(e.other):null;
       if(!a||a===b)continue;
       const entry={a,b,kind:e.kind,label:labels[e.kind],round:e.round,date:s.completedAt,session:s.id};
       records.push(entry);events.push(entry);a.kinds[e.kind]++;a.items.push(entry);
       if(b){b.items.push(entry);if(e.kind===0)b.burned++}
     }
     for(const id of ids){
       const seat=players.find(x=>x.profileId===id),p=byId.get(id),won=id===s.winnerId;
       const idx=live?.roster?.findIndex(x=>x.faction===seat.faction);
       const score=(won?s.winnerVp:null)??live?.vp?.[idx]??null;
       const honours=(live?.honours||[]).filter(h=>h.seats.includes(idx));
       const villain=honours.some(h=>h.icon===0&&h.category==='Biggest asshole');
       if(villain)p.villains++;
       p.awards.push(...honours);
       p.games++;p.wins+=+won;p.streak=won?p.streak+1:0;p.losing=won?0:p.losing+1;
       p.best=Math.max(p.best,p.streak);p.lossRecord=Math.max(p.lossRecord,p.losing);
       if(seat.speaker){p.speakers++;if(won)p.speakerWins++}
       if(seat.tribunal){p.appeals++;if(won)p.redoWins++}
       if(won&&live&&!live.log?.some(x=>x.seat===idx&&x.status==='aired'))p.quietWins++;
       if(!won&&score>0&&live?.vp?.filter(n=>n>score).length===1)p.seconds++;
       if(s.bananaAtStake&&s.bananaHolderBeforeId===id){
         if(won){p.defences++;p.defenceRun++;p.bestDefence=Math.max(p.bestDefence,p.defenceRun)}else p.defenceRun=0;
       }else if(s.bananaAtStake&&won){p.takes++;p.defenceRun=0}
       if(won&&seat.speaker&&villain&&s.bananaHolderAfterId===id)p.senate=true;
       if(won&&records.filter(x=>x.kind===0&&x.b===p).length>=2)p.witness=true;
       p.history.unshift({won,score,faction:seat.faction,date:s.completedAt,session:s.id});
     }
     for(let i=0;i<ids.length;i++)for(const other of ids.slice(i+1)){
       const edge=relation(byId.get(ids[i]),byId.get(other));
       const items=records.filter(x=>x.b&&((x.a===edge.a&&x.b===edge.b)||(x.a===edge.b&&x.b===edge.a)));
       const bad=items.filter(x=>negative.has(x.kind)).length,good=items.filter(x=>positive.has(x.kind)).length;
       edge.opposed+=+(bad>0);edge.helped+=+(good>0);
       // Limit one night's influence. Three hostile games produce a blood feud.
       edge.heat=Math.max(-100,Math.min(100,edge.heat+Math.min(bad,1)*30-Math.min(good,1)*25));
       edge.games.push(s);edge.entries.push(...items);
       edge.history.push({date:s.completedAt,heat:edge.heat});
       edge.run=edge.last===s.winnerId?edge.run+1:1;edge.last=s.winnerId;
       if(edge.heat>=50&&edge.run>=3&&[edge.a.id,edge.b.id].includes(edge.last))byId.get(edge.last).unforgiven=true;
     }
   }
   const edges=[...pairs.values()];
   for(const e of edges){
     e.title=e.heat>=85?'Blood feud':e.heat>=50?'Active rivalry':e.heat>0?'Historical grievance':e.heat<=-50?'Trusted partners':e.heat<0?'Strategic alliance':e.entries.length?'Mixed record':'Neutral';
     e.colour=e.heat>=85?'#ff5377':e.heat>=50?'#ff994a':e.heat>0?'#ce8aff':e.heat<=-50?'#66efb6':e.heat<0?'#69baff':'#9ba6bb';
   }
   for(const p of all){
     const scores=p.history.filter(x=>Number.isFinite(x.score));
     p.avg=scores.length?(scores.reduce((n,x)=>n+x.score,0)/scores.length).toFixed(1):'—';
     p.rate=p.games?Math.round(p.wins*100/p.games)+'%':'—';
     p.low=scores.reduce((a,x)=>!a||x.score<a.score?x:a,null);
     const wins=new Map();
     for(const x of p.history)if(x.won&&x.faction)wins.set(x.faction,(wins.get(x.faction)||0)+1);
     p.variety=wins.size;p.top=[...wins].sort((a,b)=>b[1]-a[1])[0];
     p.relations.sort((a,b)=>b.heat-a.heat||b.entries.length-a.entries.length);
     p.rival=p.relations.find(e=>e.heat>0);
     [p.title,p.assessment]=reputation(p);p.vault=vault(p);
   }
   return {players:all.sort((a,b)=>b.wins-a.wins||b.games-a.games),edges:edges.sort((a,b)=>Math.abs(b.heat)-Math.abs(a.heat)),games,events,byId};
 }
 function callback(seats,recorded,host){
   const present=new Set(seats.map(s=>s.id).filter(Boolean));
   if(present.size<2)return null;
   const players=new Map();
   for(const s of recorded)for(const p of s.players||[])players.set(p.profileId,{id:p.profileId,displayName:p.name});
   const {edges}=build({sessions:recorded,profiles:[...players.values()],achievements:{}});
   const edge=edges.find(e=>e.heat&&present.has(e.a.id)&&present.has(e.b.id));
   if(!edge)return null;
   const item=edge.entries.filter(x=>(edge.heat>0?negative:positive).has(x.kind)).at(-1);
   if(!item)return null;
   const name=p=>seats.find(s=>s.id===p.id)?.name;
   const evidence=({0:'betrayed',2:'extorted',8:'allied with',9:'rescued',10:'kept a deal with',11:'got revenge on'})[item.kind];
   return {tag:'From the archives',title:edge.title,icon:'compass',line:name(item.a)+' '+evidence+' '+name(item.b)+' in round '+item.round+' of a previous game. '+host.fresh('crew-'+item.kind,
     edge.heat>0?['Please shake hands. Slowly.','The seating committee has been issued protective eyewear.','There will be no unattended treaties this evening.']:
      ['It was deeply unsettling to witness functional diplomacy.','Try to contain the outbreak of basic decency.','I have preserved the paperwork in case it never happens again.'])};
 }
 return {build,callback,labels};
})();
