const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),T=require('three');
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8'),src=read('resident-stories.js'),base={chapter:1,delivered:false,freed:false,castle:{}};
const R=vm.runInNewContext(src+';ResidentStories');
test('all six optional stories use real progress flags, without promising an unearned rescue or delivery',()=>{
 assert.equal(R.rows.length,6);assert.equal(R.variant('ranger',base),null);assert.equal(R.variant('pilot',base),null);assert.equal(R.variant('smith',base),null);
 assert.equal(R.variant('doctor',base).after,false);assert.equal(R.variant('doctor',{...base,delivered:true}).after,true);
 assert.equal(R.variant('keeper',{...base,chapter:3}).after,false);assert.equal(R.variant('keeper',{...base,chapter:4}).after,true);
 assert.ok(R.variant('ranger',{...base,freed:true}));assert.ok(R.variant('pilot',{...base,castle:{flags:{b4:true}}}));assert.equal(R.variant('smith',{...base,castle:{flags:{b4:true}}}),null);
 assert.ok(R.variant('smith',{...base,castle:{flags:{b6:true}}}));assert.ok(R.variant('pilot',{...base,castle:{end:true}}));
 assert.equal(R.variant('mapmaker',{...base,castle:{ending:{complete:true}}}).after,true);
 assert.equal(new Set(R.rows.map(x=>R.variant(x.id,{chapter:7,delivered:true,castle:{end:true}}).id)).size,6);
});
// Import ONLY the actual authored native house rectangles from the current
// game source. Check the same local transforms and door/lot clearance.
function harbour(){
 const index=read('index.html'),start=index.indexOf('  var zf = ['),end=index.indexOf('    J2 =',start);
 assert(start>=0&&end>start);const {zf,n0,i0,s0}=vm.runInNewContext(index.slice(start,end).trim().replace(/,$/,';')+';({zf,n0,i0,s0})');
 const names=vm.runInNewContext(index.match(/const names=(\["Пекарня"[^;]+\]);/)[1]);
 const home=[...zf,n0,i0,...s0,[0,-94,12,16,2,0,0,0]].map(([x,z,w,d,k,a],i)=>{const number=i<zf.length?i:i===25?1:i+22-zf.length;return {x,z,r:w/2,l:d/2,a,door:(number%3-1)*.31*w,name:names[i],ruin:i>=zf.length+2&&i<zf.length+2+s0.length,c:Math.cos(a),s:Math.sin(a)}});
 const town=(h,x,z)=>[h.x+x*h.c+z*h.s,h.z-x*h.s+z*h.c],local=(h,x,z)=>[(x-h.x)*h.c-(z-h.z)*h.s,(x-h.x)*h.s+(z-h.z)*h.c];
 const lot=(x,z,pad=0)=>home.find(h=>{const [u,v]=local(h,x,z);return Math.abs(u)<h.r+pad&&Math.abs(v)<h.l+pad});
 return {openHomes:home.filter(h=>!h.ruin),town,local,lot};
}
test('all named home residents fit outside actual Rakushki plots and leave their real thresholds clear',()=>{
 const H=harbour(),plane=()=>4,port=(x,z)=>[x,z];
 for(const row of R.rows.filter(q=>q.house)){
  const h=H.openHomes.find(h=>h.name===row.house);assert.ok(h,row.house+' must be open');const p=R.place(H,port,plane,row);assert.ok(p,row.house);assert.equal(H.lot(p.x,p.z,.3),undefined);
  const [u,v]=H.local(h,p.x,p.z);assert.ok(Math.abs(u-h.door)>=1.24);assert.ok(v>=h.l+1.24);assert.ok(Math.hypot(u-h.door,v-h.l)<=2.6);
 }
});
test('native optional interaction records stable journal event and the delivered crates really appear',()=>{
 const H=harbour(),scene=new T.Scene(),seen=new Map(),progress={...base};let dlg;
 function Node(){this.children=[];this.append=(...v)=>this.children.push(...v);this.showModal=()=>{this.open=true;dlg=this};this.close=()=>{this.open=false;this.onclose?.()};this.remove=()=>{};this.focus=()=>{}}
 const E=vm.createContext({document:{createElement:()=>new Node(),body:new Node()},StoryJournal:{record:o=>seen.set(o.id,o)},islandCharacter:()=>{const g=new T.Group();g.pose=()=>{};return g;}});vm.runInContext(src,E);
 const world={ranger:{position:new T.Vector3(200,4,0)},keeper:{position:new T.Vector3(220,4,0)}},art=()=>new T.Group();
 const r=E.ResidentStories.create(T,scene,art,H,(x,z)=>[x,z],()=>4,world,()=>progress),doctor=r.slots.find(s=>s.row.id==='doctor'),p=new T.Vector3(doctor.anchor.x,4,doctor.anchor.z);
 let action=r.update(p,1,true);assert.match(action.name,/Доктор Липа/);assert.equal(doctor.props.stock.visible,false);assert.ok(r.talk(action));assert.equal(seen.size,1);dlg.close();
 action=r.update(p,2,true);assert.ok(r.talk(action));dlg.close();assert.equal(seen.size,1);
 progress.delivered=true;progress.chapter=2;action=r.update(p,3,true);assert.equal(doctor.props.stock.visible,true);assert.ok(r.talk(action));dlg.close();assert.equal(seen.size,2);
 const pilot=r.slots.find(s=>s.row.id==='pilot'),at=new T.Vector3(pilot.anchor.x,4,pilot.anchor.z);assert.equal(r.update(at,4,true),null);
 progress.castle.flags={b4:true};action=r.update(at,5,true);assert.match(action.name,/Лоцман/);assert.ok(pilot.actor.visible);assert.ok(r.talk(action));dlg.close();
 assert.equal(r.update(at,6,false),null);assert.equal(r.group.visible,false);
});
