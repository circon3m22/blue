import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import postcss from 'postcss';

test('compact FPS clearance moves only the touch controls, never the game viewport',()=>{
  const css=postcss.parse(readFileSync(new URL('../app/gameplay-inset-hud.css',import.meta.url),'utf8'));
  const find=css.nodes.find(r=>r.type==='atrule'&&r.params.includes('orientation: portrait')&&r.nodes?.some(n=>n.selector?.includes('knopik-show-fps')));
  assert.ok(find);const r=find.nodes.find(r=>r.type==='rule'&&r.selector.includes('knopik-show-fps'));
  assert.ok(r.selector.includes('[data-knopik-show-fps="on"]'));
  assert.ok(r.selector.includes('[data-world-chrome-hidden="false"]'));
  assert.ok(r.selector.includes(':not([data-knopik-fps-position="top"])'));
  assert.ok(r.selector.endsWith('> .adventure-controller-row'));
  assert.deepEqual(r.nodes.map(n=>[n.prop,n.value]),[['translate','0 -12px']]);
});
