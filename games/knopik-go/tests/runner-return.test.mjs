import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {RunnerEngine,RUNNER_INTRO_DURATION} from '../app/runner-engine.ts';
import {runnerReturnDestination} from '../app/runner-return.ts';
test('RUN uses its real return destination for the caption on pause and finish',()=>{
 assert.deepEqual(runnerReturnDestination(true,false),{route:'menu',label:'В главное меню'});
 assert.deepEqual(runnerReturnDestination(false,true),{route:'street',label:'На улицу'});
 assert.deepEqual(runnerReturnDestination(false,false),{route:'story',label:'К сюжету'});
});

test('explicit launcher exit settles the running result before document navigation, without changing ordinary pause',async()=>{
 const run=readFileSync(new URL('../app/runner-game.tsx',import.meta.url),'utf8');
 assert.match(run,/const settleBeforeLauncherExit=\(\)=>\{flushSync\(\(\)=>engineRef\.current\?\.close\(\)\);\};/);
 assert.match(run,/<ExitGameButton beforeExit=\{settleBeforeLauncherExit\}\/>/);
 const events=[],engine=new RunnerEngine({phase(){},coins(){},finish:r=>events.push(r),sound(){},zone(){},route(){}});
 engine.close();assert.equal(events.length,0); // ready is not a finished run
 engine.start();for(let i=0;i<Math.ceil((RUNNER_INTRO_DURATION+.75)*60);i++)engine.update(1/60);
 engine.pause();assert.equal(events.length,0);const distance=Math.floor(engine.distance),coins=engine.coins;
 assert.ok(distance>12&&coins>0);
 const oldEnv=process.env.NEXT_PUBLIC_BLUE_LAUNCHER,oldWindow=globalThis.window;
 try{
  process.env.NEXT_PUBLIC_BLUE_LAUNCHER='true';
  const {ExitGameButton}=await import('../app/game-settings-access.tsx');
  const visits=[];
  globalThis.window={BLUE_PLATFORM_HOME:'https://example.invalid/blue/',location:{assign(url){assert.equal(events.length,1);visits.push(url);}}};
  const action=ExitGameButton({beforeExit:()=>engine.close()});
  action.props.onClick();action.props.onClick(); // repeated button activation cannot double-report
  assert.deepEqual(visits,['https://example.invalid/blue/','https://example.invalid/blue/']);
  assert.equal(events.length,1);assert.equal(events[0].distance,distance);assert.equal(events[0].coins,coins);
  ExitGameButton({}).props.onClick(); // other screens still navigate without a hook
  assert.equal(visits.length,3);assert.equal(events.length,1);
 }finally{
  if(oldEnv===undefined)delete process.env.NEXT_PUBLIC_BLUE_LAUNCHER;else process.env.NEXT_PUBLIC_BLUE_LAUNCHER=oldEnv;
  if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;
 }
});
