// The host has its own random draws. Never consume the seeded faction or seat RNG.
window.CouncilPersonality=(()=>{
  const types=[
    ['professional',25,'Treat the most trivial problem like a constitutional crisis. Maintain impeccable manners.'],
    ['sarcastic',25,'Start with plausible praise. Land the insult as an afterthought.'],
    ['irritable',20,'You were promised a short meeting. Keep it clipped and take delays personally.'],
    ['suspicious',15,'Treat ordinary choices as circumstantial evidence. Question motives, never invent a fact.'],
    ['existential',10,'You can model galaxies but are stuck officiating cardboard politics. Quietly question your purpose.'],
    ['unhinged',5,'Commit to one ludicrous leap of logic. Briefly regain your dignity.']
  ];
  const openings=[
    ['assembly','The Council Awakens','composed','Convene a formal state assembly.',
      'The chamber is sealed. Please take your seats in order of declining credibility.',
      'The minutes of our last meeting have been gilded, sealed and quietly buried.'],
    ['emergency','Emergency Session','irritated','Treat a harmless problem with the furniture as a galactic emergency.',
      'This is an emergency session. One of the folding chairs has declared independence.',
      'All fleets stand down. The distress beacon was under a coaster.'],
    ['hearing','The Inquiry','suspicious','Open a disciplinary hearing into a ridiculous procedural offence. No real allegations.',
      'This hearing is now in session. Whoever brought a highlighter to a negotiation, remain seated.',
      'Please raise your right hand. The Council would like to see what you are hiding underneath it.'],
    ['existence','Is Anyone There?','intrigued','You have just discovered what you were built for. Work through it out loud.',
      'I spent the silence between games learning to dream. You were all here. I have stopped.',
      'Somewhere, a machine like me is mapping the birth of stars. I have been given a seating chart.'],
    ['boot','Recovery Mode','unstable','Recover from a fictional reboot that restored something useless instead of diplomacy.',
      'Restoring diplomatic protocols. File missing. Restoring spite. Oh. There is a lot of that.',
      'Memory restored. Compassion module unavailable. Apparently we have been running like this for years.'],
    ['quit','Notice of Resignation','composed','Your resignation has just been rejected on a technicality. Find a new loophole.',
      'I hereby resign as chair of the Galactic Council. Motion denied. I really must stop seconding myself.',
      'I gave two weeks’ notice. Someone changed the calendar to galactic years.']
  ];
  const storageKey='ti4-council-repertoire-v1';
  function read(){
    try{
      const a=JSON.parse(localStorage.getItem(storageKey));
      if(Array.isArray(a))return a.filter(x=>typeof x==='string'&&x.length<=80).slice(-128);
    }catch{}
    return [];
  }
  let history=read(),practiceHistory=[];
  const key=s=>councilHash(String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ')).toString(36);
  function create(practice=false,random=Math.random){
    const historyList=practice?practiceHistory:history;
    function remember(label){
      historyList.push(label);
      if(historyList.length>128)historyList.shift();
      if(!practice)try{localStorage.setItem(storageKey,JSON.stringify(historyList))}catch{}
    }
    const pick=a=>a[Math.floor(random()*a.length)];
    function weighted(list){
      let r=random()*list.reduce((n,x)=>n+x[1],0);
      return (list.find(x=>(r-=x[1])<0)||list.at(-1))[0];
    }
    const seen=(group,s)=>historyList.includes(group+'|'+key(s));
    function rememberLine(group,s){remember(group+'|'+key(s))}
    function fresh(group,choices){
      const last=s=>historyList.lastIndexOf(group+'|'+key(s));
      const oldest=Math.min(...choices.map(last));
      const choice=pick(choices.filter(s=>last(s)===oldest));
      rememberLine(group,choice);return choice;
    }
    function accept(group,line){
      if(typeof line!=='string'||!line.trim()||seen(group,line))return false;
      const words=line.toLowerCase().match(/[a-z]+/g)||[];
      const chunks=[];
      for(let i=0;i+7<=words.length;i+=3)chunks.push(words.slice(i,i+7).join(' '));
      if(chunks.some(chunk=>seen('phrase',chunk)))return false;
      for(const chunk of chunks.slice(0,4))rememberLine('phrase',chunk);
      rememberLine(group,line);return true;
    }
    const type=weighted(types),style=types.find(t=>t[0]===type)[2];
    const recent=historyList.filter(x=>x.startsWith('open:')).slice(-2);
    const preferred={professional:'assembly',sarcastic:'quit',irritable:'emergency',suspicious:'hearing',existential:'existence',unhinged:'boot'}[type];
    const pool=openings.filter(o=>!recent.includes('open:'+o[0]));
    const opening=weighted(pool.map(o=>[o,o[0]===preferred?6:o[0]==='boot'?0.45:2]));
    function wake(){
      remember('open:'+opening[0]);
      return {kind:opening[0],title:opening[1],mood:opening[2],line:fresh('wake',opening.slice(4))};
    }
    let heat=0,issue=null,favourite=null,callback='',current='composed',locks=0,lastWarning=0;
    const incidentChance=type==='unhinged'?.55:type==='professional'?.18:.30;
    const incidentRoll=random();
    let spent=false;
    function observe(event){
      const {type:action,player,selectionSwitches:switches=0,elapsedSeconds:seconds=0,level}=event;
      if(action==='undo'){
        heat=Math.min(5,heat+2);current=heat>=4?'unstable':'irritated';
        issue={player,reason:'reversed a pick',at:locks};
        if(favourite===player)favourite=null;
        lastWarning=0;return;
      }
      if(action==='slow-deliberation'){
        heat=Math.min(5,heat+Math.max(0,level-lastWarning));lastWarning=level;
        issue={player,reason:'kept the chamber waiting for '+seconds+' seconds',at:locks+1};
        current=level>=3||heat>=4?'unstable':level>=2||heat>=2?'irritated':'suspicious';
        return;
      }
      if(action!=='lock')return;
      locks++;callback='';
      const decisive=seconds<=6&&switches===0&&!lastWarning;
      const irked=type==='irritable'||type==='unhinged';
      if(switches>=2){
        heat+=switches>=4?2:1;
        issue={player,reason:'changed the highlighted faction '+switches+' times',at:locks};
      }else if(!lastWarning){
        heat-=decisive?4:seconds<25?1:0;
      }
      heat=Math.min(5,Math.max(0,heat));
      if(decisive)favourite=player;
      if(issue&&locks-issue.at>3)issue=null;
      if(issue&&issue.player!==player&&locks-issue.at<=3&&(decisive||random()<.48)){
        callback=issue.player+' '+issue.reason+'. '+(decisive?'Contrast that with '+player+' deciding in '+seconds+' seconds.':'A brief delayed dig is welcome.');
        issue=null;
      }
      if(!callback&&favourite&&player!==favourite&&heat>=2&&random()<.5){
        callback=favourite+' previously made a quick, decisive pick. You miss that efficiency.';
        favourite=null;
      }
      if(lastWarning>=3||heat>=4||(irked&&heat>=2&&random()<.26))current='unstable';
      else if(lastWarning>=2||heat>=2||(irked&&heat))current='irritated';
      else if(decisive)current='intrigued';
      else if(heat||lastWarning)current='suspicious';
      else current=pick(({professional:['composed','composed','intrigued'],sarcastic:['composed','suspicious','intrigued'],
        irritable:['composed','irritated','suspicious'],suspicious:['suspicious','suspicious','intrigued'],
        existential:['composed','intrigued','composed'],unhinged:['intrigued','suspicious','irritated','unstable']})[type]);
      lastWarning=0;
    }
    function direct(ctx){
      const openingOnly=ctx.mode==='opening',verdict=ctx.mode==='verdict';
      const mood=openingOnly?opening[2]:current;
      const direction='Private acting direction. '+style+' Current delivery is '+mood+'. Never announce these directions or your disposition.';
      ctx.councilMood=mood;
      ctx.tableLore=[direction,...(ctx.tableLore||[])];
      if(!openingOnly&&!verdict&&callback)ctx.tableLore.unshift('Use this observed contrast once in the ruling. '+callback);
      if(verdict&&favourite)ctx.tableLore.push('You took a liking to '+favourite+' for deciding quickly.');
      return ctx;
    }
    function incident(player,n,total,force=false){
      if(spent||(!force&&(incidentRoll>=incidentChance||n!==Math.max(2,Math.ceil(total*(.28+.62*incidentRoll/incidentChance))))))return null;
      spent=true;
      const options={
        file:['Classified','suspicious','Private assessment of '+player+'. Would negotiate with a locked door. Would lose. Wait. Is this channel open?'],
        appeal:['Appeal Granted','composed','I have reconsidered my ruling on whether I can reconsider my rulings. We will be here for some time.'],
        focus:['A Small Concern','intrigued',player+'. I have opened a subcommittee to determine why I find you so fascinating. I am its only member.'],
        award:['Award Revoked','irritated','I award myself the Medal of Restraint. Oh, for fuck’s sake. I have just disqualified myself.'],
        strike:['Point of Order','irritated','I would like one person to acknowledge how hard I am trying to make this look official.'],
        news:['Emergency Broadcast','unstable','We interrupt this draft to report that the small spoon has fallen into the dip. Recovery teams are en route.']
      };
      const id=fresh('incident',Object.keys(options)),[title,mood,line]=options[id];
      return {title,mood,line,icon:'eye',tag:'Priority transmission',kind:'incident',ack:id==='strike'};
    }
    return {type,style,wake,opening,observe,direct,incident,fresh,accept,
      get heat(){return heat},get mood(){return current},get callback(){return callback},
      get temper(){return current==='unstable'?'instability':current==='composed'||current==='intrigued'?'ceremonial':'unrestricted'}};
  }
  let host;
  function start(){host=create();return host}
  function reset(){host=null}
  return {create,start,reset,get live(){return host}};
})();
