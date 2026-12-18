import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`export {paintLand,onPlankedDeck} from './island/land-art'; export {islandPlantsNear} from './island/world'; export {drawMangroveShadow} from './island/mangrove-depth'; export {districts,routes,landAt,terrainAt} from './island/world-geo.mjs';`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {paintLand,onPlankedDeck,islandPlantsNear,drawMangroveShadow,districts,routes,landAt,terrainAt}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const initial={hud:{chapter:'arrival'},notes:new Set()},completed={hud:{chapter:'free_roam'},notes:new Set(['thread'])};
// CPU raster target: exactly the same baked pixels that are uploaded as GPU textures in the game.
function tile(x,y,state=initial){
 let result;globalThis.document={createElement(type){assert.equal(type,'canvas');return {width:0,height:0,getContext(){const owner=this;return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(im){owner.pixels=new Uint32Array(im.data.buffer)}}}}}};
 const c={save(){},restore(){},setTransform(){},getTransform(){return {a:1,b:0,c:0,d:1,e:0,f:0}},drawImage(sheet){result=sheet}};
 paintLand(c,{left:x,top:y,right:x+1e-6,bottom:y+1e-6},state);
 return result;
}
test('all districts have a drawn native land plate, but the open ocean stays fully transparent',()=>{
 for(const d of districts){const sheet=tile(d.x,d.y);assert.equal(sheet.width,96,d.id);assert.equal(sheet.height,96,d.id);const tones=new Set(sheet.pixels);assert(tones.size>18,`${d.id} lost its surface detail`);assert.equal(tile(d.x,d.y),sheet,'hot scene reuses its baked tile');}
 assert(tile(-500,-500).pixels.every(p=>p===0),'the ocean must not gain ground flecks or roads');
});
test('unlocking the lagoon cut paints planks at its real offshore centre; initial saves never show it',()=>{
 const road=routes.find(r=>r.id==='lagoon-cut');const [x,y]=road.pts.find(([x,y])=>!landAt(x,y));
 const px=Math.floor((x%192)/2),py=Math.floor((y%192)/2),k=py*96+px;
 assert.equal(tile(x,y,initial).pixels[k],0);assert.notEqual(tile(x,y,completed).pixels[k],0);assert.equal(tile(x,y,initial).pixels[k],0);
});
test('lighthouse apron no longer fills a rectangle and the floating market has open slips',()=>{
 assert(!onPlankedDeck(4428,1100));assert(onPlankedDeck(4490,986));assert(onPlankedDeck(4490,1040));
 assert(!onPlankedDeck(1220,3325));assert(onPlankedDeck(1350,3325));
});

test('new northwest trees have stable anchors, several silhouettes and never grow over a road or ocean',()=>{
 const near=islandPlantsNear(2905,1625,670).filter(p=>p.kind==='palm'&&p.v>=6);
 assert(near.length>=12);assert(new Set(near.map(p=>p.v)).size>=6);
 for(const p of near){assert(landAt(p.x,p.y));assert(!['water','shallow','trail','bridge'].includes(terrainAt(p.x,p.y,completed)));assert(islandPlantsNear(p.x,p.y,1).includes(p));}
 const reeds=islandPlantsNear(2260,2980,440).filter(p=>p.kind==='fern'&&p.v>=8);
 assert(reeds.length>=10);for(const p of reeds)assert(!['water','trail','bridge'].includes(terrainAt(p.x,p.y,completed)));
});

test('felled mangrove keeps only its stump footprint; crown shadow returns gradually',()=>{
 let broad=[],contact=0;
 const sheet={fillRect(){},translate(){},set fillStyle(_v){},set imageSmoothingEnabled(_v){}};
 const stub={createElement(){return {getContext(){return sheet;}}}};
 const old=globalThis.document;globalThis.document=stub;
 const ctx={globalAlpha:1,save(){},restore(){this.globalAlpha=1;},drawImage(){broad.push(this.globalAlpha);},fillRect(){contact++;}};
 try {
  const tree={x:2230,y:2890,v:7};drawMangroveShadow(ctx,tree,0,.14,.17);
  assert.deepEqual(broad,[]);assert.ok(contact>0);
  broad=[];contact=0;drawMangroveShadow(ctx,tree,0,.57,.17);
  assert.ok(broad.length===2&&broad[0]>.40&&broad[0]<.43);assert.ok(contact>0);
  broad=[];contact=0;drawMangroveShadow(ctx,tree,0,1,.17);
  assert.ok(broad.length===2&&broad[0]>.80);assert.equal(contact,0);
 } finally {globalThis.document=old;}
});
