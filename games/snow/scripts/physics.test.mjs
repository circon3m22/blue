import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const compiled=await build({
  stdin:{contents:`
    export {SnowField,SnowEngine} from './src/snow-engine';
    export {World,input} from './lab/world';
    export {defaultNeighborhoodProgress} from './go/app/neighborhood-progress';
  `,resolveDir:fileURLToPath(new URL('../',import.meta.url))},
  bundle:true,format:'esm',platform:'node',write:false
});
const {SnowField,SnowEngine,World,input,defaultNeighborhoodProgress}=await import(
  'data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64')
);
const events={change(){},progress(){},home(){},run(){},sound(){}};
function drift(){
  const engine=SnowEngine.forTest(defaultNeighborhoodProgress(),events,'intro:drift');
  engine.takeControl();
  return engine;
}
function tick(engine,frames){
  for(let i=0;i<frames;i++)engine.advance(1/60);
}

test('SnowField compacts and fresh snow softens a track, even across a tile seam',()=>{
  const field=new SnowField(),x=576,y=1296;
  const fresh=field.height(x,y);
  assert.ok(fresh>20);
  field.press(x,y,0,true,.72);
  const once=field.height(x,y);
  field.press(x,y,0,true,.72);
  assert.ok(once<fresh&&once-field.height(x,y)<fresh-once);
  assert.ok(field.firmness(x-1,y)>.4&&field.firmness(x+1,y)>.4);
  const packed=field.firmness(x,y);
  for(let i=0;i<30;i++)field.deposit(x,y,18,16,4,true);
  assert.ok(field.firmness(x,y)<packed);
  assert.ok(field.original(x,y)<=fresh+6.001);
  assert.ok(field.takeDirty().length>0);
  assert.equal(field.dirty,false);
});

test('Fresh banks settle locally and conserve displaced volume',()=>{
  const field=new SnowField(),x=600,y=1278;
  const sum=()=>{
    let v=0;
    for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++)v+=field.height(x+i*6,y+j*6);
    return v;
  };
  const full=sum();
  field.press(x,y,.27,true,.94);
  const volume=sum(),v=field.version;
  assert.ok(volume<full&&field.height(x,y)<field.original(x,y));
  for(let i=0;i<45;i++)field.settle();
  assert.ok(field.version>v&&Math.abs(sum()-volume)<.002);
  const stable=field.version;
  field.settle();
  assert.equal(field.version,stable);
});

test('Walking back through a drift is faster, standing still stops displacing snow',()=>{
  const e=drift();
  const start=e.player.x;
  e.setInput(1,0);tick(e,140);
  const end=e.player.x;
  assert.ok(e.lastPaw&&e.sink>0);
  e.setInput(-1,0);tick(e,140);
  assert.ok(end-e.player.x>(end-start)*1.05);
  e.setInput(0,0);tick(e,140);
  const v=e.field.version;
  tick(e,100);
  assert.equal(e.field.version,v);
});

test('A roll ploughs a continuous track and a jump compresses snow only on landing',()=>{
  const e=drift();
  const {x,y}=e.player;
  assert.ok(e.jump());
  assert.equal(e.dodge(),false);
  tick(e,25);
  assert.equal(e.field.version,0);
  tick(e,23);
  assert.ok(e.lastLanding&&e.field.height(x,y)<e.field.original(x,y));
  assert.ok(e.dodge());
  assert.equal(e.jump(),false);
  tick(e,18);
  assert.ok(e.lastPlow&&e.player.x>x);
  assert.ok(e.field.firmness((x+e.player.x)/2,y)>.4);
});

test('The same fixed terrain steps give the same result at 30 and 60 fps',()=>{
  const a=drift(),b=drift();
  a.setInput(1,0);b.setInput(1,0);
  tick(a,180);
  for(let i=0;i<90;i++)b.advance(1/30);
  assert.deepEqual(a.player,b.player);
  assert.equal(a.field.version,b.field.version);
  assert.equal(a.sink,b.sink);
});

test('Winter props break and a burst deforms the same SnowField',()=>{
  const w=new World(true,[{kind:'crate',x:20,y:0,r:12,scale:1,variant:0}]);
  const keys=input(),field=new SnowField();
  w.onSnow=(x,y,r)=>field.press(600+x,1278+y,0,true,.98,r*2);
  keys.punch=true;
  for(let i=0;i<60;i++)w.step(keys);
  assert.equal(w.objects.length,0);
  w.bursts.release(w,{x:20,y:0});
  for(let i=0;i<90;i++)w.step(keys);
  assert.ok(field.firmness(620,1278)>.6);
});

test('The beach spawns enemies away from the player, with a clear path to swim',()=>{
  const w=new World(false),keys=input();
  assert.ok(w.crabs.length>0);
  for(let i=0;i<720;i++)w.step(keys);
  assert.equal(w.hp,3);
  keys.y=1;keys.sprint=true;
  for(let i=0;i<310;i++)w.step(keys);
  assert.ok(w.swimming);
});
