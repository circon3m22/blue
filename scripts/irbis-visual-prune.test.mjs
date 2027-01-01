import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IRBIS_ORPHAN_VISUALS, IRBIS_AUDITED_RUNTIME, pruneIrbisUnusedVisuals } from './irbis-visual-prune.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const item=(value,ext='png')=>{const b=Buffer.from(value),h=hash(b);return {entry:[`assets/${h.slice(0,20)}.${ext}`,b.length,h],bytes:b};};
const a=item('unreachable synthetic art'),b=item('game reference'),c=item('external launcher reference'),d=item('changed bytes'),e=item('embedded wrapper reference');
async function fixture(fn){const root=await mkdtemp(join(tmpdir(),'irbis-prune-'));
 try {const source=join(root,'source'),dest=join(root,'page'),other=join(root,'other');await Promise.all([mkdir(join(source,'assets'),{recursive:true}),mkdir(join(dest,'assets'),{recursive:true}),mkdir(other)]);
  for(const i of [a,b,c,d,e]){await writeFile(join(source,i.entry[0]),i.bytes);await writeFile(join(dest,i.entry[0]),i===d?Buffer.from('not the known image'):i.bytes);}
  await writeFile(join(dest,'assets','Pilowlava-COPYRIGHT.txt'),'copyright notices');await writeFile(join(dest,'assets','music.mp3'),'synthetic not music');
  await writeFile(join(dest,'slides.js'),`window.x={image:'${b.entry[0]}'}`);
  await writeFile(join(other,'index.html'),`<img src="../irbis-game/${c.entry[0]}">`);
  await fn({source,dest,other});
 }finally{await rm(root,{recursive:true,force:true});}}
const allowlist=[a,b,c,d,e].map(x=>x.entry);
const exists=async path=>Boolean(await stat(path,{throwIfNoEntry:false}));
test('removes only exact unreachable visual export from the copied artifact, not source or other games',async()=>fixture(async({source,dest,other})=>{
 const result=await pruneIrbisUnusedVisuals(dest,{referenceRoots:[other,source],extraText:[`window.wrapper='${e.entry[0]}'`],allowlist});
 assert.equal(result.guarded,true);assert.equal(result.files,1);assert.equal(result.bytesSaved,a.bytes.length);assert.deepEqual(result.removed,[a.entry[0]]);assert(!await exists(join(dest,a.entry[0])));assert.deepEqual(await readFile(join(source,a.entry[0])),a.bytes);
 for(const i of [b,c,d,e])assert(await exists(join(dest,i.entry[0])));
 assert.equal(await readFile(join(dest,'assets/music.mp3'),'utf8'),'synthetic not music');assert(await exists(join(dest,'assets/Pilowlava-COPYRIGHT.txt')));
}));
test('unavailable reference root retains all known art instead of assuming it is unused',async()=>fixture(async({dest,other})=>{
 const result=await pruneIrbisUnusedVisuals(dest,{referenceRoots:[join(other,'missing')],allowlist});assert.equal(result.guarded,false);assert.equal(result.files,0);assert(await exists(join(dest,a.entry[0])));
}));
test('published candidates are only exact content-addressed PNG/JPG, never audio/license or shared named assets',()=>{
 assert.equal(IRBIS_ORPHAN_VISUALS.length,32);assert.equal(IRBIS_ORPHAN_VISUALS.reduce((a,[,bytes])=>a+bytes,0),13852374);
 assert.equal(new Set(IRBIS_ORPHAN_VISUALS.map(e=>e[0])).size,32);
 for(const [p,n,h] of IRBIS_ORPHAN_VISUALS){assert.match(p,/^assets\/[0-9a-f]{20}\.(png|jpg)$/);assert.equal(p.slice(7,27),h.slice(0,20));assert.ok(n>0);}
});

test('new computed loader or changed runtime fails closed even when no literal filename appears',async()=>fixture(async({source,dest,other})=>{
 const loader=Buffer.from('window.loader=()=>null;'); await writeFile(join(source,'loader.js'),loader);
 const audit=[['loader.js',hash(loader)]];
 await writeFile(join(source,'import.js'), 'window.dynamicLoader=()=>String.fromCodePoint(65);');
 const result=await pruneIrbisUnusedVisuals(dest,{referenceRoots:[other,source],allowlist,auditedSourceRoot:source,auditedRuntime:audit});
 assert.equal(result.guarded,false);assert.equal(result.files,0);assert(await exists(join(dest,a.entry[0])));
 assert.equal(IRBIS_AUDITED_RUNTIME.length,13);
}));
