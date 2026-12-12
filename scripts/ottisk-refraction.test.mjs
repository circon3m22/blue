import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const game=readFileSync(new URL('../games/ottisk/game.js',import.meta.url),'utf8');
const geometry=game.slice(game.indexOf('function refractionViewport('),game.indexOf('function draw(){'));
const bounds=runInNewContext(geometry+'\nrefractionViewport');

test('refraction rings can reach viewport edges and corners even with an offscreen centre',()=>{
  const centre=bounds(195,422,390,844,.84,2);
  assert.equal(centre.near,0);
  assert.equal(centre.far,Math.hypot(197,424/.84));
  const left=bounds(-60,422,390,844,.84,2);
  assert.equal(left.near,58);
  assert.ok(left.far>450);
  assert.equal(bounds(195,-42,390,844,.84,2).near,40/.84);
  assert.equal(bounds(-62,-42,390,844,.84,2).near,Math.hypot(60,40/.84));
});

test('refraction skips only annuli that cannot intersect the shaken canvas',()=>{
  assert.match(game,/refractionViewport\(ox\+dx,oy\+dy,width,height,tilt,2\/dpr\)/);
  assert.match(game,/outer<1\|\|outer<near\|\|inner>far/);
});
