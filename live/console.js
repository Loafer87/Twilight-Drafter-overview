window.CouncilConsole=(()=>{
  // Only these theatre controls may be invoked. Never accept selectors from the handset.
  const actions={sheet:['back','open','skip','sample'],vote:['extend','seal'],ready:['play','correct'],
    show:['prev','pause','voice','next','exit'],summary:['replay','gazette','return','correct'],
    paper:['play','intro','timeline','paper','close'],film:['prev','play','voice','music','next','end']};
  const get=s=>document.querySelector(s);
  const fields=['winner','betrayal','disaster'];
  const results=()=>Array.from(document.querySelectorAll('#reckoning .rk-scores input'));
  function theatre(){
    const gc=get('#chronicles[open]'),root=gc||get('#reckoning[open]');
    if(!root)return {};
    const find=s=>root.querySelector(s);
    const phase=gc?(find('[data-end]')?'film':'paper'):find('#rk-open')?'sheet':find('#rk-seal')?'vote':
      find('#rk-play')?'ready':find('#rk-replay')?'summary':find('#rk-next')?'show':'blocked';
    const control=id=>find(gc?(phase==='film'?'[data-'+id+']':'[data-gc="'+id+'"]'):'#rk-'+id);
    const buttons=(actions[phase]||[]).filter(id=>control(id)&&!control(id).disabled).map(id=>[id,control(id).textContent]);
    const state={phase,buttons,notice:find('#rk-error')?.textContent,
      slide:find('header strong,header span')?.textContent,
      title:find('h1,main h2,section h2')?.textContent?.slice(0,120)};
    if(phase==='sheet'){
      if(control('correct')===null&&control('open').textContent==='Apply correction')state.revise=true;
      state.final=results().map(el=>el.valueAsNumber);
      fields.forEach(k=>state[k]=control(k).value);
    }
    if(phase==='vote'){state.time=control('time').textContent;state.count=control('count').textContent}
    return {state,control,root};
  }
  function act(c,s,control,g){
    if(c.op==='step'&&s.phase==='sheet'&&Number.isInteger(c.i)){
      const field=results()[c.i];
      if(!field||field.disabled||field.valueAsNumber!==c.before||![-1,1].includes(c.delta))return false;
      field.value=Math.min(30,Math.max(0,c.before+c.delta));field.dispatchEvent(new Event('input'));return true;
    }
    if(c.op==='field'&&s.phase==='sheet'&&fields.includes(c.key)){
      const el=control(c.key);
      if(el.disabled||el.value!==c.before||![...el.options].some(o=>o.value===c.value))return false;
      el.value=c.value;return true;
    }
    if(c.op==='verify'&&s.phase==='sheet'&&Number.isInteger(c.i)){
      const el=document.querySelectorAll('#reckoning [data-confirm]')[c.i];
      if(!el||el.disabled||el.checked!==c.before)return false;
      el.click();return true;
    }
    if(c.op!=='stage'||s.slide!==c.slide||!s.buttons.some(([id,label])=>id===c.key&&label===c.label))return false;
    if(['skip','open'].includes(c.key)){
      if(!CouncilResult.accepts(s,c))return false;
      control(c.key).beginFromHost(!!s.teams||c.override===true);
      return true;
    }
    if(c.key==='seal')control('seal').sealFromHost();
    else control(c.key).click();
    return true;
  }
  function attach({g,button,popup,panel,panelFor,live,run,online,reviewAll,controls,mute}){
    const L=CouncilLink;
    let current=null;
    const inPanel=()=>popup.open&&popup.dataset.name==='pair';
    function stop(message){
      const h=current;current=null;
      if(h){clearTimeout(h.timer);h.link.call('revoke').catch(()=>{})}
      button.textContent='Pair phone';button.classList.remove('paired');
      get('#host-unlink')?.remove();
      if(h?.ok)controls();
      if(inPanel()){
        if(message)panelFor('pair','<h2>Phone disconnected</h2><p>'+message+'</p>');
        else popup.close();
      }
    }
    const cancel=()=>{if(confirm('Disconnect the host phone? You can pair again at the live table.'))stop()};
    function snapshot(){
      const base={...(g.teams?{teams:Protocol.strip(g.teams)}:{}),practice:g.practice,table:g.room.slice(-5).toUpperCase(),round:g.round,
        players:g.roster.map((p,i)=>({name:p.name,faction:p.faction,vp:g.vp[i],tint:get('#lc-p'+i).closest('.lc-seat').style.getPropertyValue('--tint')}))};
      const {root,state}=theatre();
      if(root&&!root.querySelector('#host-unlink')){
        get('#host-unlink')?.remove();
        const b=document.createElement('button');b.id='host-unlink';b.textContent='Disconnect phone';b.onclick=cancel;root.append(b);
      }
      if(!state&&popup.open&&!inPanel())return {...base,phase:'blocked'};
      const data=state||{phase:'live',...live(),voice:councilVoiceEnabled,music:musicOn,
        voiceVolume:+get('#voiceVolume')?.value,musicVolume:+get('#musicVolume')?.value};
      if(!state||state.phase==='sheet'){
        data.waiting=g.log.filter(e=>['queued','pending'].includes(e.status)).length;
        data.log=g.log.map((e,i)=>({i,status:e.status,number:e.number,round:e.round,
          claim:CouncilIncidents.classify(e,g).claim,confirmed:!!e.confirmed,
          note:['queued','pending'].includes(e.status)?e.note:undefined})).filter(e=>state?e.status==='aired':e.status!=='dismissed');
      }
      if(g.finish){
        data.winnerName=g.teams?.[g.finish.winner]?.name||g.roster[g.finish.winner]?.name;
        data.winnerSeat=g.finish.winner;data.recorded=!!g.finish.saved;
      }
      return {...base,...data};
    }
    function apply(c){
      const s=snapshot();
      if(!c||s.phase==='blocked'||s.phase!==c.phase)return false;
      if(s.phase!=='live')return act(c,s,theatre().control,g);
      if(['voice','music'].includes(c.op)&&s[c.op]===c.before){
        if(c.op==='music'&&s.alert==='nuclear')return false;
        get('#'+c.op+'Btn').click();
        if(c.op==='voice'&&!councilVoiceEnabled)mute();
        return true;
      }
      if(['voiceVolume','musicVolume'].includes(c.op)&&s[c.op]===c.before){
        const b=get('#'+c.op);
        if(!b||!Number.isInteger(c.value)||c.value<+b.min||c.value>+b.max||c.value%5)return false;
        b.value=c.value;b.dispatchEvent(new Event('input'));return true;
      }
      return run(c);
    }
    async function tick(h){
      if(current!==h)return;
      let delay=980;
      try{
        const screen=h.ok?JSON.stringify(snapshot()):'';
        const fields={...h.receipt};
        if(screen&&screen!==h.last)fields.screen=await h.link.seal(screen,'screen');
        const started=Date.now();
        const d=await h.link.call('tick',fields);
        if(current!==h)return;
        h.last=screen;
        if(d.approved){
          h.ok=true;
          if(button.textContent!=='Host paired'){
            button.textContent='Host paired';button.classList.add('paired');controls();
          }
          if(d.pending&&h.receipt?.ack!==d.id){
            let applied=false;
            try{
              const c=await h.link.unseal(d.pending,d.id);
              if(current!==h)return;
              if(Date.now()-started<6500)applied=!!apply(c);
            }catch{}
            h.receipt={ack:d.id,applied};delay=0;
          }
        }else if(d.pin&&h.pin!==d.pin){
          h.pin=d.pin;
          panelFor('pair','<small>Private host request</small><h2>Check your phone</h2><strong id="host-pin"></strong><p>Approve only if these six digits match your phone. This grants control of the table, voting and awards.</p><button class="lc-hot" id="host-yes">Approve phone</button> <button id="host-no">Decline</button>');
          panel.querySelector('strong').textContent=h.pin;
          panel.querySelector('#host-yes').insertAdjacentHTML('beforebegin','<label style="margin-bottom:18px"><input id="host-review" type="checkbox"> Hold every report for private review</label>');
          const review=panel.querySelector('#host-review');
          review.checked=g.review;
          panel.querySelector('#host-no').onclick=()=>stop();
          panel.querySelector('#host-yes').onclick=async e=>{
            try{ensureAudio()}catch{}
            e.target.disabled=true;
            try{
              await h.link.call('approve',{pin:h.pin});
              if(current===h){
                h.ok=true;button.textContent='Host paired';button.classList.add('paired');
                if(review.checked!==g.review)reviewAll(review.checked);else controls();
                popup.close();
              }
            }catch{if(current===h)stop('Pair again to retry approval.')}
          };
        }
      }catch(e){
        if(current!==h)return;
        if(e.message==='closed')return stop('The link expired or the phone disconnected. Pair again to reconnect.');
        button.textContent='Phone reconnecting';delay=2800;
      }
      if(current===h)h.timer=setTimeout(()=>tick(h),delay);
    }
    popup.addEventListener('close',()=>{if(current&&!current.ok&&!inPanel())stop()});
    button.onclick=async()=>{
      if(current)return current.ok?cancel():stop();
      if(!online())return panelFor('pair','<h2>Waiting for reporting</h2><p>Connect the reporting room first, then try again.</p>');
      const id=L.random(16),secret=L.secret(),h=current={link:L.link(id,g.host,secret)};
      panelFor('pair','<h2>Connecting…</h2>');
      try{
        await h.link.call('open',{room:g.room});
        if(h!==current)return;
        const url=location.origin+'/remote#'+id+'.'+secret;
        panelFor('pair','<small>Private host · 3 minutes</small><h2>Pair your phone</h2><p>Scan with your phone. If Vercel asks you to sign in, use your host account and scan again. Keep the TV open.</p>'+CouncilQR(url)+'<a target="_blank" rel="noreferrer">Open controller ↗</a>');
        panel.querySelector('svg').setAttribute('aria-label','Pair host phone');
        panel.querySelector('a').href=url;tick(h);
      }catch{if(current===h)stop('Could not open pairing. Check your connection and try again.')}
    };
    return {stop:()=>stop()};
  }
  return {attach};
})();
