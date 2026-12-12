import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const app = name => readFileSync(new URL('../app/' + name, import.meta.url), 'utf8');
test('the tapper does not preload the battle atlases and both battle renderers still do', () => {
  for (const name of ['SAHUR_ATLAS_URL', 'SAHUR_GUN_ATLAS_URL']) {
    assert.ok(!app('knopik-go.tsx').includes(name));
    for (const file of ['adventure-game.tsx', 'coop-game.tsx']) {
      assert.ok(app(file).includes('rel="preload" as="image" href={' + name + '}'), file);
    }
  }
});
