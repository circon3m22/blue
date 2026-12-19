import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import './helpers/tsx-loader.mjs';
import { RunnerRenderer } from '../app/runner-renderer.ts';
import { RunnerEngine } from '../app/runner-engine.ts';
import { RUNNER_FORKS, directRunnerFork } from '../app/runner-setpieces.ts';
import { getGraphicsQuality, setGraphicsQuality } from '../app/graphics-quality.ts';
import { resetSvgMetrics, runnerSvgScene, svgDocument, svgMetrics } from './helpers/runner-svg-dom.mjs';

const { RunnerScene } = await import("../app/runner-artwork.tsx");
const noop = () => {};
const events = { phase: noop, coins: noop, finish: noop, sound: noop, zone: noop, route: noop };
const object = (kind,id,x,z,district) => ({ kind,id,x,z,district,variant:0,height:56,depth:3,passed:false,activatedAt:-1 });

test('each setpiece has both visual telegraphs at playable low quality without extra frame nodes', () => {
  const prefix = 'fork-qa';
  const art = renderToStaticMarkup(createElement(RunnerScene, { sceneRef: { current: null }, prefix }));
  const ids = new Set([...art.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const preDoc = globalThis.document;
  const preQuality = getGraphicsQuality();
  globalThis.document = {...svgDocument(), documentElement: { dataset: {} }};
  setGraphicsQuality('low');
  try {
    const scene = runnerSvgScene();
    const renderer = new RunnerRenderer(scene,prefix,true);
    const game = new RunnerEngine(events);
    game.phase = 'running'; game.elapsed = 130; game.seed = 0;
    for (const district of Object.keys(RUNNER_FORKS).map(Number)) {
      for (const local of [115,210,315]) {
        const start = district === 0 ? 5460 : district*420;
        const z = start+local;
        const row = [object('fence',0,-94,z,district), object('fence',1,0,z,district)];
        directRunnerFork(row,0,2,94,0,district,z,z-64,z+64,59,false,true);
        Object.assign(game,{objects:row,distance:z-45,zone:district});
        renderer.render(game);
        const activeUses = scene.querySelectorAll('use').map(use => use.getAttribute('href'))
          .filter(href => href?.startsWith(`#${prefix}-`))
          .filter(href => !/(sahur|bird|knopik)/.test(href));
        const meshGroups = scene.querySelectorAll('[data-runner-mesh="obstacle"]').concat(scene.querySelectorAll('[data-runner-mesh="traffic"]'));
        const footprint = meshGroups.filter(group => group.getAttribute('display') === 'inline');
        const portRoles = scene.querySelectorAll('[data-runner-port-role]').filter(group =>
          ['clearance','pallet'].includes(group.getAttribute('data-runner-port-role')) && group.getAttribute('display') === 'inline');
        const displayedUses = scene.querySelectorAll('[data-runner-slot="far"]').filter(slot => slot.getAttribute('display') === 'inline');
        assert.equal(displayedUses.length+footprint.length+portRoles.length,2, `district ${district} at ${z}`);
        if (district===2) assert.deepEqual(portRoles.map(group=>group.getAttribute('data-runner-port-role')).sort(),
          local===210?['clearance']:local===315?['clearance','pallet']:[]);
        for (const slot of displayedUses) {
          const href = slot.firstElementChild.getAttribute('href');
          assert.ok(activeUses.includes(href) && ids.has(href.slice(1)), `missing sprite: ${href}`);
          assert.match(slot.getAttribute('transform'), /scale\(0\.[1-9]\d?\)/);
        }
        for (const group of footprint) assert.ok(group.children.filter(path => path.getAttribute('visibility') === 'visible' && path.getAttribute('d')).length >= 6);
        for (const group of portRoles) assert.ok(group.children.filter(path => path.getAttribute('display') === 'inline' && path.getAttribute('d')).length >= 6);
        resetSvgMetrics();
        renderer.render(game);
        assert.deepEqual(svgMetrics,{ writes:0, removals:0, moves:0, created:0 });
      }
    }
  } finally {
    setGraphicsQuality(preQuality);
    globalThis.document = preDoc;
  }
});
