import test from 'node:test';
import assert from 'node:assert/strict';
import {RunnerFrameClock,RunnerFrameBudget} from '../app/runner-frame-budget.ts';
import {readFileSync} from 'node:fs';

function display({hz,cap,seconds=60,periodicJitter=false}){
  const clock=new RunnerFrameClock(), limiter=new RunnerFrameBudget();
  let steps=0,painted=0,slots=0,seenPaintWithoutStep=false;
  for(let i=0;i<hz*seconds;i++){
    const now=i*1000/hz+(periodicJitter&&i%5===1?.4:0),before=steps;
    const alpha=clock.advance(now,dt=>{assert.equal(dt,1/60);steps++;});
    assert.ok(alpha>=0&&alpha<1);
    if(limiter.due(now,cap))slots++;
    if(clock.due(now,cap,true)){painted++;if(i>0&&steps===before)seenPaintWithoutStep=true;}
  }
  return {steps,painted,slots,seenPaintWithoutStep};
}

test('the 60 FPS slot clock paints at 60/90/120/144 Hz even if physics does not advance on that callback',()=>{
  for(const hz of [60,90,120,144]){
    const r=display({hz,cap:60});
    assert.equal(r.painted,3600,'steady paint at '+hz+' Hz');
    assert.equal(r.slots,3600);
    assert.ok(r.steps===3599||r.steps===3600);
    assert.equal(display({hz,cap:60,periodicJitter:true}).painted,3600);
  }
  assert.equal(display({hz:120,cap:120,seconds:3}).seenPaintWithoutStep,true);
});

test('same simulation step budget at every paint limit, with no physics catch-up burst after a pause',()=>{
  for(const hz of [30,60,90,120,144]){
    const steps=[30,60,120].map(cap=>display({hz,cap,seconds:3}).steps);
    assert.ok(steps.every(s=>s===steps[0]));
  }
  const clock=new RunnerFrameClock();let steps=0;const step=()=>steps++;
  clock.advance(0,step);clock.advance(1000/60,step);assert.equal(steps,1);
  clock.advance(10_000,step);assert.equal(steps,7);
  clock.advance(NaN,step);clock.advance(1,step);assert.equal(steps,7);
  clock.reset();clock.advance(70_000,step);assert.equal(steps,7);
  assert.equal(clock.due(70_000,60,true),true);
});

test('a terminal phase paints the actual last state even before its next display slot',()=>{
  const clock=new RunnerFrameClock();assert.equal(clock.due(0,60,true),true);
  assert.equal(clock.due(2,60,true),false);
  assert.equal(clock.due(2,60,false),true);
  const component=readFileSync(new URL('../app/runner-game.tsx',import.meta.url),'utf8');
  assert.match(component,/clock\.advance\(now,stepFrame\)[\s\S]*?if \(clock\.due\(now,cap,active\)\)/);
  assert.match(component,/paintEngine\(interpolate&&active\?interpolation\.view\(engine,fraction\):engine\)/);
});
