const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
test('inventory references one exact transparent atlas covering every saleable trophy',()=>{
 const png=fs.readFileSync(path.join(root,'trophy-previews.png'));
 assert.equal(png.subarray(12,16).toString('ascii'),'IHDR');
 assert.equal(png.readUInt32BE(16),800);
 assert.equal(png.readUInt32BE(20),320);
 assert.equal(png[25],6,'RGBA transparent sprites');
 assert(png.length<100_000,'single small texture, no live icon renderer');
 const js=read('locker.js'),stamp='qa-'+createHash('sha256').update(png).digest('hex').slice(0,12);
 assert.ok(js.includes(`trophy-previews.png?v=${stamp}`));
 const ids=JSON.parse(js.match(/const trophyTiles=(\[[^\]]+\])/)[1].replace(/'/g,'"'));
 const vm=require('node:vm');
 const prices=vm.runInNewContext(read('arsenal.js')+';Arsenal.gamePrices',{localStorage:{getItem(){return null},setItem(){}}});
 assert.equal(ids.length,10);
 assert.deepEqual([...ids].sort(),Object.keys(prices).sort());
 // The native atlas is baked from these exact models -- regenerate if any
 // sculpt changes. No separate artist-authored SVG for this inventory.
 const sculpt=js.slice(js.indexOf('  function trophyMesh('),js.indexOf('  function world('))+
   js.slice(js.indexOf('    models.carcass=art('),js.indexOf('    const entries=[]'));
 assert.equal(createHash('sha256').update(sculpt).digest('hex'),'8280dffa822b66d14fb1a04290060ba6bd319a8ed765c001bf1aa40eca728d2f',
   'Regenerate trophy-previews.png with tests/render-trophy-previews.py after editing a world trophy model.');
 assert.ok(js.includes('viewBox="${x} ${y} 160 160"'));
 assert.ok(js.includes('if(unavailable)return'));
});
