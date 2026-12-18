import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({entryPoints:[fileURLToPath(new URL('../island/structure-art.ts',import.meta.url))],bundle:true,format:'esm',platform:'node',write:false});
const {drawKordaStructure}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
function trace(k,v=0,t=0,night=false){
 const records=[];const raw={fillRect(...p){records.push(['rect',raw.fillStyle,...p]);},translate(...p){records.push(['translate',...p]);}};
 const canvas=new Proxy(raw,{get:(o,k)=>k in o?o[k]:()=>{}});
 drawKordaStructure(canvas,k,v,t,night);
 return records;
}
test('every illustrated structure and mission fixture has its own non-empty detailed raster drawing',()=>{
 const keys=['tower','booth','house','saltshed','workshop','ferry','boat','bluff','cairn','gate','crane','market','goal','sleeve','raft','rack','worktable','keeper','lock','dockhand','beacon','lantern','bench','door','buoy','bollard','net','wheel','winch','pump','post','peg','plank','roofstep','freight','cleat','gauge'];
 const fingerprints=new Set();
 for(const k of keys){
  const px=trace(k).filter(r=>r[0]==='rect');assert(px.length>=8,k+' raster detail');
  assert(new Set(px.map(r=>r[1])).size>=3,k+' colour separation');
  const fp=JSON.stringify(px);assert(!fingerprints.has(fp),k+' reused another object drawing');fingerprints.add(fp);
 }
 assert.equal(fingerprints.size,37);
});
test('four house variants, two lamp states, rocking buoy and blowing pennant visibly differ',()=>{
 assert.equal(new Set([0,1,2,3].map(v=>JSON.stringify(trace('house',v)))).size,4);
 assert.notDeepEqual(trace('tower',0,0,false),trace('tower',0,0,true));
 assert.notDeepEqual(trace('buoy',0,0),trace('buoy',0,.75));
 assert.notDeepEqual(trace('sleeve',0,0),trace('sleeve',0,.75));
});

test('arrival timetable and working skiffs have separate native pixel art and stable anchors',()=>{
 const s=[0,1,2].map(v=>trace('boat',v).filter(r=>r[0]==='rect'));
 assert.equal(new Set(s.map(a=>JSON.stringify(a))).size,3);
 for(const a of s){assert(a.length>180);for(const [, ,x,y,w,h] of a){assert([x,y,w,h].every(Number.isInteger));assert(x>=-51&&x+w<=52&&y>=-32&&y+h<=16);}}
 assert.notEqual(s[0].length,s[2].length,'separate cargo silhouettes, not three recolours');
 const sign=trace('landing-sign',0,0,false).filter(r=>r[0]==='rect');
 assert(sign.length>110);assert(sign.every(([, ,x,y,w,h])=>x>=-29&&x+w<=35&&y>=-48&&y+h<=8));
 assert.notDeepEqual(trace('landing-sign',0,0,false),trace('landing-sign',0,0,true));
});
