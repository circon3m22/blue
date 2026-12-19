import assert from 'node:assert/strict';
import test from 'node:test';
import { RunnerEngine, RUNNER_LANE_WIDTH as LANE, RUNNER_PLAYER_Z } from '../app/runner-engine.ts';
import { RUNNER_PORT_GANTRY, RUNNER_PORT_PALLET } from '../app/runner-port-course.ts';
import { runnerSupportHeight } from '../app/runner-surfaces.ts';
import { runnerDistrictRoute, RUNNER_DISTRICT_LENGTH as SEGMENT } from '../app/runner-districts.ts';
const noop = () => {};
const events = { phase: noop, coins: noop, finish: noop, sound: noop, zone: noop, route: noop };
const lane = object => object.x / LANE;
const isGantry = object => object.district === 2 && object.kind === RUNNER_PORT_GANTRY.kind && object.variant === RUNNER_PORT_GANTRY.variant;
const isPallet = object => object.district === 2 && object.kind === RUNNER_PORT_PALLET.kind && object.variant === RUNNER_PORT_PALLET.variant;

function generatePort(seed, stream = seed, late = false) {
  const game = new RunnerEngine(events);
  const cycle = late ? 1 : 0;
  const start = SEGMENT * (cycle * 13 + runnerDistrictRoute(seed,cycle).indexOf(2));
  Object.assign(game,{ objects:[], seed, randomState:stream, nextId:0, distance:start, nextRow:start+12,
    nextScenery:start+9, nextCrossing:start+170, rowIndex:45, sceneryIndex:0,
    lastRowEnd:start, lastMandatory:41, nextPowerupRow:49, safeLane:0 });
  game.generateAhead();
  return game;
}

function runBranch(pallet, gantry, target, verb, boots = false) {
  const z = pallet.z;
  const game = new RunnerEngine(events,{accessory:boots ? "sky-boots" : null});
  Object.assign(game,{ objects:[{...pallet},{...gantry}], seed:5, phase:'running', distance:z-6-59*.54, elapsed:240,
    lane:target, lanePosition:target, laneFrom:target, speed:59, nextRow:z+900,nextScenery:z+900,nextCrossing:z+900 });
  if (verb === 'jump') game.input('jump');
  let rolled = false, landed = false, beforeCenter = false;
  for (let frame=0;frame<100 && game.phase === 'running' && game.distance < z+35;frame++) {
    const feet = game.distance+RUNNER_PLAYER_Z;
    if (!rolled && verb === 'roll' && feet >= z - gantry.depth/2 - game.speed*.18) {
      game.input('roll'); rolled = true;
    }
    game.update(1/60);
    landed ||= game.grounded && game.height === pallet.height && game.platformHeight === pallet.height;
    beforeCenter ||= game.phase === 'caught' && (z-game.distance-RUNNER_PLAYER_Z) > 1.1;
  }
  assert.equal(game.shieldCount,0);
  return { game, landed, beforeCenter };
}

test('generated dock lanes are a real three-way bypass: under the loaded crane, over its pallets or around', () => {
  const geometry = generatePort(5);
  const pallet = geometry.objects.find(isPallet);
  assert.ok(pallet);
  const gantry = geometry.objects.find(object => isGantry(object) && object.z === pallet.z);
  assert.ok(gantry);
  assert.equal(gantry.depth,8);
  assert.equal(pallet.height,44);
  assert.ok(pallet.depth>=14 && pallet.depth<=24);
  assert.equal(runnerSupportHeight(pallet,pallet.z-RUNNER_PLAYER_Z,lane(pallet)),44);
  assert.equal(runnerSupportHeight(pallet,pallet.z-RUNNER_PLAYER_Z,lane(gantry)),-1);
  const open = [-1,0,1].find(target => target !== lane(pallet) && target !== lane(gantry));
  const under = runBranch(pallet,gantry,lane(gantry),'roll');
  assert.equal(under.game.phase,'running');
  assert.ok(under.game.distance>pallet.z+34);
  const over = runBranch(pallet,gantry,lane(pallet),'jump');
  assert.equal(over.game.phase,'running');
  assert.ok(over.landed,'the pawn can actually land on the rendered pallet surface');
  assert.equal(over.game.height,0,'returns to road without levitating');
  assert.equal(runBranch(pallet,gantry,open).game.phase,'running');
  assert.equal(runBranch(pallet,gantry,lane(pallet)).game.phase,'caught');
  const standing = runBranch(pallet,gantry,lane(gantry));
  assert.equal(standing.game.phase,'caught');
  assert.equal(runBranch(pallet,gantry,lane(gantry),'jump').game.phase,'caught','default jump cannot clear the frame');
  assert.equal(runBranch(pallet,gantry,lane(gantry),'jump',true).game.phase,'running','Sky Boots can physically clear the top');
  assert.ok(standing.beforeCenter,'standing collides with the beam front, rather than clipping into the center');
});

test('the port course reserves compact and full pallet layouts against normal generated spacing', () => {
  const depths = new Set();
  let gates = 0;
  for (let seed=1;seed<=24;seed++) for (const late of [false,true]) {
    const game = generatePort(seed,seed,late);
    gates += game.objects.filter(isGantry).length;
    for (const pallet of game.objects.filter(isPallet)) {
      assert.ok(game.objects.some(gantry => isGantry(gantry) && gantry.z===pallet.z && gantry.x!==pallet.x));
      assert.ok(pallet.depth>=14 && pallet.depth<=24);
      depths.add(pallet.depth);
    }
  }
  assert.ok(gates>=40 && depths.has(24) && depths.size>2,`gates:${gates}, depths:${[...depths]}`);
});

test('normal controls chain an underpass, a lane change, a pallet landing, and the next full gate', () => {
  const game = generatePort(5);
  const arch = game.objects.filter(isGantry).sort((a,b)=>a.z-b.z)[0];
  const deck = game.objects.find(isPallet);
  assert.equal(lane(arch),0);
  assert.equal(lane(deck),1);
  const truckLane = game.objects.find(o=>o.kind==='cargo'&&lane(o)===1&&o.z>arch.z+10&&o.z<deck.z-30);
  const exitFence = game.objects.find(o=>o.kind==='fence'&&lane(o)===1&&o.z>deck.z+25);
  assert.ok(truckLane && exitFence);
  Object.assign(game,{phase:'running',distance:arch.z-35,elapsed:240,speed:59});
  let input=0, landed=false;
  for(let frame=0;frame<420&&game.distance<exitFence.z+16;frame++){
    const feet=game.distance+RUNNER_PLAYER_Z;
    if(input===0&&feet>arch.z-arch.depth/2-game.speed*.18){game.input('roll');input++;}
    if(input===1&&feet>truckLane.z+truckLane.depth/2+1){game.input('right');input++;}
    if(input===2&&feet>deck.z-game.speed*.54){game.input('jump');input++;}
    if(input===3&&feet>exitFence.z-game.speed*.30){game.input('jump');input++;}
    game.update(1/60);
    landed ||= game.grounded&&game.platformHeight===44&&game.height===44;
    assert.equal(game.phase,'running',`port control ${input} at foot=${feet.toFixed(2)}`);
  }
  assert.ok(landed);
  assert.equal(input,4);
  assert.ok(game.distance>=exitFence.z+16);
});
