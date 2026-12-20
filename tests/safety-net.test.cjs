const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
function rig(root=path.resolve(__dirname,'..')){
  const c=vm.createContext({location:{origin:'https://test.invalid',pathname:'/',search:''},URLSearchParams});
  c.window=c;
  for(const file of ['data','core','draft','tribunal']){
    const filePath=path.join(file==='data'?path.resolve(__dirname,'..'):root,file+'.js');
    vm.runInContext(fs.readFileSync(filePath,'utf8'),c);
  }
  return vm.runInContext('({state,tribunal:Tribunal,draw:dealFactionOptions,recycle:recycleRejectedOptions,seed:rngFrom,shuffle,pool:expFactions,location,setupFromUrl,draftUrl,disabled:()=>SafetyNet.unavailable()})',c);
}
const expansion=f=>['te','pok'].includes(f.exp);
function setup(r,n,k,groups,seed,enabled=true){
  const a=Array.from({length:n},(_,playerIdx)=>({playerIdx,options:[]}));
  Object.assign(r.state,{players:n,perPlayer:k,exp:new Set(groups),assignments:a,seed,safetyNet:enabled,picks:[],current:0});
  r.state.factionDeck=r.shuffle(r.pool(),r.seed(seed));
  return r.state;
}
function choose(r,a,f){
  const g=r.state;
  a.chosen=f;g.picks.push({faction:f});r.recycle(a,f,g.picks.length);g.current++;
}
test('plain links keep the rule off, and only opt-in links carry it',()=>{
  const r=rig();r.setupFromUrl();assert.equal(r.state.safetyNet,false);
  assert.ok(!r.draftUrl().includes('kevin'));
  r.state.safetyNet=true;
  r.location.search=new URL(r.draftUrl()).search;
  r.state.safetyNet=false;r.setupFromUrl();assert.ok(r.state.safetyNet);
});
test('single-card settings and short expansion pools leave the normal draft available',()=>{
  const r=rig();
  for(const [n,k,sets] of [[6,1,['te']],[7,3,['te']],[8,4,['pok']],[3,3,['ds']],[4,2,[]]]){
    setup(r,n,k,['base',...sets],'short');
    assert.ok(r.disabled());
    r.state.safetyNet=false;
    const expected=r.state.factionDeck.slice(0,k);
    assert.deepEqual(r.draw(r.state.assignments[0]),expected);
  }
});
test('all starting hands keep the mix and the deck intact even if every player picks an expansion',()=>{
  const r=rig();
  for(const extra of [['te'],['pok'],['pok','te'],['pok','te','ds']]){
    for(let n=2;n<=8;n++)for(let k=2;k<=5;k++)for(let i=0;i<8;i++){
      const g=setup(r,n,k,['base',...extra],'run'+i);
      if(r.disabled())continue;
      for(const a of g.assignments){
        const hand=r.draw(a);
        assert.equal(hand.length,k);assert.ok(hand.some(f=>f.exp==='base'));assert.ok(hand.some(expansion));
        assert.equal(r.draw(a),hand);
        assert.ok(hand.every(f=>g.exp.has(f.exp)));
        choose(r,a,hand.find(expansion));
        const all=g.picks.map(p=>p.faction).concat(g.factionDeck);
        assert.equal(new Set(all).size,r.pool().length);assert.equal(all.length,r.pool().length);
      }
    }
  }
});
test('wheel redraws honour rejections, preserve one-card rulings and protect the mix when eligible',()=>{
  const r=rig();
  for(const c of r.tribunal.cases){
    const g=setup(r,8,3,['base','pok','te'],'ruling');
    const a=g.assignments[0],old=r.draw(a);
    const penalty=r.tribunal.sentence(c,3,0,8);
    r.tribunal.release(a,penalty);
    const next=r.draw(a);
    assert.equal(next.length,penalty.size);
    assert.ok(next.every(f=>!old.includes(f)));
    if(next.length>=2){assert.ok(next.some(expansion));assert.ok(next.some(f=>f.exp==='base'))}
  }
});
test('an expansion-heavy Classic hand held back one seat leaves enough for the next delegate',()=>{
  const r=rig(),g=setup(r,6,4,['base','te'],'tight');
  const held=g.assignments[0];r.draw(held);
  g.assignments.splice(0,2,g.assignments[1],held);
  const next=r.draw(g.assignments[0]);
  assert.equal(next.length,4);assert.ok(next.some(expansion));
  assert.ok(!next.some(f=>held.options.includes(f)));
});
