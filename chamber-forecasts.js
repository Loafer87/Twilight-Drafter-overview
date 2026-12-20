// A prediction follows a faction within one draft. Renaming a player or merging
// aliases therefore leaves the forecast attached to the original pick.
window.ChamberForecasts=(()=>{
  const labels=['Predicted winner','First betrayal','Biggest disaster'];
  const esc=councilEscape;
  const roleLines={
    Military:['While the table counts ships, somebody will remember to count points.','The ceasefire will last until the carrier gets there.','The fleet will be magnificent. The score will be a separate matter.'],
    Political:['Watch who writes the agenda while everyone else is yelling.','That promise is going to need a very good lawyer.','A unanimous vote is coming. It will be against them.'],
    Economic:['Every bargain gets them a little closer to the throne.','Someone is about to discover the cancellation fee.','All that money and still one command token short.'],
    Tech:['The breakthrough will come just after everyone stops paying attention.','Expect a sudden revision to the research agreement.','A beautiful tech tree. Shame about the objectives.'],
    Beginner:['The table will dismiss the obvious play until it wins the game.','That friendly little carrier has a suspicious number of troops.','One more planet. What could possibly go wrong?'],
    'High Skill':['One absurd move will make the whole table reach for the rulebook.','Read the fine print before you let that fleet through.','The plan requires six perfect moves. I give it two.']
  };
  const specials={
    'base-0':['One round it’s a garden. The next it’s a scoring engine.','The peace offering will take root in somebody else’s home system.','I foresee a lawn with more infantry than victory points.'],
    'base-3':['It’s hard to stop a scoring push when the sun is parked outside.','“Just passing through,” says the delegation towing a star.','A War Sun is a very expensive way to miss an objective.'],
    'base-4':['Follow the trade goods. They all seem to be going the same way.','Expect a very competitive rate on a second, conflicting promise.','Everyone gets rich. Somehow the cats still get the bill.'],
    'base-6':[null,'The border agreement may have neglected to mention wormholes.',null],
    'base-8':[null,'The first trade deal is going to get taxed at gunpoint.',null],
    'base-10':[null,'That joint research agreement looks suspiciously like an invasion.',null],
    'base-12':['The universities may finish the exam while the rest of you argue over seating.',null,null],
    'base-13':[null,null,'There are other planets. Someone please tell the Winnu.'],
    'base-16':[null,'I predict a handshake with one hand and an action card in the other.',null],
    'pok-6':[null,'The Cabal will take custody of a fleet that was promised safe passage.',null],
    'te-5':[null,'I suspect a change of identity will void the warranty on that treaty.',null]
  };
  const generic=[
    ['One quiet public objective at a time, right under everyone’s nose.','The loudest argument at this table will be excellent cover.','Watch the scoreboard the moment everyone looks at Mecatol.'],
    ['The map will change before the handshake is over.','Somebody will be quoting the exact wording of a deal by round two.','I give that first treaty the life expectancy of a bowl of chips.'],
    ['I see a heroic last stand on a planet nobody needed.','The strategy is flawless, provided everyone else stays perfectly still.','A tactical masterpiece is about to become a very long explanation.']
  ];
  function make(rows,seed){
    const rng=rngFrom(seed+'|chamber|'+rows.map(r=>r.f.id).join('|'));
    const choose=list=>list[Math.floor(rng()*list.length)];
    const calls=[];
    for(let k=0;k<3;k++){
      const pool=rows.filter(r=>!calls.some(c=>c.faction===r.f.name)||k>=rows.length&&r.f.name!==calls[0].faction);
      const weights=pool.map(({f,speaker,holder,history:h,tribunal:t})=>{
        if(k===0)return 1+Number(!!speaker)*.35+Number(!!holder)*.45+Math.min(1,(h?.wins||0)/((h?.games||0)+2))+Math.min(.5,(h?.factions?.[f.name]||0)*.14);
        if(k===1)return 1+Number(['Political','Economic','High Skill'].includes(f.tag))*.6+Number(['base-8','base-16','base-6'].includes(f.id))*.65;
        return 1+(t?.second?1.8:t?.used?1:0)+Number(f.tag==='High Skill')*.6;
      });
      let ticket=rng()*weights.reduce((a,b)=>a+b,0);
      const idx=weights.findIndex(w=>(ticket-=w)<0);
      const r=pool[Math.max(0,idx)],h=r.history;
      const options=[specials[r.f.id]?.[k],roleLines[r.f.tag]?.[k],choose(generic[k])].filter(Boolean);
      if(k===0&&r.holder)options.unshift('I suspect the Golden Banana is staying exactly where it is.');
      if(k===0&&h?.winStreak>1)options.unshift(h.winStreak+' straight wins. At what point do you people intervene?');
      if(k===0&&r.speaker)options.push('First word at the table. My money says the last word, too.');
      if(k===2&&r.tribunal?.used)options.unshift(r.tribunal.second?'The next of kin have already requested a second opinion.':'The Mulligan fixed the hand. The commanding officer remains a concern.');
      calls.push({faction:r.f.name,line:rng()<.58?options[0]:choose(options)});
    }
    return calls;
  }
  function judge(s){
    const actual=[s.players.find(p=>p.profileId===s.winnerId)?.faction,s.chamberResults?.betrayal,s.chamberResults?.disaster];
    const seat=f=>s.players.find(p=>p.faction===f);
    const calls=(s.forecasts||[]).map((c,i)=>{
      const found=seat(actual[i]),known=s.status==='complete'&&(found||actual[i]==='none');
      return {...c,label:labels[i],name:seat(c.faction)?.name||c.faction,actual:known?(found?.name||'Nobody'):'',
        hit:known?actual[i]===c.faction:null};
    });
    const hits=calls.filter(c=>c.hit).length,graded=calls.filter(c=>c.hit!==null).length;
    return {calls,hits,graded};
  }
  function recap(s){
    const {calls,hits,graded}=judge(s);
    if(!graded)return '';
    const w=calls[0],b=calls[1],d=calls[2];
    const score=graded>1?' I called '+hits+' out of '+graded+'.':'';
    if(!w.hit&&d?.name===w.actual)return 'I picked '+w.name+' to win and called '+w.actual+' the biggest disaster. '+w.actual+' won. I would like the minutes destroyed.'+score;
    if(!w.hit)return 'I backed '+w.name+'. '+w.actual+' won with '+s.players.find(p=>p.profileId===s.winnerId)?.faction+'. Apparently I owe the table an apology. That was it.'+score;
    if(graded>1&&hits===graded)return 'I called all '+graded+' correctly, including '+w.name+' to win. If you could act surprised, I’d appreciate it.';
    if(b?.hit===false&&b.actual!=='Nobody')return 'I called the win for '+w.name+'. I did not see '+b.actual+' breaking the first deal. Neither, presumably, did the other party.'+score;
    return 'I called '+w.name+' to win. '+w.name+' won. Please pause for a moment to appreciate how rarely you follow instructions.'+score;
  }
  function callback(seats,recorded){
    const present=new Set(seats.map(p=>p.id).filter(Boolean));
    const game=recorded.find(s=>s.forecasts?.length===3&&s.players.filter(p=>present.has(p.profileId)).length>=2&&present.has(s.winnerId));
    if(!game)return null;
    const {calls,hits,graded}=judge(game);
    const [winner,traitor,disaster]=calls;
    if(!winner.actual)return null;
    const title=hits===graded?'As I predicted':'A minor correction';
    let line;
    if(!winner.hit&&disaster.name===winner.actual){
      line=winner.actual+', congratulations. Last session I named you the biggest disaster. Then you won. I’ve moved the word disaster to my own file.';
    }else if(!winner.hit){
      line='Before we start, a correction. I had '+winner.name+' down to win. '+winner.actual+' won instead. The clerk responsible for that forecast has been promoted to scapegoat.';
    }else if(traitor.hit){
      line='I predicted '+winner.name+' would win and '+traitor.name+' would break the first deal. Both happened. '+traitor.name+', why the hell did they trust you?';
    }else if(disaster.hit){
      line='The last time I backed '+winner.name+' and flagged '+disaster.name+' as a disaster, both delivered. One of you may put that on a résumé.';
    }else{
      line='My previous pick for the throne was '+winner.name+'. Correct. I have scheduled a moment of silence for everyone who laughed at the time.';
    }
    return {tag:'Council predictions  ·  '+hits+' / '+graded+' correct',title,line,icon:'compass',mood:hits===graded?'intrigued':'irritated'};
  }
  function archive(s){
    if(!s.forecasts?.length)return '';
    const {calls,hits,graded}=judge(s);
    return `<details class="cc-archive"><summary>Council predictions · ${graded?hits+' / '+graded+' correct':'On record'}</summary>
      ${calls.map(c=>`<p><b>${c.label}</b> · ${esc(c.name)} ${c.hit===null?'':c.hit?' · Correct':' · Actual · '+esc(c.actual)}</p>`).join('')}
      ${graded?'<blockquote>'+esc(recap(s))+'</blockquote>':''}</details>`;
  }
  function fields(s){
    if(!s.forecasts?.length)return '';
    return ['betrayal','disaster'].map((key,i)=>{
      const current=s.chamberResults?.[key];
      return `<label><span>${labels[i+1]} <small>optional</small></span><select id="cc-${key}"><option value="">Unscored</option><option value="none" ${current==='none'?'selected':''}>Nobody</option>${s.players.map(p=>`<option value="${esc(p.faction)}" ${current===p.faction?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label>`;
    }).join('');
  }
  function readFields(s){
    const value=key=>{
      const f=$('#cc-'+key)?.value;
      return f==='none'||s.players.some(p=>p.faction===f)?f:'';
    };
    return {betrayal:value('betrayal'),disaster:value('disaster')};
  }
  return {make,judge,recap,callback,archive,fields,readFields};
})();
