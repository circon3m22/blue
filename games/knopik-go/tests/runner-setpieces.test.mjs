import assert from 'node:assert/strict';
import test from 'node:test';
import { RunnerEngine, RUNNER_LANE_WIDTH as LANE, RUNNER_PLAYER_Z } from '../app/runner-engine.ts';
import { runnerDistrictRoute } from '../app/runner-districts.ts';
import { runnerJumpObstacle, runnerRollObstacle } from '../app/runner-surfaces.ts';
import { directRunnerFork, RUNNER_FORKS, runnerFork } from '../app/runner-setpieces.ts';

const noop = () => {};
const events = { phase: noop, coins: noop, finish: noop, sound: noop, zone: noop, route: noop };
const kinds = new Set(['car', 'hedge', 'platform', 'cargo', 'truck', 'sahur', 'timber-stack']);
const isObstacle = object => kinds.has(object.kind) || runnerJumpObstacle(object.kind) || runnerRollObstacle(object.kind);
const actionFor = object => runnerRollObstacle(object?.kind) ? 'roll' : runnerJumpObstacle(object?.kind) || ['car','hedge','platform'].includes(object?.kind) ? 'jump' : undefined;
const laneOf = object => object.x / LANE;
const makeObject = (kind, id, lane, z, district, height = 56, depth = 3) => ({ id, kind, x: lane*LANE, z, district, height, depth, variant: id % 8, passed: false, activatedAt: -1 });

function runOneRow(row, speed, lane, expected, { boost = false, action = undefined, startLane = lane, boot = false } = {}) {
  const game = new RunnerEngine(events, { turbo: boost, accessory: boot ? 'sky-boots' : null });
  const z = row[0].z;
  const elapsed = speed === 22 ? 0 : 240;
  Object.assign(game, {
    objects: row.map(object => ({ ...object })), seed: 0, phase: 'running',
    speed, distance: z - RUNNER_PLAYER_Z - speed * .63 - 9, elapsed,
    lane: startLane, lanePosition: startLane, laneFrom: startLane,
    speedEffect: boost ? 'boost' : null, speedUntil: boost ? elapsed + 4 : 0,
    nextRow: z + 900, nextScenery: z + 900, nextCrossing: z + 900,
  });
  let inputDone = false;
  const frontHalf = row.find(object => laneOf(object) === lane)?.depth / 2 || 0;
  for (let frame = 0; frame < 110 && game.distance < z + 6 && game.phase === 'running'; frame++) {
    if (game.lane !== lane) game.input(game.lane < lane ? 'right' : 'left');
    const look = (z - RUNNER_PLAYER_Z - game.distance - frontHalf) / game.speed;
    if (action && !inputDone && look <= (action === 'roll' ? .26 : .27)) { game.input(action); inputDone = true; }
    game.update(1 / 60);
  }
  assert.equal(game.phase, expected, `${row.map(o => o.kind).join('/')} at ${speed}: ${startLane}→${lane}, ${action ?? 'no input'}`);
  if (expected === 'running') assert.ok(game.distance >= z+6);
  else assert.ok(game.distance < z + 3);
  assert.equal(game.shieldCount, 0);
  if (action && expected === 'running') assert.ok(inputDone);
  return game;
}

function routeRows(seed, district, turbo) {
  const cycleStart = 5460 + runnerDistrictRoute(seed, 1).indexOf(district) * 420;
  const game = new RunnerEngine(events, { turbo });
  Object.assign(game,{ objects:[], seed, randomState:seed, nextId:0, distance:cycleStart, nextRow:cycleStart+12,
    nextScenery:cycleStart+9, nextCrossing:cycleStart+170, rowIndex:200, sceneryIndex:0,
    lastRowEnd:cycleStart, lastMandatory:197, nextPowerupRow:204, safeLane:0 });
  game.generateAhead();
  const rows = new Map();
  for (const object of game.objects) if (object.district === district && isObstacle(object) && runnerFork(district, object.z)) {
    if (!rows.has(object.z)) rows.set(object.z, []);
    rows.get(object.z).push(object);
  }
  // Canonical z for isolated controls without changing row shapes; avoid the pond.
  return [...rows.values()].map(row => row.map(o => ({ ...o, z: 1200 })));
}

test('all land districts author three distinguishable forks; pond and introductory run-ins remain reserved', () => {
  assert.equal(Object.keys(RUNNER_FORKS).length, 12);
  assert.equal(new Set(Object.values(RUNNER_FORKS).map(forks => JSON.stringify(forks))).size, 12);
  assert.equal(runnerFork(8, 3500), undefined);
  assert.equal(runnerFork(0, 130), undefined);
  for (const district of Object.keys(RUNNER_FORKS).map(Number)) {
    assert.equal(runnerFork(district, 4200+55), undefined);
    assert.equal(runnerFork(district, 4200+405), undefined);
    assert.deepEqual([115,200,318].map(local => runnerFork(district,4200+local)), RUNNER_FORKS[district]);
  }
});

test('authoring uses exactly existing hazard slots, never the clear lane, coins, or powerups', () => {
  const z = 1200 + 420 * 4;
  const objects = [makeObject('fence',0,-1,z,4), makeObject('fence',1,0,z,4), makeObject('coin',2,1,z,4,0,0), makeObject('boost-pickup',3,1,z-8,4,0,0)];
  const before = structuredClone(objects);
  directRunnerFork(objects, 0, 2, LANE, 0, 4, z, z-50, z+50, 59, false, true);
  assert.deepEqual(objects.slice(2), before.slice(2));
  assert.deepEqual(objects.map(o => [o.id,o.x,o.z,o.district]), before.map(o => [o.id,o.x,o.z,o.district]));
  assert.equal(objects[1].kind, 'car');
  assert.equal(objects[0].kind, 'barrier');
  const beforeTight = structuredClone(before);
  directRunnerFork(beforeTight, 0, 2, LANE, 0, 4, z, z-14, z+17, 59, false, true);
  assert.equal(beforeTight[1].kind, 'barrier');
  const railApproach = structuredClone(before);
  directRunnerFork(railApproach, 0, 2, LANE, 0, 4, z, z-50, z+50, 59, false, false);
  assert.equal(railApproach[1].kind, 'barrier');
});

test('real generated forks accept normal turns, jumps and slides without shields, from early speed to turbo boost', () => {
  let optional = 0, split = 0, hops = 0, slides = 0;
  const seen = new Set();
  for (const district of Object.keys(RUNNER_FORKS).map(Number)) {
    const examples = [3, 10, 59, 104].flatMap(seed => routeRows(seed, district, true));
    const decision = examples.find(row => row.length === 2 && row[0].kind !== row[1].kind && row.some(actionFor));
    assert.ok(decision, `no mixed open fork in district ${district}`);
    const pair = decision.map(o => `${o.district}:${o.kind}`);
    for (const key of pair) seen.add(key);
    const open = [-1,0,1].find(lane => decision.every(object => laneOf(object) !== lane));
    for (const speed of [22,59,105]) {
      const boost = speed === 105;
      const nearest = decision.find(o => Math.abs(laneOf(o) - open) === 1);
      runOneRow(decision, speed, open, 'running', { boost, startLane: laneOf(nearest) });
      optional++;
      for (const object of decision) {
        const action = actionFor(object);
        runOneRow(decision, speed, laneOf(object), 'caught', { boost });
        if (!action) continue;
        runOneRow(decision, speed, laneOf(object), 'running', { boost, action });
        if (action === 'jump') hops++; else slides++;
      }
    }
    const mixed = examples.find(row => row.length === 3 && row.some(o => actionFor(o) === 'jump') && row.some(o => actionFor(o) === 'roll'));
    if (mixed) {
      split++;
      for (const object of mixed) {
        const action = actionFor(object);
        assert.ok(action);
        runOneRow(mixed, 105, laneOf(object), 'running', { boost: true, action });
        runOneRow(mixed, 105, laneOf(object), 'caught', { boost: true, action: action === 'roll' ? 'jump' : 'roll' });
      }
    }
  }
  assert.ok(optional >= 36 && seen.size >= 24 && hops >= 15 && slides >= 15 && split >= 8, JSON.stringify({optional, split, hops, slides, districtKinds: seen.size}));
});

test('all 36 choreography beats have an open detour and signal the correct action in playable physics', () => {
  for (const district of Object.keys(RUNNER_FORKS).map(Number)) for (const local of [115,210,315]) {
    const z = (district === 0 ? 5460 : district*420) + local;
    const row = [makeObject('fence',0,-1,z,district),makeObject('fence',1,0,z,district)];
    directRunnerFork(row,0,2,LANE,0,district,z,z-72,z+72,75,false,true);
    // The safe approach works by lane input alone, even at maximum speed.
    runOneRow(row,105,1,'running',{boost:true,startLane:0});
    // If deliberately staying on a fork branch, its visible shape tells the player what to do.
    for (const object of row) {
      const lane = laneOf(object), action = actionFor(object);
      if (action) for (const speed of [22,105]) runOneRow(row,speed,lane,'running',{boost:speed===105,action});
      else runOneRow(row,105,lane,'caught',{boost:true});
    }
  }
});

test('raised route is optional but real, with roof and hedge-top landings and return to ground', () => {
  for (const {district, kind, height, local} of [{district:4, kind:'car',height:62,local:315},{district:7,kind:'hedge',height:52,local:190}]) {
    const roadZ = 1260+local;
    const row = [makeObject('fence',0,0,roadZ,district),makeObject('fence',1,1,roadZ,district)];
    directRunnerFork(row,0,2,-LANE,0,district,roadZ,roadZ-55,roadZ+55,59,false,true);
    assert.equal(row[0].kind,kind);
    let peakSupport = 0, landed = false;
    const game = new RunnerEngine(events);
    Object.assign(game,{ objects:row, seed:0, phase:'running', distance:roadZ-RUNNER_PLAYER_Z-59*.54, elapsed:240, speed:59, nextRow:roadZ+900,nextScenery:roadZ+900,nextCrossing:roadZ+900 });
    game.input('jump');
    for(let i=0;i<80;i++) {
      game.update(1/60);
      peakSupport = Math.max(peakSupport, game.platformHeight);
      landed ||= game.grounded && game.height === height;
      assert.equal(game.phase,'running');
    }
    assert.equal(peakSupport,height);
    assert.ok(landed, `feet on ${kind}`);
    assert.equal(game.platformHeight,0);
    assert.equal(game.height,0);
  }
});
