// All jokes are selected on the TV. A phone cue never becomes a report or an award.
window.CouncilDirector=(()=>{
  const files=[
    ['Negotiations suspended','Trade talks enter another geological era',
      'I have watched two entire civilizations rise and fall while you negotiated one trade good. Take the fucking deal.',
      'The other party has died of natural causes. Their grandchildren would like to know if the offer still stands.',
      'The Council has run the numbers. You could have conquered the planet in the time it took to haggle over it.'],
    ['Strategic emergency','Experts still searching for the plan',
      'I gave your move to our finest tactical simulator. It asked if you were playing on behalf of the other team.',
      'Your plan has finally brought the galaxy together. Every single delegation has agreed to let you finish doing it.',
      'I was prepared to defend that decision. Then somebody brought me a photograph of the board.'],
    ['Treaty in critical condition','Diplomatic immunity revoked',
      'Please step away from the handshake. We need to dust it for fingerprints and establish a time of death.',
      'Our translators have identified a new meaning of the word promise. Apparently it means until my next tactical action.',
      'I am legally required to remind your neighbours that a pinky swear is only binding if both parties possess a spine.'],
    ['Fleet presumed missing','Admiralty requests smaller funeral',
      'Your fleet has successfully occupied the little plastic bag it came in. A remarkable return to home territory.',
      'The admiralty requested a moment of silence. Unfortunately the entire fleet has already been silent for quite some time.',
      'I sent a rescue ship. It came back with a single die and a formal complaint about your leadership.'],
    ['Protect the fruit','Golden Banana placed in custody',
      'Step away from the Golden Banana. That fruit has seen more legitimate transfers of power than this entire bloody table.',
      'The royal fruit now has a security detail. The security detail has asked to be stationed somewhere less dangerous, like a supernova.',
      'The Banana has invoked diplomatic immunity. It will be making no further comment until somebody finds it a competent bodyguard.'],
    ['Time itself has filed a complaint','Local turn visible from deep space',
      'I have just received light from a star that exploded when you started this turn. Pick a fucking system.',
      'The timer has stopped counting up. It is now displaying a small photograph of its family.',
      'We have reached the point where explaining why this is a difficult decision has taken longer than making either decision.']
  ];
  const hostile=[0,2,11],verbs={0:'betrayed',2:'extorted',11:'got revenge on'};
  function history(g){
    // Fictional evidence exists only at the rehearsal table.
    if(g.practice)return g.roster.length>=3?[{a:1,b:2,kind:0,round:3,title:'Active rivalry',past:true}]:[];
    try{
      const store=councilLoadStore(),session=store.sessions.find(x=>x.id===g.session);
      if(!session)return [];
      const ids=g.roster.map(p=>session.players.find(x=>x.faction===p.faction)?.profileId);
      return CrewLedger.build({...store,sessions:store.sessions.filter(x=>x.id!==g.session)}).edges.flatMap(edge=>{
        if(edge.heat<=0)return [];
        const entry=edge.entries.findLast(x=>hostile.includes(x.kind));
        if(!entry)return [];
        const a=ids.indexOf(entry.a.id),b=ids.indexOf(entry.b.id);
        return a>=0&&b>=0&&a!==b?[{a,b,kind:entry.kind,title:edge.title,round:entry.round,past:true}]:[];
      });
    }catch{return []}
  }
  function score(g){
    const lead=Math.max(...g.vp);
    return lead>=8||g.round>=5?2:lead>=5||g.round>=3?1:0;
  }
  function open(g){
    const saved=history(g),recent=new Map(),name=i=>g.roster[i].name;
    function grudges(){
      const current=g.log.filter(e=>e.status==='aired'&&e.confirmed&&hostile.includes(e.kind)&&
        Number.isInteger(e.other)&&g.roster[e.other]&&e.other!==e.seat)
        .reverse().map(e=>({a:e.seat,b:e.other,kind:e.kind,round:e.round,title:'Unfinished business'}));
      return [...saved,...current];
    }
    function pick(key,lines){
      const choices=lines.filter(x=>x!==recent.get(key));
      const line=choices[Math.floor(Math.random()*choices.length)];
      recent.set(key,line);return line;
    }
    function evidence(x){
      return name(x.a)+' '+verbs[x.kind]+' '+name(x.b)+' in round '+x.round+
        (x.past?' of a previous game.':' of this game.');
    }
    function docket(i){return grudges().find(x=>x.a===i||x.b===i)}
    function cue(c){
      const {i,kind,mode}=c;
      if(!Number.isInteger(i)||!g.roster[i]||!Number.isInteger(kind)||!files[kind]||
        !['roast','news','nuclear','grudge'].includes(mode))return null;
      const rival=docket(i);
      if(mode==='grudge'){
        if(!rival)return null;
        return {style:'rival',sound:'duel',mood:'suspicious',tag:rival.title,
          title:name(rival.a)+' vs '+name(rival.b),line:evidence(rival)+' '+pick('rival',[
            'In the interests of peace, the Council has seated a qualified divorce lawyer between you.',
            'I was going to let this go. Then I remembered how much I enjoyed reading the minutes.',
            'Before either of you says we have moved on, I would like that statement in writing.'])};
      }
      const [alarm,headline,...lines]=files[kind],nuke=mode==='nuclear',news=mode==='news';
      const opener=nuke?pick('alarm',['Emergency session convened. ','All proceedings suspended. ','Priority override. The Council has seen enough. ']):news?'This just in. ':'';
      const intro=kind===1&&Math.random()<.4?name(i)+', speaking for '+g.roster[i].faction+', ':name(i)+', ';
      const joke=pick('topic'+kind,lines);
      return {style:mode,sound:nuke?'override':news?'dispatch':'gavel',mood:nuke?'unstable':news?'intrigued':'irritated',
        tag:nuke?'Emergency session':news?'Breaking news':'Council censure',
        title:nuke?alarm:news?headline:name(i)+' has the floor',
        line:opener+intro+joke.charAt(0).toLowerCase().replace(/^i$/,'I')+joke.slice(1)};
    }
    function incident(e){
      if(!e||g.bulletins===false)return null;
      const rival=hostile.includes(e.kind)&&grudges().find(x=>x.a===e.seat&&x.b===e.other||x.b===e.seat&&x.a===e.other);
      if(rival){
        const offence={0:'a betrayal',2:'extortion',11:'an act of revenge'}[rival.kind];
        const when='round '+rival.round+(rival.past?' of a previous game':' tonight');
        const prefix=pick('callback',[
          'I have the file right here. '+offence.charAt(0).toUpperCase()+offence.slice(1)+', '+when+'. ',
          'Remember '+when+'? The Archives still have the paperwork on '+offence+'. ',
          'Same two delegates. I last had this file open for '+offence+' in '+when+'. '
        ]);
        return {style:'rival',sound:'duel',mood:'irritated',tag:'Rivalry alert · '+rival.title,prefix,
          response:e.kind===0&&rival.a===e.seat&&rival.kind===0?
            name(e.other)+', did you really think the word promise meant something different this time?':null};
      }
      if([0,1,3,6,11].includes(e.kind))return {style:'news',sound:'dispatch',tag:'Breaking news'};
      return null;
    }
    return {cue,incident,grudges,level:()=>score(g)};
  }
  return {open,score};
})();
