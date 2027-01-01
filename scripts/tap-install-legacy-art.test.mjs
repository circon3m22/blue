import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TAP_LEGACY_PNGS,TAP_AUDITED_RUNTIME,tapLegacyPackExclusions} from './tap-install-legacy-art.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const entries=['calm','warning','joy-sprite','rage-sprite'].map((mood,i)=>{const bytes=Buffer.from('original synthetic legacy '+i);return {entry:[`knopik-${mood}-earless.png`,bytes.length,digest(bytes)],bytes};});
const allowlist=entries.map(e=>e.entry);
async function fixture(fn){const root=await mkdtemp(join(tmpdir(),'tap-legacy-'));
 try{const source=join(root,'source'),dest=join(root,'page'),other=join(root,'other');await Promise.all([mkdir(join(source,'public'),{recursive:true}),mkdir(join(source,'app'),{recursive:true}),mkdir(dest),mkdir(other)]);
  // Correct nesting in case the parallel mkdir(app) won the race.
  for(const e of entries){await writeFile(join(source,'public',e.entry[0]),e.bytes);await writeFile(join(dest,e.entry[0]),e.bytes);}
  const loader=Buffer.from('const image="/knopik-calm-earless.webp";');await writeFile(join(source,'app','loader.js'),loader);
  await writeFile(join(dest,'index.html'),'<img src="knopik-calm-earless.webp">');
  await writeFile(join(dest,'og.png'),'required metadata');await writeFile(join(dest,'knopik-calm-earless.webp'),'active image');
  const audit=[['app/loader.js',digest(loader)]];
  await fn({source,dest,other,audit});
 }finally{await rm(root,{recursive:true,force:true});}}
const exists=async path=>Boolean(await stat(path,{throwIfNoEntry:false}));
const options=({source,other,audit})=>({referenceRoots:[other],auditedSourceRoot:source,allowlist,auditedRuntime:audit});
test('removes only audited dead PNG bytes from install entries, retains originals and hosted URLs',()=>fixture(async f=>{
 const result=await tapLegacyPackExclusions(f.dest,options(f));assert.equal(result.guarded,true);assert.equal(result.files,4);assert.deepEqual(result.excluded,allowlist.map(x=>x[0]));
 for(const a of entries){assert.deepEqual(await readFile(join(f.source,'public',a.entry[0])),a.bytes);assert.deepEqual(await readFile(join(f.dest,a.entry[0])),a.bytes);}
 assert(await exists(join(f.dest,'og.png'))&&await exists(join(f.dest,'knopik-calm-earless.webp')));
}));
test('Next RSC payload, another hosted game, and injected phone wrapper references retain exactly the named assets',()=>fixture(async f=>{
 await writeFile(join(f.dest,'__next._full.txt'),`<img src="${allowlist[1][0]}">`);await writeFile(join(f.other,'other.js'),`const x="/blue/games/knopik-tap/${allowlist[2][0]}";`);
 const result=await tapLegacyPackExclusions(f.dest,{...options(f),extraText:[`phone.img="${allowlist[3][0]}"`]});assert.deepEqual(result.excluded,[allowlist[0][0]]);assert.equal(result.files,1);
}));
test('a new or changed computed runtime loader fails closed even when no literal filename appears',()=>fixture(async f=>{
 await writeFile(join(f.source,'app','new-loader.ts'),'export const file=()=>String.fromCodePoint(65);');const result=await tapLegacyPackExclusions(f.dest,options(f));assert.equal(result.guarded,false);assert.equal(result.files,0);
}));
test('unavailable reference root or changed bytes cannot omit unknown art',()=>fixture(async f=>{
 const result=await tapLegacyPackExclusions(f.dest,{...options(f),referenceRoots:[join(f.other,'missing')]});assert.equal(result.guarded,false);assert.equal(result.files,0);
 await writeFile(join(f.dest,allowlist[0][0]),'different original');const valid=await tapLegacyPackExclusions(f.dest,options(f));assert.equal(valid.guarded,true);assert.equal(valid.files,3);assert(valid.retained.includes(allowlist[0][0]));
}));
test('release allowlist is exactly the four audited legacy emotional PNGs, not metadata, icons, or WebP',()=>{
 assert.equal(TAP_LEGACY_PNGS.length,4);assert.equal(TAP_LEGACY_PNGS.reduce((a,[,n])=>a+n,0),17_584_189);assert.equal(TAP_AUDITED_RUNTIME.length,63);
 const runtimePaths=TAP_AUDITED_RUNTIME.map(([p])=>p);
 assert.equal(new Set(runtimePaths).size,runtimePaths.length);
 assert(runtimePaths.includes("app/navigation.tsx")&&runtimePaths.includes("components/liquid-glass/performance.ts"));
 for(const [p,n,h]of TAP_LEGACY_PNGS){assert.match(p,/^knopik-(?:calm|warning|joy-sprite|rage-sprite)-earless\.png$/);assert(n>0&&/^[0-9a-f]{64}$/.test(h));}
});
