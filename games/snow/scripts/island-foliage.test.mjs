import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const {outputFiles:[compiled]}=await build({stdin:{contents:`export {FoliageMotion,applyFoliagePose} from './island/foliage-motion'; export {IslandSession} from './island/session'; export {IslandControls} from './island/controls'; export {islandPlantsNear,terrainAt} from './island/world';`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {FoliageMotion,applyFoliagePose,IslandSession,IslandControls,islandPlantsNear,terrainAt}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const dt=1/120,east={x:1,y:0},idle={paw:false,roll:false,riding:false};
const plant=(kind='palm',x=0,y=0)=>({kind,x,y,s:1,v:1});
function pass(m,near,pt,steps,input=idle,face=east){for(let i=0;i<steps;i++)m.step(dt,pt,face,input,near);}
const at=(x,y=0)=>({x,y});
const swing=(m,near,pt,face=east)=>{m.step(dt,pt,face,{...idle,paw:true},near);m.step(dt,pt,face,idle,near);};

test('contact bends and compresses beach rosettes, releases with a damped rebound, and leaves no state at rest',()=>{
 const m=new FoliageMotion(),p=plant('green'),player=Object.freeze(at(-4));
 pass(m,[p],at(-35),1);pass(m,[p],player,30);
 const s=m.pose(p);assert.ok(s.bend>.10);assert.ok(s.squash>.36);assert.ok(m.counts.debris>0);
 const peak=s.squash;pass(m,[],at(70),35);
 assert.ok(s.squash<peak*.27);pass(m,[],at(70),300);assert.deepEqual(m.counts,{plants:0,debris:0});
 assert.deepEqual(player,at(-4),'foliage never rewrites movement or progression');
});
test('rolls and buggy wheels flatten brush further; a head-on vertical contact still deflects a tree',()=>{
 const bend=input=>{const m=new FoliageMotion(),p=plant('fern');pass(m,[p],at(0),90,input);return m.pose(p).squash;};
 assert.ok(bend({...idle,roll:true})>bend(idle)+.15);assert.ok(bend({...idle,riding:true})>bend({...idle,roll:true})+.08);
 const m=new FoliageMotion(),tree=plant();pass(m,[tree],at(0,-3),55,idle,{x:0,y:1});assert.ok(m.pose(tree).bend>0);
});
test('three distinct directional paw sweeps fell a palm; a held attack is one strike, with retained stump and landing debris',()=>{
 const m=new FoliageMotion(),p=plant(),near=[p];
 pass(m,near,at(-25),80,{...idle,paw:true});assert.equal(m.pose(p).hp,3);
 m.step(dt,at(-25),east,idle,near);swing(m,near,at(-25));assert.equal(m.pose(p).hp,1);swing(m,near,at(-25));
 const n=m.pose(p);assert.equal(n.hp,0);assert.ok(n.fall>0&&n.fall<.1);
 pass(m,near,at(-25),38);assert.ok(n.fall>.2&&n.fall<.9);assert.ok(m.shadowScale(p)<1);
 pass(m,near,at(-25),60);assert.equal(n.fall,1);assert.equal(m.shadowScale(p),.14);assert.ok(m.counts.debris>0);
 let px=0;assert.equal(applyFoliagePose({set fillStyle(_v){},fillRect(){px++;}},p,m),false);
 assert.ok(px>20,'the root and break fibres were rendered in pixel rows');
 swing(m,near,at(-25));assert.equal(n.hp,0);assert.equal(n.fall,1);
});
test('aim, reach, gated landmarks, claimed props and seated attacks cannot damage island mission fixtures',()=>{
 for(const p of [plant('gate'),plant('cairn'),plant('net'),plant('boat'),plant('landingBoard'),{...plant('green'),gate:'anything'},plant('palm',70),plant('palm',-20)]){
 const m=new FoliageMotion();swing(m,[p],at(0));assert.equal(m.pose(p),undefined,'unexpected hit '+p.kind);
 }
 const m=new FoliageMotion(),p=plant();pass(m,[p],at(-22),80,{...idle,paw:true,riding:true});assert.equal(m.pose(p).hp,m.pose(p).max);
});
test('brush is cut down and re-sprouts, separated poses do not cross a warp, and transient tables stay bounded',()=>{
 const m=new FoliageMotion(),p=plant('green');
 swing(m,[p],at(-25));swing(m,[p],at(-25));pass(m,[p],at(-25),50);
 assert.equal(m.pose(p).fall,1);for(let i=0;i<290;i++)m.step(.1,at(80),east,idle,[]);assert.equal(m.pose(p),undefined);
 const distant=plant('fern',300);m.step(dt,at(700),east,idle,[distant]);assert.equal(m.pose(distant),undefined);
 for(let i=0;i<320;i++){const tree=plant('palm',i*50);swing(m,[tree],at(tree.x-25));}
 assert.ok(m.counts.plants<=192);assert.ok(m.counts.debris<=100);
});
test('stable on the 120 Hz production clock, 60 Hz and 30 Hz; brushes share stable identity when regenerated',()=>{
 function simulate(step){
 const m=new FoliageMotion(),p=plant('fern');for(let i=0;i<Math.round(.5/step);i++)m.step(step,at(-4),east,idle,[p]);return m.pose({...p});
 }
 const a=simulate(1/120);for(const d of [1/60,1/30]){const b=simulate(d);assert.ok(Math.abs(a.bend-b.bend)<.002);assert.ok(Math.abs(a.squash-b.squash)<.002);}
});

test('actual island controls strike the real authored palm at the combat impact tick; a held key cannot repeat, scenery cannot advance the story',()=>{
 const s=new IslandSession({initial:null,warning:'',write(){}}),i=new IslandControls;
 const palms=islandPlantsNear(796,3860,490).filter(p=>p.kind==='palm').sort((a,b)=>a.x-b.x);
 const tree=palms.find(t=>!['water','shallow'].includes(terrainAt(t.x-22,t.y,s))&&
   !islandPlantsNear(t.x-22,t.y,46).some(p=>p!==t&&p.x>t.x-22&&Math.abs(p.y-t.y)<27));
 assert.ok(tree,'the real beach has an accessible freestanding palm');
 const start={x:tree.x-22,y:tree.y},stage=s.mission.stage;
 s.warp(start.x,start.y);s.facing={...east};
 const run=n=>{for(let k=0;k<n;k++)s.step(i.sample(),dt);};
 i.key('KeyJ',true);run(20);assert.equal(s.foliage.pose(tree),undefined,'no scenery damage during combat wind-up');
 run(2);assert.equal(s.foliage.pose(tree).hp,3);run(85);assert.equal(s.foliage.pose(tree).hp,3,'no repeats on a held key');i.key('KeyJ',false);
 for(const hp of [1,0]){i.key('KeyJ',true);i.key('KeyJ',false);run(24);assert.equal(s.foliage.pose(tree).hp,hp);run(26);}
 run(155);assert.equal(s.foliage.pose(tree).fall,1);assert.deepEqual(s.player,start);assert.equal(s.mission.stage,stage);
});
