// Run with node --test tests/procession.test.cjs. No real storage, speech or API traffic.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function rig(names){
  const storage=new Map(), nodes=new Map();
  const noop=()=>{};
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{
      style:{},dataset:{},classList:{remove:noop,add:noop,toggle:noop},
      querySelector:node,focus:noop,showModal:noop,addEventListener:noop,
      scrollIntoView:noop,setAttribute:noop,close:noop,remove:noop,
    });
    return nodes.get(id);
  };
  node('#playerCount').textContent=String(names.length);
  node('#procession-enabled').checked=true;
  const context=vm.createContext({
    console,crypto,queueMicrotask,AbortController,location:{hostname:'test'},
    setTimeout:(_,delay)=>delay,clearTimeout:noop,matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    document:{querySelector:node,createElement:node,addEventListener:noop,
      querySelectorAll:s=>s.startsWith('#names')?names.map(value=>({value})):[],
      body:{...node('body'),append:noop}},
    councilVoiceEnabled:false,councilStopVoice:noop,playCouncilStinger:noop,fetch:async()=>{throw Error('offline')}
  });
  context.window=context;
  const run=s=>vm.runInContext(s,context);
  for(const name of ['data','core','council-ai','council-memory','council-host','council-ui-dynamic','council-lore',
      'draft','council-archive','council-context','council-personality','council-lens','council-impatience','council-observer','procession'])
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8'),context,{filename:name+'.js'});
  run("state.seed='council-test'");
  return {run,node,click:id=>node(id).onclick(),frame:()=>node('.pc-frame').innerHTML};
}
test('rehearsal never creates a profile, session or timer and escapes untrusted names',()=>{
  const {run,click,frame}=rig(['Josh','<b>visitor</b>']);
  const before=run('JSON.stringify(councilLoadStore())');
  click('#procession-rehearse');
  for(let i=0;i<3;i++)click('[data-next]');assert.match(frame(),/Vacant Throne/);
  click('[data-next]');assert.match(frame(),/Joshua/);assert.match(frame(),/Win rate/);
  click('[data-next]');assert.match(frame(),/&lt;b&gt;visitor/);
  click('[data-next]');click('[data-next]');
  assert.equal(run('JSON.stringify(councilLoadStore())'),before);
  assert.equal(run('state.phase'),'setup');
  assert.equal(run('councilImpatience'),null);
});
for(const count of [2,4,6,8])test(count+' seats, order screen gates first hand and clock',async()=>{
  const {run,click,frame}=rig(Array.from({length:count},(_,i)=>'Delegate '+i));
  run('begin()');await Promise.resolve();
  assert.match(frame(),/Uplink established/);
  assert.equal(run('councilLoadStore().sessions.length'),1);
  assert.equal(run('state.assignments.length'),count);
  const deck=run('state.factionDeck.map(f=>f.name).join("|")');
  click('[data-hold]');click('[data-next]');click('[data-hold]');
  click('[data-exit]');
  assert.match(frame(),/Order sealed/);
  assert.equal(run('state.phase'),'order');
  assert.equal(run('councilImpatience'),null);
  assert.equal(run('state.assignments[0].options.length'),0);
  click('[data-next]');
  assert.equal(run('state.phase'),'pick');
  assert.equal(run('state.assignments[0].options.map(f=>f.name).join("|")'),deck.split('|').slice(0,3).join('|'));
  assert.equal(run('councilImpatience.timers[0]'),30000);
  assert.equal(run('councilTemper()'),'ceremonial');
  run('councilObserverSlow(2)');assert.equal(run('councilTemper()'),'unrestricted');
  run('councilObserverSlow(4)');assert.equal(run('councilTemper()'),'instability');
});
for(const seated of [false,true])test('registered title holder '+(seated?'seated':'absent'),()=>{
  const {run,click,frame}=rig(['Ash',seated?'Chris':'Guest']);
  run("const m=councilLoadStore();m.meta.bananaHolderId=councilFindProfile(m,'Chris').id;councilSaveStore(m)");
  click('#procession-rehearse');for(let i=0;i<3;i++)click('[data-next]');
  assert.match(frame(),/Chris/);assert.match(frame(),seated?/Title on the line/:/Title protected/);
  click('[data-next]');assert.match(frame(),/Ashley/);
  assert.doesNotMatch(run("councilLoreFor('Chris').join(' ')"),/currently enduring/);
});
test('only completed shared games inform a rivalry',()=>{
  const {run,click,frame}=rig(['One','Two']);
  run(`const a=councilResolveProfile('One'),b=councilResolveProfile('Two'),s=councilLoadStore();
    for(const status of ['complete','complete','drafted'])s.sessions.push({status,players:[{profileId:a.id},{profileId:b.id}],winnerId:a.id});
    councilSaveStore(s)`);
  click('#procession-rehearse');for(let i=0;i<4;i++)click('[data-next]');
  assert.match(frame(),/2 recorded games together, One won 2 and Two won 0/);
});
test('classic mode still reveals the order before drafting',()=>{
  const {run,node}=rig(['A','B']);
  node('#procession-enabled').checked=false;
  run('begin()');
  assert.match(node('#stageScreen').innerHTML,/Council Order/);
  assert.equal(run('state.phase'),'order');
  assert.equal(run('councilImpatience'),null);
});
test('late voice events cannot advance a paused or replaced scene',()=>{
  const {run,click,frame}=rig(['A','B']);
  run(`councilVoiceEnabled=true;
    let ends=[],restored=0;
    function councilRestoreMusic(){restored++}
    function councilSpeak(line,mode,done){ends.push(done)}`);
  click('#procession-rehearse');
  click('[data-hold]');run('ends[0]()');
  assert.equal(run('restored'),0);
  click('[data-hold]');click('[data-next]');run('ends[1]()');
  assert.equal(run('restored'),0);
  assert.match(frame(),/Delegations/);
  click('[data-exit]');run('ends[2]()');
  assert.equal(run('restored'),0);
});
test('batch writing rejects oversized requests and keeps bad lines off screen',async()=>{
  const context=vm.createContext({
    console,AbortSignal,process:{env:{OPENAI_MODEL:'test',OPENAI_API_KEY:'test'}},
    module:{exports:{}},require:()=>({}),
    fetch:async()=>({ok:true,json:async()=>({output_text:JSON.stringify({lines:['The chamber will allow it.','<bad>']})})})
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../api/council-v7.js'),'utf8'),context);
  const call=async n=>{
    const req={method:'POST',body:{mode:'procession',seats:Array.from({length:n},()=>({}))}};
    const res={status(n){this.code=n;return this},json(obj){this.lines=obj.lines}};
    await context.module.exports(req,res);
    return res;
  };
  assert.equal((await call(9)).code,400);
  const result=await call(2);
  assert.equal(result.lines[0],'The chamber will allow it.');
  assert.equal(result.lines[1],null);
});
test('blank rehearsal uses sample delegates without filling actual seats',()=>{
  const {run,click,frame}=rig(['','']);
  click('#procession-rehearse');
  for(let i=0;i<4;i++)click('[data-next]');
  assert.match(frame(),/Chris/);
  click('[data-exit]');
  run('begin()');
  assert.equal(run('playerName(0)'),'Player 1');
});
test('when cloud speech fails the ceremony uses an installed English voice and cancels on exit',()=>{
  const {run,click,node}=rig(['A','B']);
  run(`councilVoiceEnabled=true;
    const councilVoiceVolume=1;
    function councilSpeak(line,mode,done,start,failed){failed()}
    let spoken=null;
    class LocalSpeech {constructor(text){this.text=text}}
    window.SpeechSynthesisUtterance=LocalSpeech;
    window.speechSynthesis={getVoices:()=>[{localService:false,lang:'en-US'},{localService:true,lang:'en-CA'}],
      speak:u=>spoken=u,cancel:()=>spoken=null}`);
  click('#procession-rehearse');
  assert.equal(node('[data-voice]').textContent,'Device voice');
  assert.equal(run('spoken.voice.localService'),true);
  assert.ok(node('.pc-frame').innerHTML.includes(run('spoken.text')));
  click('[data-exit]');
  assert.equal(run('spoken'),null);
});
test('prepare one cue and reuse the exact displayed welcome with live narration',async()=>{
  const {run,click,node,frame}=rig(['A','B']);
  run(`councilVoiceEnabled=true;
    let councilVoiceSource=null, prepared=[],played=[];
    fetch=async(url,opts)=>({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:opts.body.includes('golden banana')?'The sacred fruit.':'The chairs have voted to leave.'})});
    function councilFetchSpeechBytes(text){prepared.push(text);return Promise.resolve(new ArrayBuffer(1))}
    function councilSpeak(text,mode,done,start,fail,bytes){played.push({text,queued:Boolean(bytes)});start('cartesia')}`);
  click('#procession-rehearse');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run('prepared.length'),1);
  assert.equal(run('prepared[0]'),'The chairs have voted to leave.');
  click('[data-next]');
  assert.match(frame(),/The chairs have voted to leave/);
  assert.equal(run('played[1].queued'),true);
  assert.equal(node('[data-voice]').textContent,'Cartesia');
  assert.match(node('header span').textContent,/AI commentary/);
  click('[data-exit]');
});
function previewService(env,fetch){
  const context=vm.createContext({process:{env},fetch,crypto,AbortSignal,Buffer,module:{exports:{}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../lib/council-preview.cjs'),'utf8'),context);
  return context.module.exports;
}
test('the live service integration is only active for the rehearsal branch',async()=>{
  const branch={VERCEL_GIT_COMMIT_REF:'feature/council-awakens',VERCEL_ENV:'preview'};
  assert.equal(previewService({...branch,VERCEL_ENV:'production'}).enabled,false);
  assert.equal(previewService({...branch,VERCEL_GIT_COMMIT_REF:'unrelated'}).enabled,false);
  const sent=[];
  const service=previewService(branch,async (url,opts)=>{
    sent.push({url,opts});
    return {ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:'The delegation is under review.'})};
  });
  const res={setHeader(){},status(n){this.code=n;return this},json(body){this.body=body}};
  await service.introductions([{title:'A'},{title:'B'}],res);
  assert.equal(res.body.lines.length,2);
  assert.equal(res.body.lines[0],'The delegation is under review.');
  assert.equal(sent[0].url,'https://twilight-drafter-overview.vercel.app/api/council-v7');
  assert.deepEqual(Object.keys(sent[0].opts.headers),['Content-Type']);
  assert.notEqual(JSON.parse(sent[0].opts.body).transmissionNonce,JSON.parse(sent[1].opts.body).transmissionNonce);
  await service.forward('unrelated',{},res);
  assert.equal(sent.length,2);
  assert.equal(res.code,502);
});
test('the coronation shortcut keeps the ceremony separate from gameplay, including its two-second silence',()=>{
  const {run,node,click,frame}=rig(['A','B']);
  run(`let silentFor=0, blackout=false;
    function hushScore(on){blackout=on}
    function setTimeout(f,ms){silentFor=ms}
    councilVoiceEnabled=true;
    function councilRestoreMusic(){}
    function councilSpeak(text,mode,done){done()}`);
  const before=run('JSON.stringify(councilLoadStore())');
  click('#procession-fruit');
  assert.match(frame(),/All rise/);
  assert.equal(run('blackout'),true);
  assert.equal(run('silentFor')+110,2000);
  assert.match(frame(),/All rise/);assert.doesNotMatch(frame(),/Vacant Throne/);
  click('[data-next]');assert.match(frame(),/Vacant Throne/);
  assert.equal(run('blackout'),false);
  assert.equal(node('[data-next]').textContent,'Back to setup');
  click('[data-next]');
  assert.equal(run('JSON.stringify(councilLoadStore())'),before);
  assert.equal(run('councilImpatience'),null);
});

function lensRig(){
  let tick;
  const env=vm.createContext({window:{},requestAnimationFrame:f=>{tick=f},cancelAnimationFrame:()=>{}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../council-lens.js'),'utf8'),env);
  return {lens:env.window.CouncilLens,tick:t=>tick(t)};
}
test('the analyser modulates light only and disconnects on stop',()=>{
  const {lens,tick}=lensRig();
  let taps=0;
  const values=new Map();
  const glass={style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)}};
  const voice={context:{createAnalyser:()=>({getFloatTimeDomainData:a=>a.fill(.3)})},connect(){taps++},disconnect(){taps--}};
  lens.listen(glass,voice);tick(100);
  assert.deepEqual([...values.keys()],['--speech']);assert.ok(+values.get('--speech')>0);
  assert.equal(taps,1);lens.stop();assert.equal(taps,0);assert.equal(values.size,0);
});
test('live moods follow director, quick choices, hesitation, reversals and sustained pressure',()=>{
  const {lens}=lensRig();
  assert.equal(lens.assessment(), 'composed');
  assert.equal(lens.assessment({},{draftSignals:{currentTurn:{elapsedSeconds:4}}}), 'intrigued');
  assert.equal(lens.assessment({directorMode:'suspicious-approval'}),'suspicious');
  assert.equal(lens.assessment({},{draftSignals:{currentTurn:{selectionSwitches:2}}}),'suspicious');
  assert.equal(lens.assessment({},{collinsMulligan:{}}),'irritated');
  assert.equal(lens.assessment({},{},'instability'),'unstable');
  assert.equal(lens.ceremony({gold:true}),'gold');
  assert.deepEqual([1,2,3,4].map(level=>lens.stall(level)),['suspicious','irritated','unstable','unstable']);
});
test('mood rehearsal plays all six states and leaves draft history unchanged',()=>{
  const {run,click,frame}=rig(['A','B']);
  const before=run('JSON.stringify(councilLoadStore())');
  click('#procession-moods');
  const clips=[];
  for(let i=0;i<7;i++){clips.push(frame());click('[data-next]')}
  for(const mood of ['Composed','Suspicious','Irritated','System Instability','Intrigued','Reverence','Priority transmission'])
    assert.ok(clips.some(clip=>clip.includes(mood)));
  assert.equal(run('JSON.stringify(councilLoadStore())'),before);assert.equal(run('councilImpatience'),null);
});

test('seat order alone cannot force a meltdown, sustained incidents can, and a new table resets it',()=>{
  const {lens}=lensRig();
  const six=pickNumber=>lens.assessment({},{pickNumber,totalPlayers:6});
  assert.deepEqual([1,2,3,4,5,6].map(six),Array(6).fill('composed'));
  assert.equal(lens.assessment({},{mode:'verdict',totalPlayers:6}),'composed');
  const {run}=rig(['A','B']);
  run("councilObserverUndo({playerIdx:0},'collins-mulligan')");
  assert.equal(run('councilPressure()'),2);
  assert.equal(lens.assessment({},{},'unrestricted',run('councilPressure()')),'irritated');
  assert.equal(lens.stall(1,2),'irritated');
  run('councilObserverUndo({playerIdx:1})');
  assert.equal(lens.stall(1,run('councilPressure()')),'unstable');
  run('councilObserverReset()');
  assert.equal(run('councilPressure()'),0);
});

test('each mood directs the speech provider, including prefetched lines and the live pick overlay',async()=>{
  const calls=[],sent=[];
  const backend=vm.createContext({module:{exports:{}},require:()=>({enabled:false}),Buffer,
    process:{env:{CARTESIA_VOICE_ID:'test',CARTESIA_API_KEY:'test'}},
    fetch:async(url,opts)=>{sent.push(JSON.parse(opts.body));return {ok:true,arrayBuffer:async()=>new ArrayBuffer(4)}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../api/council-voice.js'),'utf8'),backend);
  const noop=()=>{},lens={dataset:{mood:'irritated'}};
  const front=vm.createContext({location:{hostname:'test'},localStorage:{getItem:()=>null},$:()=>null,
    showCouncilIntelligence:noop,showCouncilOpening:noop,showCouncilVerdict:noop,AbortController,
    window:{CouncilLens:{active:()=>lens,stop:noop,narration:noop}},
    ensureAudio:noop,duckMusic:noop,audioCtx:{destination:{},decodeAudioData:async()=>({duration:3}),
      createBufferSource:()=>({connect:noop,start:noop,playbackRate:{}}),
      createGain:()=>({gain:{},connect:noop}),createDynamicsCompressor:()=>({threshold:{},knee:{},ratio:{},attack:{},release:{},connect:noop})},
    fetch:async(url,opts)=>{
      const body=JSON.parse(opts.body);
      calls.push(body);
      await backend.module.exports({method:'POST',body},{setHeader:noop,status(){return this},send:noop});
      return {ok:true,headers:{get:()=>null},arrayBuffer:async()=>new ArrayBuffer(4)};
    }});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../council-voice.js'),'utf8'),front);
  for(const mood of ['composed','intrigued','suspicious','irritated','unstable','gold'])
    await front.councilFetchSpeechBytes('One line.','opening',null,'',mood);
  await front.councilSpeak('One line.','pick');
  await front.councilFetchSpeechBytes('Reward.','achievement');
  assert.deepEqual(sent.map(x=>x.generation_config.emotion),['confident','excited','skeptical','agitated','frustrated','determined','agitated','triumphant']);
  assert.ok(sent.every(x=>x.voice==='test'));
  assert.ok(sent.every((x,i)=>x.transcript===calls[i].text));
});

test('one continuous trophy reveal, one score, no second fanfare after pause or FX toggle',async()=>{
  const {run,click,frame,node}=rig(['A','B']);
  run(`
    let loads=0,starts=0,innerWidth=1000,innerHeight=800,devicePixelRatio=1,
        musicOn=true,soundtrackVolume=.35,performance={now:()=>0};
    function ensureAudio(){}
    function requestAnimationFrame(){}
    function cancelAnimationFrame(){}
    function addEventListener(){}
    function removeEventListener(){}
    const audioCtx={currentTime:0,decodeAudioData:async()=>({duration:8}),
      createGain:()=>({gain:{setTargetAtTime(){}},connect(){},disconnect(){}}),
      createBufferSource:()=>({start(){starts++},connect(){}})};
    fetch=async url=>{if(url==='coronation.mp3')loads++;return {ok:true,arrayBuffer:async()=>new ArrayBuffer(16)}};
    document.querySelector('.pc-sentinel').dataset={};
    document.querySelector('.pc-flight').getContext=()=>({setTransform(){}});
  `);
  run(fs.readFileSync(path.join(__dirname,'../council-stage.js'),'utf8'));
  click('#procession-fruit');
  await new Promise(resolve=>setImmediate(resolve));
  assert.doesNotMatch(frame(),/golden-banana.webp/);
  assert.equal(run('starts'),0);
  click('[data-next]');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal((frame().match(/golden-banana.webp/g)||[]).length,1);
  assert.match(frame(),/Vacant Throne/);
  assert.equal(node('header span').textContent,'02  /  02');
  assert.equal(run('starts'),1);
  click('[data-hold]');click('[data-hold]');
  click('[data-score]');click('[data-score]');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(run('loads'),1);assert.equal(run('starts'),1);
  click('[data-exit]');
});


test('dispositions follow the six weights and a new session has no personal grievances',()=>{
  const {run}=rig(['A','B']);
  const distribution=run(`Array.from({length:100},(_,i)=>CouncilPersonality.create(true,()=>(i+.5)/100).type).join(' ')`).split(' ');
  for(const [type,count] of Object.entries({professional:25,sarcastic:25,irritable:20,suspicious:15,existential:10,unhinged:5}))
    assert.equal(distribution.filter(t=>t===type).length,count);
  run(`CouncilPersonality.start().observe({type:'undo',player:'A'})`);
  assert.equal(run('councilPressure()'),2);
  assert.equal(run('CouncilPersonality.start().heat'),0);
});

test('a quick decision after a stall calms the voice and cues a factual one-time callback',async()=>{
  const {run,click}=rig(['Chris','Shane','Ashley']);
  run('begin()');await Promise.resolve();
  click('[data-exit]');click('[data-next]');
  run(`councilObserverSlow(3);state.selected=state.assignments[0].options[0].name;councilObserverLock()`);
  assert.equal(run('CouncilPersonality.live.mood'),'unstable');
  run(`state.current=1;state.selected=null;renderPick();state.selected=state.assignments[1].options[0].name;councilObserverLock();
    const reaction=prepareCouncilReaction(state.assignments[1],state.assignments[1].options[0]);`);
  assert.equal(run('reaction.ctx.councilMood'),'intrigued');
  assert.ok(run('reaction.ctx.tableLore[0].includes(playerName(state.assignments[0].playerIdx))'));
  assert.ok(run('reaction.ctx.tableLore[0].includes(playerName(state.assignments[1].playerIdx))'));
  assert.equal(run('councilPressure()'),0);
  run(`CouncilPersonality.live.observe({type:'lock',player:'Third',elapsedSeconds:12})`);
  assert.equal(run('CouncilPersonality.live.callback'),'');
});

test('opening rotation survives reload, rehearsals use separate memory, duplicate phrases are rejected',()=>{
  const {run,click,frame}=rig(['Chris','Shane']);
  const start=run("CouncilPersonality.start().wake().kind");
  const before=run("localStorage.getItem('ti4-council-repertoire-v1')");
  const stories=[];
  for(let i=0;i<3;i++){
    click('#procession-rehearse');stories.push(frame().match(/<h2[^>]*>(.*?)<\/h2>/)[1]);click('[data-exit]');
  }
  assert.equal(new Set(stories).size,3);
  assert.equal(run("localStorage.getItem('ti4-council-repertoire-v1')"),before);
  run(fs.readFileSync(path.join(__dirname,'../council-personality.js'),'utf8'));
  assert.notEqual(run('CouncilPersonality.start().wake().kind'),start);
  assert.equal(run("CouncilPersonality.live.accept('ai','All of our ships have gone on strike.')"),true);
  assert.equal(run("CouncilPersonality.live.accept('ai','All of our ships have gone on strike again!')"),false);
});

test('a priority transmission never deals a card, creates a second interruption or runs the next clock',async()=>{
  const {run,click,frame}=rig(['Chris','Shane']);
  run('begin()');await Promise.resolve();click('[data-exit]');click('[data-next]');
  run(`councilImpatienceClear();const surprise=CouncilPersonality.live.incident('Shane',2,2,true)`);
  const before=run('JSON.stringify(state)');
  const wait=run('CouncilProcession.interrupt(surprise)');
  assert.match(frame(),/Priority transmission/);
  assert.equal(run('CouncilPersonality.live.incident("Chris",2,2,true)'),null);
  assert.equal(run('councilImpatience'),null);
  click('[data-next]');await wait;
  assert.equal(run('JSON.stringify(state)'),before);
  assert.equal(run('councilImpatience'),null);
});

test('AI coronation honours the stored holder and a late toast never replaces a displayed speech',async()=>{
  const {run,click,frame}=rig(['Chris','Shane']);
  run(`const m=councilLoadStore();m.meta.bananaHolderId=councilFindProfile(m,'Chris').id;councilSaveStore(m);
    let write;fetch=()=>new Promise(done=>write=msg=>done({ok:true,json:async()=>({fastOpeningSource:'ai-opening',commentary:msg})}))`);
  click('#procession-fruit');run("write('The orchard kneels before the sacred curve.')");
  await new Promise(resolve=>setImmediate(resolve));
  click('[data-next]');assert.match(frame(),/Chris\. The orchard kneels/);
  click('[data-next]');click('#procession-fruit');click('[data-next]');
  const before=frame();
  run("write('A fresh fruit has been sighted.')");
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(frame(),before);assert.match(frame(),/Chris/);
});

