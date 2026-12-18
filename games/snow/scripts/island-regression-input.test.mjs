import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles:[compiled]}=await build({stdin:{contents:`
 export {IslandControls} from './island/controls';
 export {createKordaBuggy,stepKordaBuggy} from './island/korda-buggy';
`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'node',write:false});
const {IslandControls,createKordaBuggy,stepKordaBuggy}=await import('data:text/javascript;base64,'+Buffer.from(compiled.contents).toString('base64'));
const dt=1/120,env={move:(x,y,dx,dy)=>({x:x+dx,y:y+dy}),terrain:()=>'sand'};
function car(){const b=createKordaBuggy({x:0,y:0},0);b.riding=true;return b;}
function key(input,code,type='keydown',mod={}){
 const e={code,type,metaKey:false,altKey:false,ctrlKey:false,...mod};
 if(!input.filterKeyboardEvent(e))input.key(code,true);
}
function tick(input,b,n=1){for(let i=0;i<n;i++){
 const k=input.sample();
 stepKordaBuggy(b,{...k,steerOnly:!!(k.stick||k.gas||k.reverse),dx:k.driveX,dy:k.driveY},dt,env);
}}
const along=b=>b.vx*Math.cos(b.yaw)+b.vy*Math.sin(b.yaw);

test('a release with Ctrl/Alt/Meta held never leaves W, S, arrows, or Space latched',()=>{
 for(const mod of ['ctrlKey','altKey','metaKey']){
  const input=new IslandControls(),b=car();
  key(input,'KeyW');tick(input,b,60);assert.ok(b.throttle===1&&b.speed>50);
  key(input,'KeyW','keyup',{[mod]:true});tick(input,b,120);
  assert.equal(input.held.has('KeyW'),false);assert.equal(b.throttle,0);assert.ok(b.speed<15);
  for(const code of ['KeyS','ArrowUp','ArrowDown','ArrowLeft','Space']){
   key(input,code);assert.equal(input.held.has(code),true);
   key(input,code,'keyup',{[mod]:true});assert.equal(input.held.has(code),false);
  }
  key(input,'KeyW','keydown',{[mod]:true});assert.equal(input.held.has('KeyW'),false);
 }
});

test('a hybrid device can hold W or S and steer by touch; touch alone never drives',()=>{
 const input=new IslandControls(),b=car();
 // Even if a walking stick was displaced vertically before boarding, a
 // carried-over Y displacement cannot make the vehicle accelerate.
 input.stick(5,.8,1,true);tick(input,b,60);assert.equal(b.speed,0);assert.ok(b.steer>.25);
 key(input,'KeyW');tick(input,b,60);assert.equal(b.throttle,1);assert.ok(along(b)>80);
 key(input,'KeyW','keyup');tick(input,b,120);assert.equal(b.throttle,0);
 key(input,'KeyS');tick(input,b,100);assert.ok(along(b)<-40);
 assert.equal(b.throttle,1);assert.equal(input.thumb,5);
 input.release(5);tick(input,b,60);assert.ok(Math.abs(b.steer)<.01);assert.ok(along(b)<-40);
});

test('touch gas/reverse override opposite keyboard input; both pedals still brake',()=>{
 const input=new IslandControls(),b=car();
 key(input,'KeyS');input.pedal('gas',1);tick(input,b,60);assert.ok(along(b)>80);
 input.pedal('reverse',2);tick(input,b,90);
 assert.equal(b.brake,true);assert.equal(b.throttle,0);assert.ok(b.speed<5);
 input.releasePedal(1);key(input,'KeyS','keyup');key(input,'KeyW');tick(input,b,60);
 assert.equal(b.reversing,true);assert.ok(along(b)<-40);
 input.releasePedal(2);tick(input,b,85);
 assert.equal(b.reversing,false);assert.equal(b.throttle,1);assert.ok(along(b)>70);
});
