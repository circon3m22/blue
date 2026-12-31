import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {addLevelCoins, levelProgressDetails} from '../app/level-engine.ts';

test('earned coins advance progress without publishing the obsolete level-track variable on the world ancestor', () => {
  const shell=readFileSync(new URL('../app/knopik-go.tsx',import.meta.url),'utf8');
  const rootStyle=shell.match(/const gameStyle\s*=\s*\{([\s\S]*?)\}\s*as CSSProperties;/);
  assert.ok(rootStyle && /style=\{gameStyle\}/.test(shell),'inspect the style passed to the game shell');
  // The retired level-track bar had no rendered element. Updating an inherited
  // custom property here on pickup invalidated all dungeon SVG descendants.
  assert.doesNotMatch(rootStyle[1],/--level-progress/);
  const road=readFileSync(new URL('../app/progress-road.tsx',import.meta.url),'utf8');
  assert.match(road,/levelProgressDetails\(level\)/);
  assert.match(shell,/addLevelCoins\(levelStateRef\.current, earned\)/);
  const state={level:0,lifetimeCoins:0,progressCoins:0};
  const next=addLevelCoins(state,6).state;
  assert.equal(next.progressCoins,6);
  assert.ok(levelProgressDetails(next).progressRatio>0);
});
