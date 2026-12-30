const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../index.html','utf8');
const read=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const section=read('    function stairs(x,width','    const contour=');
function fixture(){
 const state={bank:5,step:5,house:false,calls:0};
 const ctx={Math,abs:Math.abs,min:Math.min,max:Math.max,ShellBay:{plazaY:9.4},lot:()=>state.house,Fl:(u,z)=>[u,z],floor:()=>null,Ws:()=>{state.calls++;return state.bank}};
 const h=vm.runInNewContext('const flights=[];'+section+';({flights,paving,clearsCheek})',ctx);
 return {h,state};
}
test('Both edges of all 13 real port stairs: safe curb step, iron-rail jump, feet clearance, head-on rise',()=>{
 const {h,state}=fixture();assert.equal(h.flights.length,13);
 for(const f of h.flights){
  for(const s of f.sections){
   const n=(s.n+s.end)/2,z=-n,bed=(s.y+s.high)/2,step=h.paving(f.x,z);
   for(const side of [-1,1]){
    state.bank=step-.05;
    assert.equal(h.clearsCheek(f,side,n,step,0),f.x!==0);
    assert.ok(h.clearsCheek(f,side,n,bed+1.14,1.14));
    if(f.x===0){
      assert.ok(!h.clearsCheek(f,side,n,bed+.65,.65));
      assert.ok(!h.clearsCheek(f,side,n,bed+5,0));
      assert.ok(!h.clearsCheek(f,side,f.sections[0].n+.12,step+2,2));
    }
    state.bank=step+.74;assert.ok(!h.clearsCheek(f,side,n,step+.1,.1));
    assert.ok(!h.clearsCheek(f,side,n,step,0));
    for(const delta of [-1.4,1.4]){
     state.bank=step+delta;
     assert.ok(!h.clearsCheek(f,side,n,step+2,2));
    }
    state.bank=-.3;assert.ok(!h.clearsCheek(f,side,n,step+2,2));
    state.bank=step;state.house=true;assert.ok(!h.clearsCheek(f,side,n,step+2,2));state.house=false;
    assert.ok(!h.clearsCheek(f,side,f.lower-2,step+2,2));
   }
  }
  for(const slab of f.slabs.filter(t=>t.step))assert.equal(h.paving(f.x,-(slab.a+slab.b)/2),slab.y);
 }
});
test('Only player paths opt in; camera/probes cannot pass solid objects through player jump rules',()=>{
 assert.ok(src.includes('B.contact(p,true,R);'));
 assert.ok(src.includes('port(w,I);'));
 assert.ok(src.includes('portContact(pos,stairJump=null)'));
 assert.ok(src.includes('B.contact(Kt, !1)'));
 assert.ok(src.includes('stair&&stairJump!==null&&y&&Harbour.clearsCheek('));
});
