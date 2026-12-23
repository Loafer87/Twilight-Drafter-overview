// Both sides must be looking at the same score sheet before ending reporting.
window.CouncilResult=(()=>{
  function inspect(s){
    if(s?.phase!=='sheet'||!Array.isArray(s.players)||!s.players.length||!Array.isArray(s.log)||!Array.isArray(s.final)||s.final.length!==s.players.length||
      !s.final.every(n=>Number.isInteger(n)&&n>=0&&n<=30))return {error:'Correct the final scores on the TV.'};
    if(s.teams){
      const d=Alliance.decision(s.teams,s.final,s.winner);
      if(d.error)return d;
      return {alliance:true,player:{name:d.team.name,faction:Alliance.score(d.team,s.final,s.players)},lower:d.house,
       review:JSON.stringify([!!s.revise,s.teams,s.final,s.winner,s.betrayal,s.disaster,s.waiting,s.log.map(e=>!!e.confirmed)])};
    }
    const high=Math.max(...s.final);
    if(s.winner==='')return {error:high?'Choose the winner to break the tie.':'Choose a winner or enter final scores.'};
    const i=Number(s.winner);
    if(String(i)!==s.winner||!Number.isInteger(i)||!s.players[i])return {error:'Select a winner.'};
    const lower=s.final[i]<high;
    const review=JSON.stringify([s.final,s.winner,s.betrayal,s.disaster,s.waiting,s.log.map(e=>Number(e.confirmed)).join('')]);
    return {player:s.players[i],vp:s.final[i],high,lower,review};
  }
  function accepts(s,c){
    const r=inspect(s);
    return !r.error&&r.review===c.review&&(!r.lower||c.override===true);
  }
  return {inspect,accepts};
})();
