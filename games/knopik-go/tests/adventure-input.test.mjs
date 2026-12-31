import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptAdventureHold } from '../app/game-input-guard.ts';
import { AdventureEngine, ADVENTURE_STEP } from '../app/adventure-engine.ts';
const { AdventureDodgeButton } = await import('../app/adventure-dodge-button.tsx');
function game() { return new AdventureEngine(3, { change() {}, checkpoint() {}, sound() {}, run() {}, bar() {} }); }
function tick(e, seconds) { for (let i=0;i<Math.ceil(seconds*60);i++) e.advance(ADVENTURE_STEP); }

test('a held direction or attack cannot restart after death clears the controls',()=>{
  const keys=new Set();
  for(const key of ['ArrowUp','KeyJ']){
    assert.equal(acceptAdventureHold(keys,key,false),true);
    assert.equal(acceptAdventureHold(keys,key,true),true);
  }
  keys.clear(); // game transition, while the physical keys can still be down
  for(const key of ['ArrowUp','KeyJ'])assert.equal(acceptAdventureHold(keys,key,true),false);
  assert.equal(keys.size,0);
  assert.equal(acceptAdventureHold(keys,'ArrowUp',false),true);
  assert.equal(acceptAdventureHold(keys,'KeyJ',false),true);
  assert.deepEqual([...keys],['ArrowUp','KeyJ']);
});

test('a secondary touch starts dodge immediately while joystick movement stays held',()=>{
  const e=game();e.player.x=150;e.player.y=435;e.setInput(1,0,false);tick(e,.05);
  const before=e.player.x;let prevented=0;
  const button=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>e.dodge()});
  button.props.onPointerDown({pointerId:12,pointerType:'touch',isPrimary:false,button:0,preventDefault(){prevented++;}});
  assert.ok(e.dodgeTime>0);assert.equal(prevented,1);assert.ok(e.invincible>0);
  tick(e,.2);assert.ok(e.player.x-before>80);assert.equal(e.player.y,435);
  tick(e,.06);const after=e.player.x;tick(e,.02);assert.ok(e.player.x>after);
});
test('a touch click cannot trigger another dash after recharge, while keyboard click remains supported',()=>{
  const e=game();e.player.x=150;e.player.y=435;e.setInput(1,0,false);
  const button=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>e.dodge()});
  button.props.onPointerDown({button:0,preventDefault(){}});tick(e,1);assert.equal(e.dodgeTime,0);
  button.props.onClick({detail:1});assert.equal(e.dodgeTime,0);
  button.props.onClick({detail:0});assert.ok(e.dodgeTime>0);
});
test('paused or recharging dodge controls ignore touch and keyboard activation',()=>{
  let uses=0;const button=AdventureDodgeButton({disabled:true,ready:false,onDodge:()=>uses++});
  button.props.onPointerDown({button:0,preventDefault(){}});button.props.onClick({detail:0});assert.equal(uses,0);
  const enabled=AdventureDodgeButton({disabled:false,ready:true,onDodge:()=>uses++});
  enabled.props.onPointerDown({button:2,preventDefault(){}});assert.equal(uses,0);
});

test('a short attack press between fixed steps fires exactly once, without an extra simulation step',()=>{
  const e=game(),time=e.time;
  e.setInput(0,0,true);e.requestAttack();e.setInput(0,0,false);
  assert.equal(e.time,time);assert.equal(e.punchSerial,0);
  e.advance(ADVENTURE_STEP/2);assert.equal(e.punchSerial,0);
  e.advance(ADVENTURE_STEP/2);assert.equal(e.punchSerial,1);
  tick(e,2);assert.equal(e.punchSerial,1);
});
test('cooldown and dodge still gate quick taps; held attacks repeat at the normal cadence',()=>{
  const e=game();e.requestAttack();e.setInput(0,0,true);tick(e,2);assert.ok(e.punchSerial>=2);
  e.setInput(0,0,false);const strikes=e.punchSerial;assert.ok(e.punchCooldown>ADVENTURE_STEP);
  e.requestAttack();tick(e,2);assert.equal(e.punchSerial,strikes,'do not replay a tap after cooldown');
  e.setInput(1,0,false);e.dodge();assert.ok(e.dodgeTime>0);e.requestAttack();tick(e,1);
  assert.equal(e.punchSerial,strikes,'do not replay a tap after dodge');
});
test('cancelled and interrupted attacks cannot fire on a later step or after resume',()=>{
  const e=game();e.requestAttack();e.cancelAttackRequest();e.advance(ADVENTURE_STEP);
  assert.equal(e.punchSerial,0);
  e.requestAttack();e.pause();e.requestAttack();e.resume();e.advance(ADVENTURE_STEP);
  assert.equal(e.punchSerial,0);
  e.requestAttack();e.advance(ADVENTURE_STEP);assert.equal(e.punchSerial,1);
});

test('a pending apartment attack is discarded at real campaign entry',()=>{
  const e=new AdventureEngine(3,{change(){},checkpoint(){},sound(){},run(){},bar(){}},{completedLevel:1});
  e.requestAttack();assert.equal(e.selectLevel(2),true);assert.equal(e.area,'sewer');
  tick(e,.2);assert.equal(e.punchSerial,0);
  e.requestAttack();tick(e,.05);assert.equal(e.punchSerial,1);
});

test('secondary pause touch commits on release inside once; drag-off/cancel/lost capture never do',async()=>{
  const {secondaryPauseGesture}=await import('../app/game-play-hud.tsx');
  const {HeldGamePointer}=await import('../app/joystick-release.ts');
  const held=new HeldGamePointer(), captures=new Set();
  const target={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),
    getBoundingClientRect:()=>({left:11,top:21,right:55,bottom:65})};
  let active=true,pauses=0,prevented=0;
  const lastTouch={current:null};
  const h=secondaryPauseGesture(held,lastTouch,id=>active&&id!==1,()=>pauses++);
  function event(patch={}){return {pointerId:6,pointerType:'touch',isPrimary:false,button:0,clientX:21,clientY:32,
    currentTarget:target,preventDefault(){prevented++;},...patch};}
  h.onPointerDown(event({isPrimary:true,pointerId:1}));h.onPointerDown(event({pointerType:'mouse'}));
  h.onPointerDown(event({isPrimary:true}));assert.equal(pauses,0);assert.equal(prevented,1);
  h.onPointerUp(event({pointerId:9}));assert.equal(pauses,0);assert.equal(held.id,6);
  h.onPointerUp(event());h.onPointerUp(event());assert.equal(pauses,1);assert.equal(held.id,null);
  h.onPointerDown(event());h.onPointerMove(event({clientX:82}));h.onPointerUp(event());assert.equal(pauses,1);
  h.onPointerDown(event());h.onPointerUp(event({clientY:65}));assert.equal(pauses,1);
  for(const end of [h.onPointerCancel,h.onLostPointerCapture]){h.onPointerDown(event());end(event());h.onPointerUp(event());assert.equal(pauses,1);}
  h.onPointerDown(event());held.release();h.onPointerUp(event());assert.equal(pauses,1,'orientation/interruption has already cleared input');
  active=false;h.onPointerDown(event());h.onPointerUp(event());assert.equal(pauses,1);
  assert.equal(captures.size,0);
});

test('only the adventure pause button dedupes secondary touch click, not mouse, keyboard, first touch or map',async()=>{
  const {GamePlayHud,pauseGestureClickWasHandled,secondaryPauseGesture}=await import('../app/game-play-hud.tsx');
  const {HeldGamePointer}=await import('../app/joystick-release.ts');
  const lastTouch={current:31},secondaryPauseTouch=secondaryPauseGesture(new HeldGamePointer(),lastTouch,()=>true,()=>{});
  let paused=0,mapped=0;
  const props={place:'test',eyebrow:'test',hp:3,balance:0,onPause:event=>{if(!pauseGestureClickWasHandled(lastTouch.current,event?.nativeEvent))paused++;},onMap:()=>mapped++,secondaryPauseTouch};
  const getButtons=component=>component.props.children.props.children[1].props.children;
  const [pause,map]=getButtons(GamePlayHud(props));
  const click=(pointerType,pointerId,isPrimary=false)=>({nativeEvent:{pointerType,pointerId,isPrimary}});
  pause.props.onClick(click('touch',31));assert.equal(paused,0);
  pause.props.onClick(click('touch',32));pause.props.onClick(click('mouse',31));pause.props.onClick({nativeEvent:{}});
  assert.equal(paused,3);
  assert.equal(map.props.onPointerDown,undefined);
  map.props.onClick(click('touch',false));assert.equal(mapped,1);
  const [other]=getButtons(GamePlayHud({...props,onPause:()=>paused++,secondaryPauseTouch:undefined}));
  other.props.onClick(click('touch',false));assert.equal(paused,4);
});


test('solo adventure secondary pause recognizes either held touch control without capturing other input',async()=>{
  const {readFileSync}=await import('node:fs');
  const source=readFileSync(new URL('../app/adventure-game.tsx',import.meta.url),'utf8');
  assert.match(source,/secondaryPauseGesture\(pausePointer,pauseClickPointer,id=>view.phase==="playing"&&\(\(stickPointer\.touch&&id!==stickPointer\.id\)\|\|\(attackPointer\.touch&&id!==attackPointer\.id\)\),pause\)/);
  const {secondaryPauseGesture,pauseGestureClickWasHandled}=await import('../app/game-play-hud.tsx');
  const {HeldGamePointer}=await import('../app/joystick-release.ts');
  const stick=new HeldGamePointer(),attack=new HeldGamePointer(),pausePointer=new HeldGamePointer(),lastTouch={current:null};
  const captures=new Set();
  const target={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),getBoundingClientRect:()=>({left:0,top:0,right:44,bottom:44})};
  const e=(id,change={})=>({pointerId:id,pointerType:'touch',isPrimary:id===1,button:0,clientX:22,clientY:22,currentTarget:target,preventDefault(){},...change});
  let playing=true,pauses=0;
  const h=secondaryPauseGesture(pausePointer,lastTouch,id=>playing&&((stick.touch&&id!==stick.id)||(attack.touch&&id!==attack.id)),()=>{pauses++;stick.release();attack.release();});
  const click=event=>{if(!pauseGestureClickWasHandled(lastTouch.current,event))pauses++;};
  h.onPointerDown(e(1));h.onPointerUp(e(1));click(e(1));assert.equal(pauses,1,'ordinary primary tap still clicks');
  attack.press(e(1));h.onPointerDown(e(2));assert.equal(pauses,1,'wait for release');
  h.onPointerUp(e(2));click(e(2));assert.equal(pauses,2,'attack-only second tap pauses once');
  assert.equal(attack.id,null);assert.equal(pausePointer.id,null);
  stick.press(e(1));h.onPointerDown(e(2));h.onPointerUp(e(2));click(e(2));assert.equal(pauses,3,'stick-only remains supported');
  attack.press(e(1));stick.press(e(2));h.onPointerDown(e(3));h.onPointerUp(e(3));click(e(3));assert.equal(pauses,4,'third finger while both controls held');
  attack.press(e(1));h.onPointerDown(e(2));h.onPointerCancel(e(2));h.onPointerUp(e(2));assert.equal(pauses,4);
  h.onPointerDown(e(3));h.onPointerMove(e(3,{clientX:60}));h.onPointerUp(e(3));assert.equal(pauses,4,'drag outside cancels');
  h.onPointerDown(e(4));h.onPointerUp(e(4));assert.equal(pauses,5,'fresh touch after cancel');
  attack.press(e(1,{pointerType:'mouse'}));h.onPointerDown(e(2));h.onPointerUp(e(2));assert.equal(pauses,5,'mouse-held attack is not a touch owner');
  attack.release();playing=false;attack.press(e(1));h.onPointerDown(e(2));h.onPointerUp(e(2));assert.equal(pauses,5,'non-playing phase does not acquire pause touch');
  attack.release();assert.equal(captures.size,0);
});
