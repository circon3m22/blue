/** Unit-level persistence contract against the real Eyrie controller.
 * Artificial HP values are boundary inputs to an isolated instance; this
 * intentionally does not claim that anyone has completed the cave campaign.
 * No browser, saves of actual players, or files are written.
 */
const {test}=require('node:test')
const fs=require('node:fs'),vm=require('node:vm'),T=require('three'),src=require('node:path').join(__dirname,'..')+'/',nil=()=>{};
function run(stored){
 let pos=new T.Vector3(),ck=null,db=JSON.stringify(stored),k={data:stored,persist(){db=JSON.stringify(k.data)}};
 class Node{constructor(){this.hidden=false;this.children={}}querySelector(q){return this.children[q]??=new Node()}append(){} }
 const env=vm.createContext({document:{createElement:()=>new Node(),getElementById:()=>new Node()},addEventListener:nil,Grotto:{finish:nil,iceWave:()=>({cancel:nil,advance:nil})},SkebobFlight:{hide:nil}});
 vm.runInContext(fs.readFileSync(src+'skebob.js','utf8'),env);
 vm.runInContext(fs.readFileSync(src+'eyrie.js','utf8').replace('return {get stage(){','return {king:()=>boss,freeChick,get stageCheckpoint(){return checkpoint},get stage(){'),env)
 const tree=new T.Scene(),art=()=>new T.Group(),api={ridge:{nests:[[0,0,0],[1,1,1],[2,2,2]],camps:[]},fixed:()=>true,travel:v=>pos.copy(v),checkpoint:v=>ck=v.clone(),coin:nil,play:nil,heal:nil,floor:()=>0,music:nil,change:nil,forceTop:nil};
 const y=env.createEyrie(T,tree,art,k,api);return {y,get db(){return db},pos,k};
}
const assert=require("node:assert/strict")
for(const n of [35,25,24,12,11,1,0])test('Eyrie cold load at '+n+' HP retains phase, cages and last rescue point',()=>{
 let first=run({end:true,loot:{}});first.y.enter(0)
 for(let i=0;i<3;i++)first.y.freeChick(i)
 first.y.revive()
 const expected=[864,119,1859]
 assert.deepEqual(first.pos.toArray(),expected)
 let g=first.y.king();g.hp=n;first.y.struck(g)
 let restored=run(JSON.parse(first.db));restored.y.enter(0,true);restored.y.revive();let h=restored.y.king()
 assert.equal(h.hp,n)
 if(n)assert.equal(h.phase,n<=12?3:n<=24?2:1)
 assert.equal(!!restored.k.data.eyrie.done,!n)
 assert.equal(restored.k.data.eyrie.saved,7)
 assert.equal(restored.y.stageCheckpoint,5)
 assert.deepEqual(restored.pos.toArray(),expected)
})
const map=vm.runInNewContext(fs.readFileSync(src+'eyrie.js','utf8')+';eyriePlan()')
for(let i=0;i<3;i++)for(const locked of [true,false])test(map.rooms[i][3]+': reachable rooms '+(locked?'before seal opens':'after seal opens'),()=>{
 const f=map.field(map.key(...map.rooms[i].slice(0,2)),locked)
 const reaches=map.rooms.map(([x,z])=>!!f[map.key(x,z)])
 assert.equal(reaches.filter(Boolean).length,locked?11:12)
 assert.equal(reaches[11],!locked)
})
