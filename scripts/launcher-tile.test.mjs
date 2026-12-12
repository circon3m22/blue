import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { versionBlueTile } from './optimize-launcher-art.mjs';

test('a replaced Blue Game tile gets a fresh URL without changing the wallpaper', async () => {
  const root = await mkdtemp(join(tmpdir(),'blue-tile-'));
  const assets = join(root,'assets','library');
  const index = join(root,'index.html');
  const template = "{id:'blue-game',art:'blue-game.webp',wallpaper:'blue-game-wallpaper.webp'}";
  try {
    await mkdir(assets,{recursive:true});
    const names=[];
    for(const contents of ['fight', 'restored square tile']){
      await writeFile(index,template);
      await writeFile(join(assets,'blue-game.webp'),contents);
      const filename = await versionBlueTile(root);
      assert.match(filename,/^blue-game-tile-[a-f0-9]{12}\.webp$/);
      assert.equal(await readFile(index,'utf8'),template.replace('blue-game.webp',filename));
      assert.equal(await readFile(join(assets,filename),'utf8'),contents);
      names.push(filename);
    }
    assert.notEqual(names[0],names[1]);
  } finally { await rm(root,{recursive:true,force:true}); }
});
