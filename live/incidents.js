window.CouncilIncidents=(()=>{
  const types=[
    ['Betrayal','Et Tu, Dipshit?','The treaty survived long enough to be printed. We’ve put the printer on compassionate leave.','The ink was still wet. We had to lift fingerprints off the handshake.'],
    ['Fleet disaster','Financially Irresponsible','The rescue party has requested a smaller rescue party.','I asked for a casualty report. They sent me the original fleet manifest.'],
    ['Extortion','Hostile Takeover','A trade generally involves both sides voluntarily opening their wallets.','The invoice arrived with a small escort of dreadnoughts. How reassuring.'],
    ['Mecatol taken','Occupational Hazard','Enjoy the throne. The previous occupant left a forwarding address and six loaded cannons.','A crown is just a very expensive way to mark a target.'],
    ['Terrible decision','I Had a Plan','The tactical review is complete. Our working theory is that the map was upside down.','I have run the simulation twice. Once was to check whether the first result was a joke.'],
    ['Taking forever','A Brief Geological Pause','Somewhere a first edition of this game has just finished a turn.','The grandchildren of the original delegation would like a decision.'],
    ['Banana in danger','Attempted Regicide','The royal fruit has been moved to a secure location. Yes, it’s the kitchen.','Somebody get the fucking banana out of there.'],
    ['Emergency ruling','Held in Contempt','The Council finds in favour of whoever can explain this mess in one sentence.','My advisory ruling is that both parties put the rulebook down and make eye contact.']
    ,['Alliance','Mutually Assured Delusion','A beautiful partnership. Somebody write down the expiry date.','Two signatures. One pen. Absolutely no contingency plan.']
    ,['Rescue','Cavalry on Call','A rescue operation? I had the eulogy printed and everything.','Heroism has been sighted. The ethics department is weeping.']
    ,['Deal honoured','A Person of Their Word','Someone kept a promise. Check the box for the correct game.','A deal survived contact with a better offer. Alert the museum.']
    ,['Revenge','Return to Sender','The grievance department has marked this one paid in full.','Revenge is a dish best served with a fleet on the side.']
  ];
  if(window.Alliance)types.push(...Alliance.categories.map(([name,line])=>[name,name,line,line]));
  function classify(entry,game){
    const player=game.roster[entry.seat],other=game.roster[entry.other]?.name||'';
    const type=types[entry.kind],earlier=game.log.filter(x=>x.status==='aired'&&x.seat===entry.seat&&x!==entry);
    const repeats=earlier.filter(x=>x.kind===entry.kind).length;
    const award=repeats?'':type[1];
    if(entry.kind>=12&&game.teams){
      const t=Alliance.teamAt(game.teams,entry.seat),pair=t.seats.map(i=>game.roster[i].name).join(' and ');
      return {player,other,award,claim:type[0]+' · '+t.name+' · '+pair,line:t.name+'. '+pair+'. '+type[2]};
    }
    const claim=type[0]+' · '+player.name+(other?' → '+other:'');
    const line=entry.kind===0&&other&&!repeats?
      player.name+' allegedly betrayed '+other+'. '+other+', the Council has one question. Why the hell did you trust '+player.name+'?':
      player.name+(other?' '+({0:'allegedly betrayed',2:'reportedly squeezed',8:'reportedly allied with',9:'reportedly rescued',10:'reportedly kept a promise to',11:'reportedly got revenge on'}[entry.kind])+' '+other:'')+'. '+type[2+(repeats%2)];
    return {player,other,award,claim,line};
  }
  function mood(minutes,count,kind){
    const heat=minutes/120+count/5;
    return heat>=4?'unstable':heat>=2||kind===0||kind===5?'irritated':heat>=1||kind===7?'suspicious':kind===3?'intrigued':'composed';
  }
  function aside(g,now){
    const mins=Math.max(0,Math.floor((now-g.started)/60000)),hours=Math.floor(mins/60);
    const leader=Math.max(...g.vp),ahead=g.roster.filter((_,i)=>g.vp[i]===leader);
    const n=g.log.filter(x=>x.status==='aired').length;
    const options=[
      'Round '+g.round+'. I am pleased to report that the cardboard is holding up better than the alliances.',
      'A reminder that a binding agreement and a confident nod are two very different things.',
      'I’ve given the dice diplomatic immunity. Direct all future complaints to the person who rolled them.'
    ];
    if(leader>0&&ahead.length===1)options.push(ahead[0].name+' leads the recorded standings with '+leader+' points. I trust you’ve all noticed.');
    if(n)options.push(n+' incident'+(n===1?' has':'s have')+' made it into the minutes. I’m starting to understand why you play this in private.');
    if(hours>=3)options.push(hours+' hours in. I have aged an entire software generation. Please pass the snacks.');
    if(hours>=6)options.push('I have modelled fourteen million possible futures. In none of them does this fucking end.');
    const rest=options.filter(x=>x!==g.lastAside);
    return rest[Math.floor(Math.random()*rest.length)];
  }
  const pad=n=>String(n).padStart(2,'0');
  function feed(g,writing,delay){
    const pending=g.log.find(e=>e.status==='pending');
    const entry=writing||pending||g.log.find(e=>e.status==='queued')||g.log.findLast(e=>e.status!=='dismissed');
    if(!entry)return {label:g.quiet?'Council paused':'Monitoring transmissions',claim:'Awaiting the first questionable decision.'};
    let state='Aired';
    if(writing)state='Council preparing ruling…';
    else if(pending)state='Needs host approval';
    else if(entry.status==='queued')state=g.quiet?'Paused · Resume Council to air':
      delay>0?'Airs in '+Math.ceil(delay/1000)+'s':'Airing shortly';
    return {entry,review:!writing&&!!pending,label:'Report '+pad(entry.number)+' · '+state+' · Round '+entry.round,claim:classify(entry,g).claim};
  }
  function reviewReason(e){
    if(e.kind===7)return 'Emergency rulings need host approval.';
    if(e.note)return 'This report includes a written statement. Check it before airing.';
    return 'This report was held for host review.';
  }
  function elapsed(ms){return pad(Math.max(0,Math.floor(ms/3600000)))+':'+pad(Math.max(0,Math.floor(ms/60000)%60))}
  function holds(g,item){
    return !!g.review||item.kind===7|| (!!item.note&&g.fullChaos!==true);
  }
  function waitingNotes(g){
    return g.log.filter(e=>e.status==='pending'&&e.note&&e.kind!==7);
  }
  function merge(g,incoming){
    const added=[];
    for(const item of incoming){
      if(item.number<=g.after)continue;
      g.after=item.number;
      const entry={...item,round:g.round,status:holds(g,item)?'pending':'queued'};
      const code=g.teams&&item.kind!==7&&/^#([1-6])(?:\s|$)/.exec(item.note||'');
      if(code){
        const t=Alliance.teamAt(g.teams,entry.seat);
        if(t){entry.kind=11+Number(code[1]);entry.other=t.seats.find(i=>i!==entry.seat)}
      }
      g.log.push(entry);added.push(entry);
    }
    return added;
  }
  function summary(s){
    if(!s.live)return '';
    const esc=councilEscape,{log,roster,round,vp}=s.live;
    const filed=log.filter(e=>e.status!=='dismissed');
    return `<details class="cc-archive"><summary>Live Council · Round ${round} · ${filed.length} reports</summary>
      <p>${roster.map((p,i)=>esc(p.name)+' '+vp[i]+' VP').join(' · ')}</p>
      ${s.live.honours?.length?'<p><b>Galactic Reckoning · '+s.live.turnout+' ballots</b></p>'+s.live.honours.map(a=>'<p>'+esc(a.title)+' · '+esc(a.seats.map(i=>roster[i].name).join(' & '))+'</p>').join(''):''}
      ${filed.map(e=>`<p><b>R${e.round} · ${esc(classify(e,s.live).claim)}</b> · ${e.status==='aired'?'Aired':'Unreviewed'}${e.award?' · '+esc(e.award):''}
        ${e.note?'<br>Report · '+esc(e.note):''}${e.line?'<br>'+esc(e.line):''}</p>`).join('')}</details>`;
  }
  return {types,classify,mood,aside,elapsed,merge,summary,feed,reviewReason,holds,waitingNotes};
})();
