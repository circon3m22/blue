'use strict';
const fs = require('node:fs'),path=require('node:path'),vm=require('node:vm'),
  { test }=require('node:test'), assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'..','korda','cinema-budget.js'),'utf8');
function setup({q='',economy=false}={}){
  const events=new Map(),doc={hidden:false,
    addEventListener:(k,fn)=>events.set(k,fn), removeEventListener:(k,fn)=>{if(events.get(k)===fn)events.delete(k)}};
  const W={document:doc,URLSearchParams,location:{search:q}};
  vm.runInNewContext(src,W);
  const g=W.KordaLiveBudget.create({economy}), status={t:0};
  g.tick(0);
  return {g,doc,events,advance(ms,dt){for(let i=0;i<Math.ceil(ms/dt);i++)g.tick(status.t+=dt);return g.tier},
    gap(ms){return g.tick(status.t+=ms)}};
}
test('native 30/60/120 Hz stay full; unknown/prototype URL values fall back to auto',()=>{
  for(const [hz,q] of [[30,''],[60,'?cinemaQuality=toString'],[120,'?cinemaQuality=auto']]){
    const h=setup({q});assert.equal(h.advance(45000,1000/hz),2);
  }
});
test('sustained slow frames lower to balanced; stable headroom recovers slowly without repeated oscillation',()=>{
  const h=setup();h.advance(1900,16);assert.equal(h.advance(1200,95),2);
  assert.equal(h.advance(1700,95),1);
  assert.equal(h.advance(6700,95),1);assert.equal(h.advance(9000,16),1);
  assert.equal(h.advance(20000,16),2);
  assert.equal(h.advance(45000,95),1); // Auto never selects the supersampled native path.
  assert.equal(h.advance(1500,16),1);
});
test('economy cannot auto-upgrade to high; deterministic overrides including off',()=>{
  const h=setup({economy:true});assert.equal(h.advance(90000,10),1);
  for(const [q,level] of [['off',0],['0',0],['low',1],['1',1],['high',2],['2',2]]){
    const t=setup({q:'?cinemaQuality='+q,economy:true});
    assert.equal(t.advance(60000,100),level);
  }
});
test('isolated 2s hitch, sporadic upload and hidden interval do not trigger recovery or downgrade',()=>{
 const h=setup();h.advance(5000,16);h.gap(3000);assert.equal(h.g.tier,2);
 for(let i=0;i<8;i++){h.gap(320);h.advance(800,16);}
 assert.equal(h.g.tier,2);
 h.doc.hidden=true;h.events.get('visibilitychange')();h.advance(40000,400);
 h.doc.hidden=false;h.events.get('visibilitychange')();assert.equal(h.advance(2900,68),2);
});
test('visible repeated multi-second frames downgrade; disposal removes listener and freezes decisions',()=>{
  const h=setup();h.gap(1900);h.gap(1900);assert.equal(h.g.tier,2);h.gap(1900);assert.equal(h.g.tier,1);
  h.g.dispose();h.g.dispose();assert.equal(h.events.size,0);assert.equal(h.advance(90000,16),1);
});
test('mixed repeated severe stalls demote promptly; a lone wake or explicit idle reset does not',()=>{
  const mostly=setup();assert.equal(mostly.advance(1600,400),1);
  const mixed=setup();
  mixed.gap(1700);mixed.gap(800);mixed.gap(1700);assert.equal(mixed.g.tier,2);
  mixed.gap(800);assert.equal(mixed.g.tier,1);
  const isolated=setup();
  for(let i=0;i<8;i++){isolated.gap(1200);isolated.advance(100,16);}
  assert.equal(isolated.g.tier,2);
  isolated.gap(1900);isolated.gap(900);isolated.g.resetTiming();
  isolated.gap(1900);isolated.gap(900);assert.equal(isolated.g.tier,2);
  // Clock corrections never inflate the next sample.
  isolated.g.resetTiming();isolated.g.tick(100000);isolated.g.tick(99900);
  isolated.g.tick(100016);assert.equal(isolated.g.tier,2);
});
