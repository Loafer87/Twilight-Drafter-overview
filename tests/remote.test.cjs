const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'..','live',name+'.js'),'utf8');
function transport(){
  const ctx={crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa};
  ctx.window=ctx;vm.runInNewContext(source('link'),ctx);return ctx.CouncilLink;
}
test('both devices can read a session snapshot and a large queue of notes',async()=>{
  const L=transport(),id=L.random(16),key=L.secret(),tv=L.link(id,L.random(32),key),phone=L.link(id,L.random(32),key);
  const plain=JSON.stringify({note:'⚔'.repeat(42000)});
  const box=await tv.seal(plain,'screen');
  assert.ok(!box.includes('⚔'));
  assert.equal(JSON.stringify(await phone.unseal(box,'screen')),plain);
  const command=JSON.stringify({phase:'live',op:'step',delta:1,i:2,before:4});
  const message=await phone.seal(command,'case-1');
  assert.equal(JSON.stringify(await tv.unseal(message,'case-1')),command);
  await assert.rejects(tv.unseal(message,'case-2'));
  await assert.rejects(tv.unseal(message,'screen'));
});
test('pairing fits a QR on the protected host URL',()=>{
  const L=transport(),ctx={};ctx.window=ctx;vm.runInNewContext(source('qr'),ctx);
  const url='https://twilight-drafter-overview-git-featur-48250f-josh-3828s-projects.vercel.app/remote#'+L.random(16)+'.'+L.secret();
  assert.match(ctx.CouncilQR(url),/^<svg/);
});
function table(saved){
  const elements=new Map();
  const el=k=>{
    if(!elements.has(k))elements.set(k,{dataset:{},classList:{add(){},remove(){},toggle(){}},focus(){},
      querySelector:s=>el(k+' '+s),querySelectorAll:()=>[],setAttribute(){},showModal(){this.open=true},close(){this.open=false}});
    return elements.get(k);
  };
  let remote;
  const g=saved||{practice:true,room:'table',host:'tv-only',form:'report',calls:[],vp:[0,1],round:1,started:Date.now(),pace:30,asides:0,quiet:true,
    roster:[{name:'A',faction:'First'},{name:'B',faction:'Second'}],
    log:[{seat:1,number:1,kind:5,note:'Test report',status:'queued',round:1}]};
  const env={console,AbortSignal,musicOn:false,councilVoiceEnabled:false,councilStopVoice(){},hushScore(){},councilEscape:String,CouncilQR:()=>'',CouncilLens:{set(){}},CouncilConsole:{attach:r=>{remote=r}},
    document:{createElement:()=>el('root'),body:{append(){}}},$:el,sessionStorage:{getItem:()=>JSON.stringify(g),setItem(k,v){saved=JSON.parse(v)}},
    factions:[],setInterval(){},setTimeout(){},clearTimeout(){},toggleFullscreen(){},fetch:async()=>({ok:true,json:async()=>({})})};
  env.window=env;vm.createContext(env);
  for(const file of ['incidents','director','signal','host'])vm.runInContext(source(file),env);
  el('#lc-resume').onclick();
  return {...remote,feed:el("root .lc-feed p"),saved:()=>saved,el,incidents:env.CouncilIncidents};
}
test('Full Chaos is opt-in, respects private holds and only queues reviewed batches on request',()=>{
  const {g,live,run,incidents:I,saved}=table();
  const toggle=()=>run({op:'setting',key:'fullChaos',before:g.fullChaos});
  assert.equal(live().fullChaos,false);
  g.after=1;g.log[0].status='pending';
  const item={seat:1,kind:5,note:'A comment'};
  assert.ok(toggle());
  assert.equal(g.log[0].status,'pending');
  assert.equal(I.merge(g,[{...item,number:2}])[0].status,'queued');
  assert.equal(I.merge(g,[{...item,number:3,kind:7}])[0].status,'pending');
  assert.ok(!run({op:'queueNotes',key:'1,3'}));
  assert.ok(run({op:'queueNotes',key:live().waitingNotes}));
  assert.equal(g.log[0].status,'queued');
  assert.equal(g.log[2].status,'pending');
  assert.ok(toggle());
  assert.ok(g.log.every(e=>e.status==='pending'));
  assert.ok(toggle());
  assert.ok(run({op:'setting',key:'review',before:false}));
  assert.equal(live().fullChaos,false);
  assert.equal(toggle(),false);
  assert.equal(saved().review,true);
});
test('TV activation queues old written reports separately and a refresh resumes that table',()=>{
  const a=table();
  a.g.log[0].status='pending';
  a.g.log.push({...a.g.log[0],number:2,status:'aired'},{...a.g.log[0],number:3,status:'dismissed'});
  a.g.after=3;
  a.el('root #lc-settings').onclick();
  const mode=a.el('root #lc-chaos'),batch=a.el('root #lc-queue-notes');
  assert.equal(mode.checked,false);
  mode.onchange({target:{checked:true}});
  assert.equal(batch.hidden,false);
  assert.equal(a.saved().log[0].status,'pending');
  batch.onclick();
  assert.equal(batch.hidden,true);
  const b=table(a.saved());
  assert.equal(b.live().fullChaos,true);
  assert.deepEqual(b.saved(),a.saved());
  assert.deepEqual(b.saved().log.map(e=>e.status),['queued','aired','dismissed']);
  assert.equal(b.incidents.merge(b.g,[{...b.g.log[0],number:3}]).length,0);
});
test('private review holds the queue, masks the pending feed and keeps dismissal out of confirmation',()=>{
  const {g,run,reviewAll,feed}=table();
  reviewAll(true);assert.match(feed.textContent,/private ruling/);
  assert.equal(g.log[0].status,'pending');
  const c={op:'dismiss',i:0,number:1,status:'queued'};
  assert.equal(run(c),false);
  assert.equal(run({...c,status:'pending'}),true);
  assert.equal(g.log[0].note,'');
  assert.equal(run({...c,status:'dismissed',op:'verify',before:false}),false);
});
test('stale commands, mismatched cases, invalid values and out of range seats are ignored',()=>{
  const {run}=table();
  for(const cmd of [{op:'step',i:0,delta:1,before:1},{op:'step',i:2,delta:1,before:0},
    {op:'step',i:'round',delta:3,before:1},{op:'dismiss',i:0,number:3,status:'queued'},
    {op:'setting',key:'pace',before:30,value:0},{op:'close'},{op:'stop',before:null}])assert.equal(run(cmd),false);
});
test('only a valid armed emergency fires, with no side effects on reports or points',()=>{
  const {run,g,live}=table(),before=JSON.stringify([g.log,g.vp]);
  const c={op:'cue',mode:'nuclear',i:1,kind:0};
  assert.equal(run(c),false);
  c.armed=true;
  assert.equal(run({...c,i:10}),false);
  assert.equal(run({op:'pad',key:'override'}),false);
  assert.equal(run(c),true);
  assert.equal(live().broadcast,'Negotiations suspended');
  assert.equal(live().alert,'nuclear');
  assert.equal(run({op:'pad',key:'warp'}),false);
  assert.equal(run({op:'stop',before:live().air}),true);
  assert.equal(live().air,null);assert.ok(live().cooling);
  assert.equal(run(c),false);
  assert.equal(JSON.stringify([g.log,g.vp]),before);
});

function declaration(){
  const ctx={window:{}};
  vm.runInNewContext(source('result'),ctx);
  const s={phase:'sheet',players:[{name:'A'},{name:'B'}],final:[10,9],winner:'0',log:[{confirmed:false}],waiting:0,disaster:'',betrayal:''};
  return {...ctx.window.CouncilResult,s};
}
test('declaration requires a valid winner and an explicit lower-score override',()=>{
  const {inspect,accepts,s}=declaration();
  assert.equal(inspect(s).vp,10);
  assert.ok(accepts(s,{review:inspect(s).review}));
  s.winner='1';
  const {review,lower}=inspect(s);
  assert.ok(lower);
  for(const override of [false,undefined,'true',1])assert.ok(!accepts(s,{review,override}));
  assert.ok(accepts(s,{review,override:true}));
  s.final=[10,10];s.winner='';
  assert.match(inspect(s).error,/tie/);
  s.winner='1';
  assert.ok(accepts(s,{review:inspect(s).review}));
  for(const winner of ['-1','2','00',null])assert.ok(inspect({...s,winner}).error);
  for(const final of [[1],[31,9],[null,10],[9.5,10]])assert.ok(inspect({...s,final}).error);
});
test('stale declaration never closes reporting after the TV changes the reviewed sheet',()=>{
  const {inspect,accepts,s}=declaration();
  const c={review:inspect(s).review,override:true};
  for(const edit of [{final:[11,8]},{winner:'1'},{phase:'ready'},{waiting:1},{log:[{confirmed:true}]},{betrayal:'1'},{disaster:'none'}])
    assert.ok(!accepts({...s,...edit},c));
});
