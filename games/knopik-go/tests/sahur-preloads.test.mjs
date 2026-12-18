import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const local = f=>new URL('../'+f,import.meta.url);
test('launcher packs do not contain or preload obsolete Sahur sheets in single-player, co-op or the guide',()=>{
 for(const src of ['knopik-go.tsx','adventure-game.tsx','coop-game.tsx','hunter-bestiary.tsx','sahur-sprite.tsx'])
  assert.doesNotMatch(readFileSync(local('app/'+src),'utf8'),/SAHUR_(GUN_)?ATLAS_URL|sahur-(gun|standard)-v1\.(?:webp|json)/);
 for(const model of ['standard','gun'])for(const ext of ['webp','json'])assert.equal(existsSync(local(`public/sprites/sahur-${model}-v1.${ext}`)),false);
});
