// Results use only confirmed outcomes, aired reports and sealed category totals.
window.ReckoningAwards=(()=>{
 const questions=[
  ['The People’s Villain','Biggest asshole','You brought six hours of tension to a game that came with its own supply.'],
  ['4D Chess','Best play','We have reviewed the move. Half the table is still waiting for the explanation.'],
  ['Strategic Genius','Worst decision','For services to the opposition, performed entirely at your own expense.'],
  ['The Judas Iscariot Award','Least trusted','Future agreements will require two witnesses and a fucking notary.'],
  ['The Court Jester','Most entertaining','The galaxy paid for a strategy game and got a floor show.']
 ];
 // Three levels per category. Higher citations require multiple reports.
 const citations=[
  [3,'The Broken Handshake','Serial Diplomat','The Treaty Shredder','The ink on that deal has filed for witness protection.'],
  [2,'Admiral of the Titanic','Fleet Disposal Services','The Empty Shipyard','The salvage crews would like to put your name on a hospital.'],
  [6,'Galactic Finance Minister','The Toll Collector','Hostile Monopoly','The invoice for accepting this award is already on its way.'],
  [7,'Keys to the Capital','The Revolving Throne','Frequent Occupier','The city has a wonderful view. Unfortunately, every gun in the galaxy has the same one.'],
  [1,'The Upside Down Map','Peer Review Pending','The Anti-Strategist','Somewhere there is a timeline in which this makes sense. Our funding ran out looking for it.'],
  [5,'Heat Death of the Universe','The Geological Survey','Eternity’s Favourite Child','Your turn has been carbon dated. The results are upsetting.'],
  [0,'Banana Republic','Fruit of the Crime','Enemy of the Peel','The royal fruit now travels in an armoured lunchbox.'],
  [4,'Held in Contempt','The Rules Barrister','Supreme Court Regular','Counsel, the rulebook would like to see other people.']
  ,[7,'Mutual Interest','Alliance Broker','Coalition Architect','Half of diplomacy is having someone else answer the door.']
  ,[8,'The Cavalry','The Lifeline','Galactic Guardian','You showed up when it counted. Someone owes you a beer.']
  ,[1,'Word of Honour','A Binding Promise','The Last Honest Delegate','Congratulations. I had almost deleted the word integrity from my vocabulary.']
  ,[3,'Settling Accounts','Grudge Collector','The Long Memory','You kept the receipt. And the warships.']
 ];
 function winners(counts){
  const high=Math.max(0,...counts);
  return high?counts.flatMap((n,i)=>n===high?[i]:[]):[];
 }
 function honours(g,finish){
  const out=[],name=i=>g.roster[i].name;
  (finish.counts||[]).forEach((votes,q)=>{
   const seats=winners(votes);
   if(!seats.length)return;
   const [title,category,joke]=questions[q],n=votes[seats[0]],tie=seats.length>1;
   const names=seats.map(name).join(' & ');
   out.push({title,category,icon:q,seats,evidence:(tie?'Joint award · ':'')+n+' vote'+(n===1?'':'s')+(tie?' each':'')+' · '+category,
    line:tie?title+'. A tie between '+seats.map(name).join(' and ')+'. The Council refuses to cut another trophy in half.':title+' goes to '+names+'. '+joke});
  });
  const groups=new Map();
  for(const e of g.log){
   if(e.status!=='aired')continue;
   const key=e.kind+'-'+e.seat;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(e);
  }
  const filed=Array.from(groups.values()).sort((a,b)=>b.length-a.length||a[0].number-b[0].number);
  const used=new Set(),recipients=new Set();
  function add(group){
   const {kind,seat,round}=group[0],n=group.length;
   if(out.length>=7||used.has(kind))return;
   if(g.teams&&kind>=12){
     const team=Alliance.teamAt(g.teams,seat),[title,line]=Alliance.categories[kind-12];
     out.push({title,category:'Alliance citation',icon:7,seats:team.seats,evidence:team.name+' · Round '+round,line:team.name+'. '+line});
     used.add(kind);team.seats.forEach(i=>recipients.add(i));return;
   }
   const row=citations[kind],title=row[Math.min(3,n)];
   const category=CouncilIncidents.types[kind][0];
   const evidence=category+' · '+n+' aired report'+(n===1?'':'s')+' · Round '+round;
   out.push({title,category,icon:row[0],seats:[seat],evidence,line:title+' goes to '+name(seat)+'. '+row[4]});
   used.add(kind);recipients.add(seat);
  }
  for(const group of filed)if(!recipients.has(group[0].seat))add(group);
  for(const group of filed)add(group);
  if(!g.teams&&out.length<7&&g.holder&&finish.winner===g.roster.findIndex(p=>p.speaker)&&finish.winner===g.roster.findIndex(p=>p.name===g.holder)){
   const i=finish.winner;
   out.push({title:'Absolute Monarchy',category:'Rare distinction',icon:8,seats:[i],evidence:'Speaker · Champion · Banana defence',line:name(i)+', you held the Speaker token, defended the Banana and won. We are running out of ways to say conflict of interest.'});
  }
  return out;
 }
 function build(g,finish,session){
  const awards=honours(g,finish),champ=g.roster[finish.winner],aired=g.log.filter(e=>e.status==='aired');
  const minutes=Math.max(0,Math.floor((finish.time-g.started)/60000)),h=Math.floor(minutes/60),m=minutes%60;
  const duration=(h?h+' hour'+(h===1?'':'s')+' and ':'')+m+' minute'+(m===1?'':'s');
  const grades=ChamberForecasts.judge(session),slides=[
   {type:'opening',kicker:'The Council reconvenes',title:'The Galactic Reckoning',detail:duration+' · Round '+g.round+' · '+finish.turnout+(finish.turnout===1?' ballot':' ballots'),
    line:duration+'. '+aired.length+' aired report'+(aired.length===1?'':'s')+'. The galaxy is finally at peace. Please keep your hands where the Council can see them.'}
  ];
  if(!g.teams&&grades.graded)slides.push({type:'predictions',kicker:'Office of inconvenient evidence',title:grades.hits+' of '+grades.graded+' correct',grades:grades.calls,line:ChamberForecasts.recap(session)});
  for(const a of awards)slides.push({...a,type:'award',kicker:a.category,detail:a.seats.map(i=>g.roster[i].name).join(' & '),mood:'intrigued'});
  g.roster.forEach((p,i)=>{
   const logs=aired.filter(e=>e.seat===i||(g.teams&&e.kind>=12&&e.other===i)),rank=1+g.vp.filter(v=>v>g.vp[i]).length;
   const wins=awards.filter(a=>a.seats.includes(i)),last=logs.at(-1),score=g.vp[i],winner=g.teams?g.teams[finish.winner].seats.includes(i):i===finish.winner;
   const title=wins[0]?.title||(winner?'Sovereign elect':logs.length?'Person of interest':p.speaker?'Presiding officer':'Clean file');
   const facts=[score+' VP',winner?'Winner':(g.vp.filter(v=>v===score).length>1?'Tied ':'')+'Rank '+rank,logs.length+' aired',wins.length+(wins.length===1?' honour':' honours')];
   const rival=g.roster[last?.other]?.name;
   const comment=[
     'The betrayal report'+(rival?' involving '+rival:'')+' has been forwarded to everyone you might ever shake hands with.',
     'The fleet disaster report is in. The navy is now recruiting people who can swim in a vacuum.',
     'The extortion report has been filed. We cannot afford to open it.',
     'A report from Mecatol Rex put you on the throne. I hope you enjoyed the view while it lasted.',
     'Your tactical judgement was formally questioned. Our review board would also like to know what the hell that was.',
     'Your turn made the minutes. It very nearly made the hours.',
     'Royal security flagged you as a threat to the Banana. Please empty your pockets. Slowly.',
     'Your case made it to the emergency docket. Legal would like their weekend back.',
     'An alliance made the record. The ink is under armed guard.',
     'A rescue was reported. The galaxy still has a pulse.',
     'Someone actually kept a deal. The transcription team asked me to double check.',
     'Revenge made the minutes. The appeals process is going to be spectacular.'
   ];
   const quiet=[
     'No complaints aired. Either excellent conduct or excellent document disposal.',
     'Nothing in the incident log made it to air. Our surveillance budget is under review.',
     'A clean file. Please pass your shredding technique on to the next delegation.',
     'No aired incidents. The clerk has drawn a small, suspicious question mark.',
     'No aired complaints. Somewhere, a very expensive lawyer is smiling.',
     'A quiet evening on the record. The prosecutor went home early.',
     'Nothing made the broadcast. You may collect your deposit at the door.',
     'We have no aired reports on you. I find that deeply inconvenient.'
   ];
   const review=last?'Round '+last.round+'. '+(comment[last.kind]||'Your alliance has been referred for mediation.'):wins.length?
    'No aired complaints. The table still put your name on '+wins[0].title+'.':quiet[i];
   slides.push({type:'review',seat:i,kicker:'Performance review · '+p.faction,title:p.name,detail:title,evidence:facts.join(' · '),
     line:p.name+', '+score+' victory point'+(score===1?'':'s')+'. '+review,mood:logs.length>1?'irritated':'suspicious'});
  });
  if(g.teams){
    const t=g.teams[finish.winner],score=Alliance.score(t,g.vp,g.roster);
    slides.push({type:'crown',seat:t.seats[0],seats:t.seats,kicker:finish.override?'House ruling':'Alliance victory',title:t.name,detail:score,
      line:t.name+' takes the galaxy! '+t.seats.map(i=>g.roster[i].name+' with '+g.vp[i]+' points').join(' and ')+'. Two champions. One throne. Sort out the seating yourselves. The Banana stays put.',mood:'gold'});
    return {slides,awards};
  }
  slides.push({type:'crown',seat:finish.winner,kicker:'The throne of Mecatol Rex',title:champ.name,detail:champ.faction+' · '+g.vp[finish.winner]+' VP',
    line:'Let the record stand. '+champ.name+', at the head of '+champ.faction+', has won the galaxy with '+g.vp[finish.winner]+' victory points. Rise, Emperor. May your reign be brief.',mood:'gold'});
  const before=g.holder,defence=session.bananaAtStake&&session.bananaHolderBeforeId===session.winnerId;
  const fruit=!before?['The vacant pedestal','No holder','No reigning holder was recorded. The sacred fruit remains in escrow.']:
   !session.bananaAtStake?['Title protected',before,before+' keeps the Golden Banana under the ancient and deeply convenient law of absence.']:
   defence?['The defence stands',champ.name,champ.name+' has defended the Golden Banana. The peel is intact. The line of succession remains, regrettably, unchanged.']:
   ['The passing of the peel',champ.name,before+', surrender the fruit. Your potassium privileges are hereby revoked. '+champ.name+', kneel and accept the Golden Banana. Try to look dignified.'];
  slides.push({type:'banana',kicker:'Order of the Golden Banana',title:fruit[0],detail:fruit[1],line:fruit[2],mood:'gold'});
  return {slides,awards};
 }
 return {questions,winners,honours,build};
})();
