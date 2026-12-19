import assert from 'node:assert/strict';
import test from 'node:test';
import { RunnerEngine } from '../app/runner-engine.ts';
import { RunnerRenderer } from '../app/runner-renderer.ts';
import { RUNNER_PORT_GANTRY, RUNNER_PORT_PALLET } from '../app/runner-port-course.ts';
import { getGraphicsQuality, setGraphicsQuality } from '../app/graphics-quality.ts';
import { runnerSvgScene, svgDocument } from './helpers/runner-svg-dom.mjs';

const noop = () => {};
const blankEvents = { phase: noop, coins: noop, finish: noop, sound: noop, zone: noop, route: noop };
const renderQualities = ['low', 'medium', 'ultra'];

function isolateRenderer(run) {
  const previousDoc = globalThis.document, previousQuality = getGraphicsQuality();
  globalThis.document = {...svgDocument(), documentElement: {dataset: {}}};
  try { return run(); }
  finally { setGraphicsQuality(previousQuality); globalThis.document = previousDoc; }
}

function seededApproach() {
  const ledger = [];
  const game = new RunnerEngine({ ...blankEvents, coins: amount => ledger.push(amount) }, { immortal: true });
  const seed = 5, start = 3360; // the approach to a Port segment in this real seeded route
  Object.assign(game, { objects: [], seed, randomState: seed, nextId: 0, distance: start-90,
    nextRow: start-73, nextScenery: start-81, nextCrossing: start+170, rowIndex: 45,
    sceneryIndex: 0, lastRowEnd: start-90, lastMandatory: 41, nextPowerupRow: 49, safeLane: 0,
    phase: 'running', elapsed: 240, speed: 59 });
  game.generateAhead();
  return {game, ledger};
}

function replayState({game,ledger}) {
  const { phase, seed, randomState, nextRow, nextCrossing, nextScenery, distance, height,
    lane, platformHeight, grounded, coins, nearMisses, zone, speed, objects } = game;
  return { phase, seed, randomState, nextRow, nextCrossing, nextScenery, distance, height,
    lane, platformHeight, grounded, coins, nearMisses, zone, speed,
    objects: objects.map(({id,kind,x,z,height,depth,variant,district,passed,activatedAt}) =>
      [id,kind,x,z,height,depth,variant,district,passed,activatedAt]),
    ledger: ledger.slice() };
}

test('extending or switching visual range never consumes world RNG, spawns rewards, or moves physical objects', () => {
  isolateRenderer(() => {
    const headless = seededApproach(), painted = seededApproach();
    const scene = new RunnerRenderer(runnerSvgScene(),'distance-isolation',true);
    // Fixed physics and ordinary inputs, with immortality solely to sample two
    // districts and many generation windows regardless of this control script.
    const controls = [[0,'right'],[25,'jump'],[70,'left'],[105,'roll'],[180,'left'],[222,'right'],[275,'jump'],[390,'roll'],[480,'right']];
    const inputByFrame = new Map(controls);
    for (let frame=0;frame<690;frame++) {
      const action = inputByFrame.get(frame);
      if (action) for (const {game} of [headless,painted]) game.input(action);
      for (const {game} of [headless,painted]) game.update(1/60);
      if (frame%12===0) {
        setGraphicsQuality(renderQualities[(frame/12)%renderQualities.length]);
        scene.render(painted.game);
        assert.deepEqual(replayState(painted),replayState(headless),`physics frame ${frame}`);
      }
    }
    assert.ok(painted.game.distance>3800);
    assert.ok(painted.ledger.length>0, 'the compared run actually credited some pickups');
  });
});

test('close Port hazards retain visible bodies and a clear lane at every draw range', () => {
  isolateRenderer(() => {
    const game = new RunnerEngine(blankEvents);
    const localStart = 840, z = localStart+317;
    const obstacle = (shape,id,x) => ({...shape,id,x,z,district:2,passed:false,activatedAt:-1});
    const plank = obstacle(RUNNER_PORT_PALLET,0,94), gantry = obstacle(RUNNER_PORT_GANTRY,1,-94);
    const playable = [plank,gantry];
    Object.assign(game,{seed:0,distance:z-57,zone:2,phase:'running',elapsed:120,objects:playable});
    const physicalBefore = structuredClone(playable);
    // Verify the real SVG projection path; on GPU and Canvas the same shapes
    // are consumed by their scene-model wrappers. This does not claim FPS.
    for (const desktop of [false,true]) {
      const svg = runnerSvgScene(), renderer = new RunnerRenderer(svg,'distance-port',true,desktop);
      svg.getBoundingClientRect = () => desktop ? {width:1440,height:900} : {width:390,height:844};
      renderer.resize();
      for (const quality of renderQualities) {
        setGraphicsQuality(quality);
        renderer.render(game);
        const route = svg.querySelector('[data-runner-long-rail="route"]');
        const harbor = svg.querySelector('[data-runner-long-rail="harbor"]');
        assert.equal(route.getAttribute('display'),quality==='low'?'none':'inline');
        assert.equal(harbor.getAttribute('display'),quality==='low'?'none':'inline');
        for (const role of ['pallet','clearance']) {
          const visible = svg.querySelectorAll(`[data-runner-port-role="${role}"]`).filter(node=>node.getAttribute('display')==='inline');
          assert.equal(visible.length,1, `${desktop}/${quality}/${role}`);
          assert.ok(visible[0].children.filter(path=>path.getAttribute('display')==='inline' && path.getAttribute('d')).length>=6);
        }
        assert.deepEqual(game.objects,physicalBefore);
        assert.equal(game.objects.every(object=>object.x!==0),true);
      }
    }
  });
});
