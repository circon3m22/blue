import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash} from 'node:crypto';
import {buildGo2Offline} from './go2-offline.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
test('GO2 optional pack hashes exact runtime and Snow dependencies, excludes trailers, downloads and test tools',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'go2-pack-'));try{
  for(const name of ['go2/audio','go2/intro/art','go2/trailer','go2/downloads','go2/tests','go2/scripts','games/snow/audio'])await mkdir(join(dir,name),{recursive:true});
  for(const name of ['index.html','winter.html','landscape.html','app.webmanifest','offline.js','offline-sw.js','audio/wind.mp3','intro/art/leaf.png','trailer/master.mp4','downloads/game.zip','tests/test.py','scripts/bake.cjs'])await writeFile(join(dir,'go2',name),'fixture '+name);
  await writeFile(join(dir,'games/snow/audio/waves.mp3'),'fixture wave');
  const m=await buildGo2Offline(dir),map=new Map(m.entries.map(([n,b,h])=>[n,{b,h}]));
  for(const name of ['index.html','winter.html','landscape.html','app.webmanifest','offline.js','audio/wind.mp3','intro/art/leaf.png','../games/snow/audio/waves.mp3'])assert.ok(map.has(name),name);
  for(const name of ['trailer/master.mp4','downloads/game.zip','tests/test.py','scripts/bake.cjs','offline-sw.js','offline-manifest.js'])assert.ok(!map.has(name),name);
  for(const [name,b,h] of m.entries){const bytes=await readFile(join(dir,'go2',name));assert.equal(bytes.length,b);assert.equal(sha(bytes),h);}
  assert.equal((await buildGo2Offline(dir)).release,m.release);await writeFile(join(dir,'go2/offline-sw.js'),'new worker');assert.notEqual((await buildGo2Offline(dir)).release,m.release);
 }finally{await rm(dir,{recursive:true,force:true});}
});
