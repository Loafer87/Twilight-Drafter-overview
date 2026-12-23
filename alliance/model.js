// Pure functions shared by the TV and paired controller. Seats on the wire
// are always roster indexes, never the (mutable) pick position.
window.Alliance=(()=>{
 const sizes=[4,6,8],palette=['#54e4ff','#ff626e','#efc366','#b295ff'];
 const clean=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
 const colour=c=>/^#[a-f0-9]{6}$/i.test(c)?c:'#f2cf8d';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 function error(teams,n,ids){
   if(!sizes.includes(n))return 'Alliance requires 4, 6 or 8 players.';
   if(!Array.isArray(teams)||teams.length!==n/2||teams.some(t=>!Array.isArray(t?.seats)||t.seats.length!==2))return 'Assign exactly two teammates per alliance.';
   const seats=teams.flatMap(t=>t.seats);
   if(new Set(seats).size!==n||seats.some(i=>!Number.isInteger(i)||i<0||i>=n))return 'Assign each player to exactly one alliance.';
   if(ids&&(ids.length!==n||new Set(ids.map(clean)).size!==n||ids.some(id=>!clean(id))))return 'Use a different player profile for each seat. Check aliases.';
   if(teams.some(t=>typeof t.name!=='string'||!clean(t.name)||t.name.length>32)||new Set(teams.map(t=>clean(t.name))).size!==teams.length)return 'Give each team a unique name up to 32 characters.';
   if(teams.some(t=>colour(t.color)!==t.color)||new Set(teams.map(t=>clean(t.color))).size!==teams.length)return 'Choose a different colour for each alliance.';
   return '';
 }
 function assign(teams,order){
   return teams.map(t=>({...t,seats:t.seats.map(i=>order.indexOf(i))}));
 }
 function eligible(team,vp){
   if(!team||team.seats.length!==2)return false;
   const [a,b]=team.seats.map(i=>vp[i]);
   return Math.max(a,b)>=14&&Math.min(a,b)>=10;
 }
 function leaders(teams,vp){return teams.flatMap((t,i)=>eligible(t,vp)?[i]:[])}
 const teamAt=(teams,seat)=>teams.find(t=>t.seats.includes(seat));
 const score=(team,vp,rows)=>team.seats.map(i=>rows[i].name+' '+vp[i]+' VP').join(' · ');
 function tracker(teams,vp,rows){
   return '<div class="ap-tracker" style="--count:'+teams.length+'">'+teams.map(t=>{
     const ready=eligible(t,vp);
     return '<section style="--team:'+colour(t.color)+'"><strong>'+esc(t.name)+'</strong><small>'+(ready?'◆ Eligible to win':'14 / 10 required')+'</small>'+
       t.seats.map(i=>'<div><span>'+esc(rows[i].name)+'</span><b>'+vp[i]+' VP</b></div><meter min="0" max="14" value="'+vp[i]+'" aria-label="'+esc(rows[i].name)+' victory points"></meter>').join('')+'</section>';
   }).join('')+'</div>';
 }
 function decision(teams,vp,index){
   if(!Array.isArray(vp)||error(teams,vp.length)||!vp.every(n=>Number.isInteger(n)&&n>=0&&n<=30))return {error:'Check the alliances and scores.'};
   if(!['string','number'].includes(typeof index)||index===''||!Number.isInteger(+index)||String(+index)!==String(index)||!teams[index])return {error:'Choose the winning alliance. A house ruling requires confirmation.'};
   return {team:teams[index],house:!eligible(teams[index],vp)};
 }
 const categories=[
   ['Premature Activation','Two command tokens. Zero progress. An unprecedented display of synchronized incompetence.'],
   ['Carried to Victory','One of you brought a fleet. The other brought a fucking carry-on.'],
   ['Divorce Proceedings','Your shared strategy has requested separate legal representation.'],
   ['Strategic Codependency','Two interstellar powers and neither can take a piss without a joint resolution.'],
   ['Joint Account','The treasury is full. The fleet is missing. The auditors are on their way.'],
   ['Friendly Fire, Emotional Edition','Allied shields are holding. Both feelings have been declared a total loss.']
 ];
 function rankings(sessions){
   const pairs=new Map();
   for(const s of sessions){
     if(s.status!=='alliance-complete'||!s.teams?.[s.winningTeam])continue;
     for(const [i,t] of s.teams.entries()){
       const people=t.seats.map(j=>s.players[j]);
       const ids=people.map(p=>p.profileId).sort(),key=JSON.stringify(ids);
       if(!pairs.has(key))pairs.set(key,{ids,names:people.map(p=>p.name),wins:0,losses:0,last:0});
       const p=pairs.get(key);
       p[i===s.winningTeam?'wins':'losses']++;
       if(p.last<=s.completedAt){p.name=t.name;p.last=s.completedAt}
     }
   }
   return [...pairs.values()].sort((a,b)=>b.wins-a.wins||a.losses-b.losses||b.last-a.last);
 }
 function record(s,teams,vp,index,override,now){
   const d=decision(teams,vp,index);
   if(d.error||d.house&&!override)throw Error(d.error||'Confirm the house ruling.');
   if(!s.teams||s.players.length!==vp.length||new Set(s.players.map(p=>p.profileId)).size!==vp.length||!s.players.every(p=>p.faction)||new Set(s.players.map(p=>p.faction)).size!==vp.length||
      JSON.stringify(s.teams.map(t=>t.seats))!==JSON.stringify(teams.map(t=>t.seats)))throw Error('Roster changed. Check the archive.');
   return {...s,teams,status:'alliance-complete',winningTeam:+index,house:d.house,completedAt:s.completedAt||now,
     winnerId:null,winnerName:null,winnerVp:null,live:{...s.live,vp:vp.slice()}};
 }
 return {sizes,palette,colour,esc,error,assign,eligible,leaders,teamAt,score,tracker,decision,categories,rankings,record};
})();
