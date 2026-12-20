const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function hand(){
  const noop=()=>{},painted=[];
  const env=vm.createContext({location:{hostname:'test'},document:{querySelector:sel=>sel==='.tools'?null:{}},
    councilUiEsc:s=>s,addEventListener:noop,scrollTo:noop,requestAnimationFrame:f=>f(),setTimeout:noop,clearTimeout:noop,
    GalaxySpace:{make(){return {set:p=>painted.push(p.id),close:noop}}}});
  env.window=env;
  const run=s=>vm.runInContext(s,env);
  for(const f of ['data','core','council-ai','te-art','galaxy-profiles','galaxy-table'])
    run(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'));
  return {run,painted,render:(f,image)=>{
    const el={parentElement:{querySelector:()=>image},isConnected:true,clientWidth:320};
    const stage={querySelector:()=>({}),querySelectorAll:()=>[el]};
    env.GalaxyTable.draw(stage,{options:[f]});
    return stage.innerHTML;
  }};
}
test('all official pick cards preserve the original archive portrait and its focal point',()=>{
  const {run,painted,render}=hand();
  const official=run("factions.filter(f=>f.exp!=='ds')");
  assert.equal(official.length,30);
  for(const f of official){
    const markup=render(f,{complete:true,naturalWidth:600});
    assert.ok(markup.includes('src="'+f.portrait.url+'"'));
    assert.ok(markup.includes('--portrait-position:'+f.portrait.position));
    assert.match(markup,/--wide-position:50% [0-9]+%/);
  }
  assert.deepEqual(painted,[]);
});
test('missing, failed and uncached portrait requests can fall back to the matching space scene',()=>{
  const {run,painted,render}=hand();
  const [first,second]=run('factions');
  const community=run("factions.find(f=>f.exp==='ds')");
  render(community,null);
  render(first,{complete:true,naturalWidth:0,remove(){}});
  const events={};
  render(second,{complete:false,addEventListener:(key,f)=>events[key]=f,remove(){}});
  events.error();
  assert.deepEqual(painted,[community.id,first.id,second.id]);
});
