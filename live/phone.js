(()=>{
  const L=CouncilLink,store='ti-host-controller-v1',get=s=>document.querySelector(s);
  const main=get('main'),status=get('#status'),leave=get('#leave');
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  let creds,s,tab='Scores',link,timer,dead=false,pending=null,version=0,last='',lastScreen,notice='',noticeUntil=0;
  const fragment=location.hash.slice(1);
  if(fragment){
    history.replaceState(null,'',location.pathname);
    if(/^[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(fragment)){
      const [id,secret]=fragment.split('.');
      creds={id,secret,token:L.random(32),pin:String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0')};
      try{
        const prev=JSON.parse(sessionStorage.getItem(store));
        if(prev?.id===id&&prev.secret===secret)creds=prev;
        sessionStorage.setItem(store,JSON.stringify(creds));
      }catch{}
    }
  }else try{creds=JSON.parse(sessionStorage.getItem(store))}catch{}
  if(!creds){status.textContent='No active link';return}
  link=L.link(creds.id,creds.token,creds.secret);
  const buttons=[];
  const button=(label,c,style='',aria='',disabled=false)=>{
    const n=buttons.push(c)-1;
    return '<button data-id="'+n+'" class="'+style+'" '+(aria?'aria-label="'+esc(aria)+'"':'')+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
  };
  function step(i,n,name,label,tint){
    const key=i==='round'?'round':'VP for '+name;
    const act=delta=>({op:'step',i,delta,before:n});
    return '<div class="row" style="--tint:'+(/^#[a-fA-F0-9]{6}$/.test(tint)?tint:'#ffdc99')+'"><div class="name">'+esc(name)+'<span>'+esc(label)+'</span></div><div class="control">'+
      button('−',act(-1),'','Decrease '+key,n<=(i==='round'?1:0))+'<strong>'+esc(n)+'</strong>'+
      button('+',act(1),'','Increase '+key,n>=(i==='round'?99:30))+'</div></div>';
  }
  const roster=()=>s.players.map((p,i)=>step(i,s.final?s.final[i]:p.vp,p.name,s.teams?Alliance.teamAt(s.teams,i).name+' · '+p.faction:p.faction,p.tint)).join('');
  const options=(label,key,items)=>'<label>'+label+'<select data-key="'+key+'">'+items.map(([value,text])=>
    '<option value="'+value+'" '+(String(value)===String(s[key])?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
  function reports(){
    return s.log.map((e,i)=>({...e,index:i})).reverse().sort((a,b)=>(a.status==='aired')-(b.status==='aired')).map(e=>{
      const action=op=>({op,i:s.phase==='sheet'?e.index:e.i,number:e.number,before:e.confirmed,status:e.status});
      return '<article><small>Case '+e.number+' · Round '+e.round+' · '+esc(e.status)+'</small><h3>'+esc(e.claim)+'</h3>'+
        (e.note?'<p>“'+esc(e.note)+'”</p>':'')+'<div class="buttons">'+(e.status==='aired'?
        button(e.confirmed?'Confirmed · Undo':'Confirm for Archives',action('verify')):button('Air report',action('air'),'primary','',!!s.air)+button('Dismiss',action('dismiss'),'danger'))+'</div></article>';
    }).join('')||'<section><h2>No incidents yet</h2><p>The Council finds this highly suspicious.</p></section>';
  }
  function settings(){
    const toggle=(key,label)=>'<label>'+label+button(s[key]?'On':'Off',{op:'setting',key,before:s[key]},s[key]?'primary':'',label+(s[key]?' on':' off'))+'</label>';
    const waiting=s.waitingNotes?s.waitingNotes.split(',').length:0;
    const audio=(key,title)=>'<label>'+title+button(s[key]?'On':'Off',{op:key,before:s[key]},s[key]?'primary':'',title+(s[key]?' on':' off'))+'</label>'+
      '<label>'+title+' <output>'+s[key+'Volume']+'%</output><input type="range" aria-label="'+title+' volume" min="'+(key==='music'?5:50)+'" max="'+(key==='music'?100:150)+'" step="5" data-key="'+key+'Volume" value="'+s[key+'Volume']+'"></label>';
    return '<section><small>TV audio</small>'+audio('voice','Council voice')+audio('music','Music')+toggle('adaptive','Dynamic soundtrack')+
      '<p>'+(!s.music?'Turn on music to hear the score.':s.adaptive?'Score · '+['Opening','Escalation','Endgame'][s.level]:'Original score')+'</p></section>'+
      '<section><small>House rules</small>'+toggle('review','Review all reports')+
      (typeof s.fullChaos==='boolean'?(s.review?'<p>Turn off Review all reports to enable Full Chaos Mode.</p>':
        toggle('fullChaos','Full Chaos Mode')+
        '<p>Automatically air new written grievances for this table. Emergency rulings still need approval.</p>'+
        (s.fullChaos&&waiting?button('Queue '+waiting+' waiting comment'+(waiting===1?'':'s'),{op:'queueNotes',key:s.waitingNotes},'primary','',!!s.air):'')):'')+
      toggle('bulletins','News & rivalry alerts')+toggle('ai','AI commentary')+
      '<p>With AI on, airing sends names and statements to the Council service for a roast. With AI off, scripted lines ignore the text.</p>'+
      options('Time between interruptions','pace',[15,30,60,120].map(x=>[x,x+' sec']))+
      options('Unsolicited commentary','asides',[[0,'Off'],[15,'15 min'],[30,'30 min'],[60,'60 min']])+'</section>';
  }
  let target=0,topic=0,armUntil=0,armTimeout;
  const topics=['Trade talks','Terrible move','Broken treaty','Fleet disaster','Golden Banana','Taking forever'];
  const pads=[['impact','Orbital strike','M3 12h4l2-8 3 16 3-12 2 4h4'],['choir','Divine approval','M12 2v20M2 12h20M5 5l14 14M5 19L19 5'],
    ['gavel','Order!','M3 21h11M7 5l4-3 6 7-4 4zM13 10l8 9M5 6l7 8M10 1l8 8'],['duel','War drums','M3 3l17 17M4 16l4 4M3 21L21 3M16 20l4-4'],
    ['dispatch','News flash','M4 8v8h4l10 5V3L8 8zM8 16l2 5H6l-2-5M21 9v6'],['warp','Hyperspace','M2 7h8l5 5-5 5H2M15 5l7 7-7 7M2 12h8']];
  function disarm(){
    armUntil=0;clearTimeout(armTimeout);
  }
  function board(){
    const who=s.players[target]?.name||'';
    const armed=armUntil>Date.now();
    const rival=s.grudges?.find(pair=>pair.includes(target));
    const cue=mode=>({op:'cue',mode,i:target,kind:topic});
    const pick=(key,label,values,n)=>'<label>'+label+'<select data-key="'+key+'">'+values.map((v,i)=>'<option value="'+i+'" '+(n===i?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
    const live=s.air?'<div class="sb-live"><small>On air</small><p>'+esc(s.broadcast)+'</p>'+button('Stop broadcast',{op:'stop',before:s.air},'danger')+'</div>':'';
    const radio=pads.map(([key,label,path])=>button(label,{op:'pad',key},'sb-pad',label,!!s.air||!s.fxVolume)
      .replace('>'+label,'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'+label)).join('');
    const lock=!!s.air||s.cooling;
    const nuclear=armed?'<div class="sb-armed"><small>Armed · '+esc(who)+'</small><p>'+esc(topics[topic])+' · Locks again in 8 seconds</p><div class="buttons">'+
      button('Disarm',{local:'cancel'})+button('Fire now',{...cue('nuclear'),armed:true},'sb-fire')+'</div></div>':
      button(s.cooling?'Cooling down':'Nuclear Button',{local:'arm'},'sb-nuclear','',lock);
    return '<div class="sb"><div class="sb-head"><small>Private soundboard</small><small>TV · '+esc(s.fxStatus||'Output')+'</small></div>'+live+
      '<div class="sb-pads">'+radio+'</div>'+
      '<label class="sb-volume">Effects <output>'+s.fxVolume+'%</output><input aria-label="Effects volume" data-key="fxVolume" type="range" min="0" max="100" step="5" value="'+s.fxVolume+'"></label>'+
      '<section>'+pick('target','Delegate',s.players.map(p=>p.name),target)+pick('topic','Offence',topics,topic)+
      '<div class="buttons">'+button('Roast',cue('roast'),'','Roast '+who,!!s.air)+button('Breaking news',cue('news'),'','',!!s.air)+'</div>'+
      (rival?button('Reopen grudge · '+escName(rival),cue('grudge'),'sb-file','',!!s.air):'')+
      nuclear+'<p class="sb-note">Two taps for an emergency session. These broadcasts stay out of the Archives.</p></section></div>';
  }
  const escName=pair=>pair.map(i=>s.players[i].name).join(' vs ');

  function commandPanel(){
    if(!s.teams)return '';
    const score=Alliance.tracker(s.teams,s.players.map(p=>p.vp),s.players);
    return score+'<section><small>Alliance command</small><div class="buttons">'+
     button('Replay face-off',{op:'alliance',key:'replay'},'','',!!s.air)+button('Battle cry',{op:'pad',key:'duel'},'','',!!s.air||!s.fxVolume)+'</div>'+
     s.teams.map((t,i)=>'<h3>'+esc(t.name)+'</h3><div class="buttons">'+button('Edit identity',{op:'alliance',key:'edit',i,before:t.name})+
      button('File grievance',{op:'alliance',key:'file',i,before:t.name})+'</div>').join('')+'</section>';
  }
  function live(){
    if(s.revealing)return '<section><h2>Face-off on TV</h2>'+button('Return to table',{op:'alliance',key:'end'},'primary')+'</section>';
    const count=s.log.filter(x=>x.status!=='aired').length;
    const nav='<nav>'+['Scores','Reports','Council','Soundboard'].map(name=>button(name+(name==='Reports'&&count?' · '+count:''),{tab:name}).replace('<button','<button aria-pressed="'+(tab===name)+'"')).join('')+'</nav>';
    const top=(s.air?'<small>On air · '+esc(s.broadcast)+'</small>':'')+'<div class="buttons">'+
      button(s.quiet?'Resume interruptions':'Pause interruptions',{op:'quiet',before:s.quiet},s.quiet?'primary':'')+
      (s.air?button('Stop broadcast',{op:'stop',before:s.air},'danger'):button('Table update',{op:'aside'}))+'</div>';
    if(tab==='Soundboard')return nav+board();
    if(tab==='Reports')return nav+top+'<p>Air a report for the table. Confirm it separately to count it in the Archives.</p>'+reports();
    if(tab==='Council')return nav+top+settings();
    const declare=button('Declare Winner',{op:'finish'},'primary declare','',!!s.air).replace('>Declare Winner','>'+crown+'Declare Winner');
    return nav+declare+commandPanel()+step('round',s.round,'Round','Victory points')+roster()+top;
  }
  const crown='<svg class="victor-mark" aria-hidden="true" viewBox="0 0 28 24"><path d="M3 6l5 5 6-8 6 8 5-5-3 12H6zM7 21h14"/></svg>';
  const review=document.createElement('dialog');
  review.id='decision';review.setAttribute('aria-labelledby','decision-title');document.body.append(review);
  function teamForm(c){
    const t=s.teams[c.i],edit=c.key==='edit',panel=document.createElement('dialog');
    const pair=t.seats.map(i=>s.players[i].name).join(' & ');
    panel.className='ap-box ap-command';
    panel.innerHTML='<form><small>'+esc(pair)+'</small><h2>'+esc(t.name)+'</h2>'+
      (edit?'<label>Team name<input name="identity" required maxlength="32" value="'+esc(t.name)+'"></label>'+
       '<label>Colour<input type="color" name="color" value="'+Alliance.colour(t.color)+'"></label>':
       '<label>Grievance<select required name="offence"><option value="">Choose an offence</option>'+
       Alliance.categories.map(([title],j)=>'<option value="'+j+'">'+esc(title)+'</option>').join('')+'</select></label>')+
      '<p role="alert"></p><button class="primary">'+(edit?'Save identity':'File grievance')+'</button> <button type="button">Cancel</button></form>';
    panel.querySelector('button[type=button]').onclick=()=>panel.close();
    panel.onclose=()=>panel.remove();
    panel.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      if(dead||pending||s.phase!=='live'||s.teams?.[c.i]?.name!==c.before||s.teams[c.i].color!==t.color){panel.close();return}
      const data=new FormData(e.target);
      if(edit){
        const name=data.get('identity').trim(),color=data.get('color');
        const error=Alliance.error(s.teams.map((x,i)=>i===c.i?{...x,name,color}:x),s.players.length);
        if(error){panel.querySelector('[role=alert]').textContent=error;return}
        panel.close();sync({...c,name,color,prior:t.color});
      }else{panel.close();sync({...c,case:Number(data.get('offence'))})}
    };
    document.body.append(panel);panel.showModal();
  }
  function confirmWinner(command){
    const r=CouncilResult.inspect(s),vote=command.key==='open';
    if(r.error)return;
    const name=esc(r.player.name);
    review.innerHTML='<form><small id="decision-title">'+(s.practice?'Rehearsal · ':'')+'Confirm winner</small>'+
      crown+'<h2>'+name+'</h2><strong>'+esc(r.player.faction)+(r.alliance?'':' · '+r.vp+' VP')+'</strong>'+
      (r.lower&&r.alliance?'<label class="override"><input type="checkbox" required> Confirm house ruling. This team has not met 14 / 10.</label>':r.lower?'<label class="override"><input type="checkbox" required> I choose '+name+' with '+r.vp+' VP even though the top score is '+r.high+'.</label>':'')+
      (s.revise?'<p>Keep the existing votes and update the result.</p>':'<p>Reporting will close. '+(vote?'Players will vote for awards on their phones.':'You’re skipping the awards ballot.')+'</p>')+
      (s.waiting?'<p class="caution">'+s.waiting+' waiting. Unheard reports will miss the awards.</p>':'')+
      '<p>'+(s.practice?'Rehearsals don’t count toward the season.':'The Archives record the winner when you start the ceremony.')+'</p>'+
      '<button class="primary" type="submit">'+(s.revise?'Confirm correction':vote?'Confirm &amp; open voting':'Confirm &amp; skip voting')+'</button>'+
      '<button type="button">Keep editing</button></form>';
    review.dataset.sheet=r.review;
    review.querySelector('[type=button]').onclick=()=>review.close();
    review.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const c={...command,review:r.review,override:!!review.querySelector('input')?.checked};
      review.close();
      if(!dead&&!pending&&!main.inert&&CouncilResult.accepts(s,c))sync(c);
      else message('Table changed · Review the scores again');
    };
    review.showModal();
  }
  function stage(){
    const title={sheet:'Declare Winner',vote:'Secret ballot',ready:'The Galactic Reckoning',show:'Awards',summary:'Ceremony complete',paper:'Galactic Chronicles',film:'Documentary',blocked:'TV controls open'}[s.phase];
    const sheet=s.phase==='sheet',r=sheet?CouncilResult.inspect(s):null;
    let html='<section><small>'+esc(s.slide||s.winnerName||'The Council')+'</small><h2>'+title+'</h2>';
    if(s.phase==='blocked')return html+'<p>Finish or close the panel on the TV to resume phone controls.</p></section>';
    if(s.phase==='vote')html+='<h2>'+esc(s.count)+' voted · '+esc(s.time)+'</h2>';
    if(sheet){
      const players=s.players.map((p,i)=>[i,p.name]),extras=[['','Unknown'],['none','Nobody'],...players];
      if(s.teams)html+=Alliance.tracker(s.teams,s.final,s.players);
      html+=options(s.teams?'Winning alliance':'Winner','winner',[['','Select winner'],...(s.teams?s.teams.map((t,i)=>[i,t.name]):players)]);
      if(r.error)html+='<p class="caution">'+esc(r.error)+'</p>';
      else if(s.teams)html+='<p>'+esc(r.player.faction)+'</p>'+(r.lower?'<p class="caution">House ruling required.</p>':'');
      else html+='<p>'+esc(r.player.faction)+' · '+r.vp+' VP</p>'+
        (r.lower?'<p class="caution">The top score is '+r.high+' VP. Confirm this exception on your phone before proceeding.</p>':'');
      html+='<p>Score edits update the leader. Review your choice before voting.</p></section><small>Final scores</small>'+roster()+
        '<section>'+(s.revise?'':options('First betrayal','betrayal',extras)+options('Biggest disaster','disaster',extras));
      if(!s.revise&&s.log.length)html+='</section><small>Confirm for Archives</small>'+reports()+'<section>';
      if(s.waiting)html+='<p>'+s.waiting+' waiting. Return to the table to review them.</p>';
    }else if(s.phase==='ready'){
      const champ=s.players[s.winnerSeat];
      html+='<p>'+(s.teams?esc(Alliance.score(s.teams[s.winnerSeat],s.players.map(p=>p.vp),s.players)):esc(champ.faction)+' · '+champ.vp+' VP')+'</p><p>'+(s.practice?'Practice only. This win won’t be recorded.':
        s.recorded?'Result already recorded.':'Starting the ceremony saves the result and awards in Galactic Archives.')+'</p>';
    }else if(s.title&&s.title!==title)html+='<p>'+esc(s.title)+'</p>';
    return html+'<p>'+esc(s.notice)+'</p><div class="buttons">'+s.buttons.map(([key,label])=>
      button(label,{op:'stage',key,label,slide:s.slide},['play','open','seal','next','gazette'].includes(key)?'primary':'','',
        sheet&&['skip','open'].includes(key)&&!!r.error)).join('')+'</div></section>';
  }
  function render(){
    if(s.phase!=='live'||s.air||s.cooling)disarm();
    if(review.open&&review.dataset.sheet!==CouncilResult.inspect(s).review){
      review.close();message('Table changed · Review the scores again');
    }
    const old=main.innerHTML,phase=main.dataset.phase;
    buttons.length=0;
    const html=s.phase==='live'?live():stage();
    if(last!==html||!old){
      main.innerHTML=last=html;main.dataset.phase=s.phase;
      if(phase!==s.phase)window.scrollTo(0,0);
    }
    get('#table').textContent=(s.practice?'Rehearsal':'Live')+' · '+s.table;
  }
  function end(){
    dead=true;get('.ap-command')?.close();clearTimeout(timer);version++;if(review.open)review.close();
    try{sessionStorage.removeItem(store)}catch{}
    status.textContent='Disconnected';leave.hidden=true;main.inert=false;
    main.innerHTML='<section class="waiting"><h2>Link closed</h2><p>To reconnect, choose Pair phone on the TV and scan a new code.</p></section>';
  }
  leave.onclick=()=>{if(confirm('Disconnect this phone from the table?')){link.call('leave').catch(()=>{});end()}};
  function message(text){notice=text;noticeUntil=Date.now()+3800}
  async function sync(command){
    if(dead)return;
    const v=++version;
    clearTimeout(timer);
    let delay=1800;
    try{
      let d;
      if(command){
        const id=L.random(16);
        pending={id,time:Date.now()};main.inert=true;status.textContent='Sending…';
        d=await link.call('send',{id,command:await link.seal(JSON.stringify({...command,phase:s.phase}),id)});
      }else d=await link.call(s?'read':'claim',s?{}:{pin:creds.pin});
      if(dead||version!==v)return;
      leave.hidden=false;
      if(!d.approved||!d.screen){
        status.textContent='Waiting for TV';
        main.innerHTML='<section class="waiting"><small>Check the TV</small><strong id="pin">'+esc(creds.pin)+'</strong><p>Approve this phone on the TV only if both numbers match.</p></section>';
        delay=1100;return;
      }
      if(lastScreen!==d.screen){
        const state=await link.unseal(d.screen,'screen');
        if(dead||version!==v)return;
        s=state;lastScreen=d.screen;
      }
      if(pending&&d.ack===pending.id){
        if(!d.applied)message('Table changed · Check and retry');
        pending=null;
      }else if(pending&&Date.now()-pending.time>11000&&!d.pending){
        pending=null;message('Unconfirmed · Check the TV');
      }
      if(!main.querySelector('input:active,select:focus')||pending)render();
      main.inert=!!pending;
      status.textContent=pending?'Waiting for TV…':Date.now()<noticeUntil?notice:'● Connected';
      delay=pending?430:s.phase==='vote'?900:1900;
    }catch(e){
      if(dead||version!==v)return;
      if(e.message==='closed'){end();return}
      status.textContent='Reconnecting · Keep TV open';main.inert=true;delay=2200;
    }finally{
      if(!dead&&v===version&&!document.hidden)timer=setTimeout(()=>sync(),delay);
    }
  }
  main.onclick=e=>{
    const b=e.target.closest('[data-id]');
    if(!b||pending||b.disabled)return;
    const c=buttons[b.dataset.id];
    if(c.op==='alliance'&&['edit','file'].includes(c.key))return teamForm(c);
    if(c.local==='arm'){
      disarm();armUntil=Date.now()+8000;
      armTimeout=setTimeout(()=>{disarm();if(!dead)render()},8000);
      render();return;
    }
    const armed=armUntil>Date.now();
    disarm();
    if(c.local==='cancel'||(c.mode==='nuclear'&&!armed)){render();return}
    if(c.tab){tab=c.tab;render();window.scrollTo(0,0);return}
    if(c.op==='stage'){
      if(s.phase==='sheet'&&['open','skip'].includes(c.key)){confirmWinner(c);return}
      const prompts={seal:'Close voting now? Anyone missing will lose their vote.',
        play:s.phase==='ready'&&!s.recorded?(s.practice?'Start the rehearsal ceremony?': 'Record '+s.winnerName+' as winner and start the ceremony?'):'',
        exit:'End the show and jump to the recap?',return:'Close the table and disconnect this phone?'};
      if(prompts[c.key]&&!confirm(prompts[c.key]))return;

    }
    if(c.op==='air'&&s.ai&&s.log.find(x=>x.i===c.i)?.note&&!confirm('Send this statement to the Council service and air the response?'))return;
    if(c.op==='cue'||c.op==='pad')render();
    sync(c);
  };
  main.oninput=e=>{if(e.target.type==='range')e.target.previousElementSibling.textContent=e.target.value+'%'};
  main.onchange=e=>{
    const key=e.target.dataset.key;
    if(!key||pending)return;
    disarm();
    if(key==='target'||key==='topic'){
      if(key==='target')target=+e.target.value;else topic=+e.target.value;
      e.target.blur();render();return;
    }
    const field=s.phase==='sheet',value=field?e.target.value:+e.target.value;
    e.target.blur();last='';
    sync({op:field?'field':key.endsWith('Volume')?key:'setting',key,value,before:s[key]});
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearTimeout(timer);disarm()}
    else if(!dead){main.inert=true;sync()}
  });
  sync();
})();
