const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','photo-touch.js'),'utf8');
function fixture(){
  class Target{
    handlers=new Map();
    addEventListener(name,fn){if(!this.handlers.has(name))this.handlers.set(name,[]);this.handlers.get(name).push(fn)}
    removeEventListener(name,fn){this.handlers.set(name,(this.handlers.get(name)||[]).filter(f=>f!==fn))}
    dispatch(name,e){for(const fn of [...this.handlers.get(name)||[]]){fn(e);if(e.stop)break}}
  }
  const window=new Target, document=new Target, canvas=new Target, panel=new Target;
  canvas.contains=()=>false;panel.contains=()=>false;
  const cap=new Set();
  canvas.setPointerCapture=id=>cap.add(id);
  canvas.hasPointerCapture=id=>cap.has(id);
  canvas.releasePointerCapture=id=>{cap.delete(id);canvas.dispatch('lostpointercapture',event(id,0,0))};
  let t=0,id=0,enabled=true,captures=0,exits=0,orbits=[],zooms=[],timers=new Map();
  const context={window,document,performance:{now:()=>t},
    setTimeout(fn,delay){timers.set(++id,{at:t+delay,fn});return id},
    clearTimeout(id){timers.delete(id)}};
  vm.createContext(context);vm.runInContext(source+'\nglobalThis.PhotoTouch=PhotoTouch',context);
  const api=context.PhotoTouch.bind(canvas,{enabled:()=>enabled,orbit:(x,y)=>orbits.push([x,y]),zoom:(a,b)=>zooms.push([a,b]),capture:()=>captures++,exit:()=>{exits++;enabled=false}});
  function advance(ms,run=true){
    const target=t+ms;if(run)for(;;){let x=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];if(!x||x[1].at>target)break;timers.delete(x[0]);t=x[1].at;x[1].fn();}t=target;
  }
  function event(pointerId,x,y,opts={}){
    return {pointerId,clientX:x,clientY:y,pointerType:'touch',target:canvas,button:0,detail:1,cancelable:true,
      preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stop=true},...opts};
  }
  function fire(name,id,x=100,y=100,opts={}){const e=event(id,x,y,{type:name,...opts});window.dispatch(name,e);return e}
  const down=(id,x,y,opts)=>fire('pointerdown',id,x,y,opts),move=(id,x,y)=>fire('pointermove',id,x,y),up=(id,x,y)=>fire('pointerup',id,x,y);
  return {api,down,move,up,fire,advance,window,document,canvas,panel,cap,setEnabled:b=>enabled=b,counts:()=>({captures,exits,orbits,zooms})};
}
let passed=0;
function test(name,fn){fn(fixture());console.log('PASS',name);passed++}
test('stationary long hold captures once only',q=>{assert(q.down(1).stop);q.advance(649);assert.equal(q.counts().captures,0);q.advance(1);assert.equal(q.counts().captures,1);q.advance(2000);q.up(1);assert.equal(q.counts().captures,1);assert.equal(q.counts().exits,0)});
test('late timer fallback captures once on release at 800ms',q=>{q.down(1);q.advance(800,false);q.up(1);assert.equal(q.counts().captures,1)});
test('small touch jitter is not orbit; stationary hold remains',q=>{q.down(1);q.move(1,106,103);q.advance(651);q.up(1,106,103);assert.equal(q.counts().captures,1);assert.equal(q.counts().orbits.length,0)});
test('left side drag orbits, includes initial motion and never captures',q=>{q.down(1,20,20);q.move(1,25,20);q.move(1,40,30);q.move(1,50,45);q.advance(800);q.up(1,20,20);assert.deepEqual(q.counts().orbits,[[20,10],[10,15]]);assert.equal(q.counts().captures,0)});
test('right side drag that returns to start never becomes tap',q=>{q.down(1,600,100);q.move(1,625,120);q.move(1,600,100);q.up(1,600,100);q.advance(50);q.down(1,600,100);q.up(1,600,100);assert.equal(q.counts().exits,0)});
test('nearby double tap exits; single tap does not capture',q=>{q.down(1);q.advance(30);q.up(1);q.advance(150);q.down(2,106,104);q.advance(30);q.up(2,106,104);assert.equal(q.counts().exits,1);assert.equal(q.counts().captures,0)});
test('far apart or slow taps never exit',q=>{q.down(1);q.up(1);q.down(2,180,100);q.up(2,180,100);q.advance(380);q.down(1,180,100);q.up(1,180,100);assert.equal(q.counts().exits,0)});
test('pinch zoom owns both fingers; residual one finger cannot drag or tap',q=>{q.down(1,100,100);q.advance(80);q.down(2,200,100);q.move(2,220,100);q.move(1,90,100);q.up(2,220,100);q.move(1,20,120);q.advance(800);q.up(1);assert.deepEqual(q.counts().zooms,[[100,120],[120,130]]);assert.equal(q.counts().captures,0);assert.equal(q.counts().orbits.length,0);assert.equal(q.counts().exits,0)});
test('third finger blocks gestures until all lift',q=>{q.down(1);q.down(2,200,100);q.down(3,350,100);q.move(3,400,100);q.up(3);q.move(2,220,100);q.up(2);q.advance(900);q.up(1);assert.equal(q.counts().captures,0);assert.deepEqual(q.counts().zooms,[])});
test('pointercancel cancels timer and blocks remaining contact',q=>{q.down(1);q.advance(200);q.down(2,200,100);q.fire('pointercancel',2,200,100);q.move(1,130,100);q.advance(800);q.up(1);assert.equal(q.counts().captures,0);assert.equal(q.counts().orbits.length,0)});
test('lost capture cancels hold and prevents subsequent combat events',q=>{q.down(1);q.advance(200);q.cap.delete(1);q.canvas.dispatch('lostpointercapture',{pointerId:1,clientX:100,clientY:100,cancelable:true,preventDefault(){},stopImmediatePropagation(){}});q.advance(800);assert(q.up(1).stop);assert.equal(q.counts().captures,0)});
test('rotation resets hold and blocks terminal event even after mode exit',q=>{q.down(1);q.advance(300);q.window.dispatch('go2orientation',{});q.setEnabled(false);q.advance(800);assert(q.up(1).stop);assert.equal(q.counts().captures,0);assert(!q.down(2).stop)});
test('rotation/reset clears incomplete double tap',q=>{q.down(1);q.up(1);q.window.dispatch('resize',{});q.advance(100);q.down(1);q.up(1);assert.equal(q.counts().exits,0)});
test('visibility change resets timer and capture',q=>{q.down(1);q.document.dispatch('visibilitychange',{});q.advance(800);assert.equal(q.counts().captures,0);assert(!q.cap.has(1))});
test('out-of-mode touch events and desktop mouse events pass through',q=>{assert(!q.down(1,100,100,{pointerType:'mouse'}).stop);q.setEnabled(false);assert(!q.down(2).stop);q.advance(800);assert.equal(q.counts().captures,0)});
test('HUD touches do not own canvas or create capture',q=>{assert(!q.down(1,100,100,{target:q.panel}).stop);q.advance(800);assert.equal(q.counts().captures,0)});
test('post-exit compatibility click absorbed; fresh outside touch click allowed',q=>{q.down(1);q.up(1);q.advance(80);q.down(1);q.up(1);assert(q.fire('click',1,100,100,{pointerType:''}).stop);q.down(3,105,101,{target:q.panel});assert(!q.fire('click',3,105,101,{target:q.panel,pointerType:'touch'}).stop)});
test('late native TouchEvent end after double-tap exit is still photo-owned',q=>{q.down(1);q.up(1);q.advance(80);q.down(1);q.up(1);assert(q.fire('touchend',1).stop);q.advance(10);q.down(2);assert(!q.fire('touchend',2).stop);assert(!q.fire('click',2).stop)});
test('destroy removes handlers and timers',q=>{q.down(1);q.api.destroy();q.advance(800);assert.equal(q.counts().captures,0);assert(!q.down(2).stop)});
console.log(passed+' / '+passed+' touch tests passed');
