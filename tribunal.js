// The wheel, redraw and archive all use the same ruling. No rolls during rendering.
window.Tribunal=(()=>{
  const cases=[
    ['fee','Administrative Fee',25,'One fewer choice','#ffa056','We kept one of your choices to cover the cost of this hearing.'],
    ['drop','Demotion',20,'Move back one seat','#de6a8d','The delegation behind you has demonstrated extraordinary leadership by doing absolutely nothing.'],
    ['gross','Gross Incompetence',20,'One fewer choice and one seat back','#ef3949','I have reviewed the evidence. Unfortunately, most of it was you.'],
    ['exile','Exile',10,'Pick last','#b792ea','Take your time. Everybody else will be going first.'],
    ['force','Forced Conscription',10,'The Council assigns your faction','#a33648','Your only responsibility was to choose. We have relieved you of that responsibility.'],
    ['mercy','Council Clemency',10,'Full redraw','#4ad6d3','Your appeal was approved while I was on a break. Someone is getting fired.'],
    ['divine','Divine Intervention',5,'One extra choice','#ffdf7c','Oh, for fuck’s sake. You’ve been rewarded. I am opening an internal investigation.']
  ].map(([id,title,weight,note,color,line])=>({id,title,weight,note,color,line}));
  const defaults=cases.map(c=>c.weight);
  const modes=['classic','chaos','merciless'];
  function weights(raw){
    if(!Array.isArray(raw)||raw.length!==cases.length)return [...defaults];
    const w=raw.map(n=>Math.max(0,Math.min(100,Math.round(Number(n)||0))));
    return w.some(Boolean)?w:[...defaults];
  }
  function odds(rules){
    const w=weights(rules.weights);
    if(rules.mode==='merciless'){
      w[5]=w[6]=0;
      if(!w.some(Boolean))w.splice(0,5,...defaults.slice(0,5));
    }
    const total=w.reduce((s,v)=>s+v,0);
    let start=0;
    return cases.map((c,i)=>{
      const end=start+w[i]/total,entry={...c,start,end,chance:w[i]/total};
      start=end;return entry;
    }).filter(c=>c.chance>0);
  }
  function roll(rules,rng=Math.random){
    const wheel=odds(rules),x=rng();
    return wheel.find(c=>x<c.end)||wheel.at(-1);
  }
  function setup(box,rules,save){
    box.innerHTML=`<div class="tr-heading"><span>House rules</span><b>The Collins Tribunal</b></div>
      <div class="tr-modes">${modes.map(m=>`<button type="button" id="tr-${m}" aria-pressed="${rules.mode===m}">${m}</button>`).join('')}</div>
      <p class="tr-help">${rules.mode==='classic'?'Keep the original hand and apply the switches below.':
        rules.mode==='chaos'?'Trade the entire hand for a fresh one. The wheel decides the price.':'Fresh hand. Five punishments. No clemency or divine intervention.'}</p>
      <div id="tr-settings"></div><p class="tr-note">A second appeal triggers assassination and a random, final assignment.</p>`;
    for(const m of modes)box.querySelector('#tr-'+m).onclick=()=>{
      rules.mode=m;save();setup(box,rules,save);box.querySelector('#tr-'+m).focus();
    };
    const panel=box.querySelector('#tr-settings');
    if(rules.mode==='classic'){
      panel.innerHTML=['DropOrder','DropFaction'].map((key,i)=>`<label class="mulligan-rule-toggle"><input type="checkbox" id="mulligan${key}" ${rules[i?'dropFaction':'dropOrder']?'checked':''}><span class="mulligan-switch"></span><span><b>${i?'Burn the rejected faction':'Drop one draft position'}</b><small>${i?'At least one option remains.':'The next player picks first.'}</small></span></label>`).join('');
      for(const key of ['DropOrder','DropFaction']){
        const field=panel.querySelector('#mulligan'+key);
        field.onchange=()=>{rules[key[0].toLowerCase()+key.slice(1)]=field.checked;save()};
      }
      return;
    }
    const count=rules.mode==='merciless'?5:7;
    panel.innerHTML=`<details><summary>Rulings &amp; odds</summary><p class="tr-note">Set a weight from 0 to 100. Zero disables a ruling. Odds adjust automatically. Both wheel modes share weights.</p>
      ${cases.slice(0,count).map((c,i)=>`<label class="tr-row" style="--tone:${c.color}"><span>${c.title}<small>${c.note}</small></span><output id="tr-p${i}"></output><input aria-label="${c.title} weight" type="number" min="0" max="100" id="tr-w${i}" value="${rules.weights[i]}"></label>`).join('')}
      <button type="button" id="tr-reset">Restore standard odds</button></details>`;
    function refresh(){
      const list=odds(rules);
      for(let i=0;i<count;i++){
        const p=list.find(c=>c.id===cases[i].id)?.chance||0;
        panel.querySelector('#tr-p'+i).textContent=Number((p*100).toFixed(1))+'%';
      }
    }
    for(let i=0;i<count;i++){
      const field=panel.querySelector('#tr-w'+i);
      field.onchange=()=>{
        const w=rules.weights.slice();w[i]=Math.round(Math.min(100,Math.max(0,+field.value||0)));
        if(!w.slice(0,count).some(Boolean))w[i]=1;
        rules.weights=w;field.value=w[i];save();refresh();
      };
    }
    panel.querySelector('#tr-reset').onclick=()=>{
      rules.weights=defaults.slice();save();
      for(let i=0;i<count;i++)panel.querySelector('#tr-w'+i).value=defaults[i];
      refresh();
    };
    refresh();
  }
  function sentence(c,n,index,total){
    const last=total-1,move=['drop','gross','exile'].includes(c.id),fee=['gross','fee'].includes(c.id);
    const to=c.id==='exile'?last:Math.min(last,index+Number(move));
    const size=c.id==='force'?1:Math.max(1,n-Number(fee)+Number(c.id==='divine'));
    const details=[c.id==='force'?'One random faction · final assignment':size+' fresh '+(size===1?'choice':'choices')];
    if(move)details.push(to===index?'Already last · position unchanged':'Pick '+(index+1)+' → pick '+(to+1));
    if(fee&&n===1)details.push('Minimum of one choice protected');
    const line=move&&to===index?'You are already last. I checked twice. There is no basement.':fee&&n===1?'We cannot confiscate your only option. The legal department insists.':c.line;
    return {used:true,id:c.id,title:c.title,line,details,size,to,dropOrder:index!==to,dropFaction:size<n,forced:c.id==='force'};
  }
  // Return the old cards immediately. Delayed seats only draw on their new turn,
  // so exile chains cannot reserve the entire pool. Never re-deal their old hand.
  function release(a,penalty,reason=penalty.id){
    if(penalty.second)penalty.lastHand=a.options.map(f=>f.name);
    else penalty.rejected=a.options.map(f=>f.name);
    state.factionDeck=shuffle([...state.factionDeck,...a.options],rngFrom(state.seed+'|appeal|'+a.playerIdx+'|'+reason));
    a.options=[];a.redraw=penalty;a.tribunal=penalty;
  }
  function deal(a){
    const p=a.redraw,exclude=new Set(p.rejected);
    const deck=state.factionDeck,eligible=deck.filter(f=>!exclude.has(f.name));
    const hand=state.safetyNet&&p.size>=2?SafetyNet.hand(eligible,p.size):eligible.slice(0,p.size);
    // Only possible for very small custom pools. Prefer one legal card to a dead end.
    if(!hand.length&&deck.length)hand.push(deck.find(f=>!p.lastHand?.includes(f.name))||deck[0]);
    state.factionDeck=deck.filter(f=>!hand.includes(f));
    a.options=hand;delete a.redraw;
    return hand;
  }
  function record(){
    if(state.rehearsing)return;
    const store=councilLoadStore(),s=councilCurrentSession(store);if(!s)return;
    for(const a of state.assignments){
      if(!a.tribunal)continue;
      const pid=councilFindProfile(store,playerName(a.playerIdx))?.id;
      const seat=s.players.find(p=>p.profileId===pid);if(!seat)continue;
      const {id,rejected,second,title}=a.tribunal;
      seat.tribunal={id,rejected,second:Boolean(second),title,at:seat.tribunal?.at||Date.now()};
    }
    councilSaveStore(store);
  }
  function history(id,store=councilLoadStore()){
    const h={appeals:0,rejected:0,clemency:0,seconds:0,games:0,wins:0};
    for(const s of store.sessions){
      const t=s.players?.find(p=>p.profileId===id)?.tribunal;
      if(!t)continue;
      h.appeals++;h.rejected+=t.rejected.length;h.clemency+=Number(t.id==='mercy');h.seconds+=Number(t.second);
      if(s.status==='complete'){h.games++;h.wins+=Number(s.winnerId===id)}
    }
    return h;
  }
  function stats(id,store){
    const h=history(id,store);if(!h.appeals)return '';
    return `<div class="tr-stat"><b>Collins Tribunal · ${h.appeals} ${h.appeals===1?'appeal':'appeals'}</b>
      <span>${h.rejected} rejected · ${h.clemency} pardons · ${h.seconds} assassinations</span>
      <span>After a Mulligan · ${h.games?Math.round(100*h.wins/h.games)+'% wins ('+h.wins+'/'+h.games+')':'No sealed results'}</span></div>`;
  }
  function story(a,f){
    const prior=state.assignments.find(b=>b!==a&&b.tribunal?.rejected.includes(f.name));
    const player=playerName(a.playerIdx);
    if(prior){
      const owner=playerName(prior.playerIdx);
      const intro=a.tribunal?.forced?player+' has been assigned ':player+' has taken ';
      const responses=[
        owner+', you threw them away. I have forwarded your home coordinates to their new commander.',
        owner+', they still have your rejection letter. Apparently it’s framed on the bridge.',
        owner+', you had first refusal. I imagine you’ll have first contact, too.'
      ];
      return {title:'The Rejected Return',text:intro+f.name+'. '+responses[hashSeed(state.seed+f.name)%responses.length]};
    }
    if(a.tribunal?.second)return {title:'Letters of administration',text:'By order of the Council, '+f.name+' now answer to the estate of '+player+'. The fleet is yours. The funeral expenses are also yours.'};
    if(a.tribunal?.forced)return {title:'Orders received',text:player+', you now command '+f.name+'. Your officers have been advised to phrase all strategic decisions as yes or no questions.'};
    return null;
  }
  function revenge(seat,session){
    const winner=session.players.find(p=>p.profileId===session.winnerId);
    return session.status==='complete'&&winner&&winner!==seat&&seat.tribunal?.rejected.includes(winner.faction)
      ?winner.name+' won with '+winner.faction+' after '+seat.name+' rejected them.':'';
  }
  function precedent(name){
    const store=councilLoadStore(),id=councilFindProfile(store,name)?.id;
    if(!id)return '';
    for(const s of [...store.sessions].reverse()){
      const seat=s.players.find(p=>p.profileId===id);
      if(seat&&revenge(seat,s))return ' Last time I checked the archives, '+revenge(seat,s)+' Just a reminder.';
    }
    const h=history(id,store);
    return h.games?' Your record after a Mulligan is '+h.wins+' wins in '+h.games+' games.':'';
  }
  const award={title:'Died on This Hill',copy:'Filed a second appeal. The Council has accepted your resignation from the mortal plane.',reward:'Your next of kin inherits the fleet.'};
  return {cases,weights,modes,odds,roll,setup,sentence,release,deal,record,history,stats,story,revenge,precedent,award};
})();
