const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
test('the official 30 have separate moving compositions, leaving the community set on the shared renderer',()=>{
  const env=vm.createContext({location:{hostname:'test'},document:{querySelector:()=>null}});
  env.window=env;
  const run=s=>vm.runInContext(s,env);
  for(const file of ['data','core','council-ai','galaxy-profiles','signatures','war-sun'])
    run(fs.readFileSync(path.join(__dirname,'..',file+'.js'),'utf8'));
  const profiles=run('factions.map(GalaxyProfiles.of)');
  const seen=new Set();
  let depth=0,log=[];
  const stack=[];
  function record(...args){for(const x of args)if(typeof x==='number')assert.ok(Number.isFinite(x));log.push(args)}
  const ctx=new Proxy({
    save(){depth++;stack.push([this.globalAlpha,this.globalCompositeOperation])},
    restore(){depth--;assert.ok(depth>=0);[this.globalAlpha,this.globalCompositeOperation]=stack.pop()},
    globalAlpha:.53,globalCompositeOperation:'source-over',
    createLinearGradient(){return {addColorStop:record}},
    arc(x,y,r,...args){assert.ok(r>=0);record(x,y,r,...args)},
    ellipse(x,y,a,b,...args){assert.ok(a>=0&&b>=0);record(x,y,a,b,...args)}
  },{get(obj,k){return obj[k]??((...a)=>record(k,...a))}});
  const props={ctx,ship:record,glow:record,flare:record,alpha:(h,a)=>h,spark:run('Array.from({length:730},(_,i)=>[i*.13%1,i*.41%1,i*.329%1,i*.611%1])')};
  for(const p of profiles){
    const draw=env.FactionScenes.create(p,props);
    if(p.id.startsWith('ds-')){assert.equal(draw,null);continue}
    if(p.id==='base-3'){assert.ok(p.warSun&&env.WarSun.create);seen.add('furnace');continue}
    assert.ok(draw,p.id);
    const frames=[];
    assert.ok(draw.poster>1.2&&draw.poster<6.2,p.id);
    for(const t of [.1,1.45,3.35,draw.poster,5.88,7,draw.poster]){
      log=[];draw(t,150,{});assert.equal(depth,0,p.id);
      assert.equal(ctx.globalAlpha,.53,p.id);assert.equal(ctx.globalCompositeOperation,'source-over',p.id);
      frames.push(createHash('sha256').update(JSON.stringify(log)).digest('hex'));
    }
    assert.ok(new Set(frames).size>3,p.id);
    assert.equal(frames.at(-1),frames[3],p.id+' must be replayable');
    seen.add(frames[3]);
  }
  assert.equal(seen.size,30);
});
