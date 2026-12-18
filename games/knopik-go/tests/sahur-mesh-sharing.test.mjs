import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {createElement as h,Fragment} from 'react';
import {SAHUR_KINDS} from '../app/sahur-journal.ts';
const {SahurBasePart}=await import('../app/sahur-melee-art.tsx');
const {SahurRangedPart}=await import('../app/sahur-ranged-art.tsx');
const {SahurArmorPart}=await import('../app/sahur-armor-art.tsx');
const {sahurMeshKey}=await import('../app/sahur-sprite.tsx');

test('a shared puppet mesh is byte-identical across every costume, zone, view, and joint that aliases it',()=>{
 const seen=new Map();
 for(const kind of SAHUR_KINDS)for(const zone of (kind==='boss'?[1,2,3,4,5,6,7]:[1]))for(const view of ['front','quarter','side','away','back'])for(const part of ['body','legFar','legNear','weapon','armFar']){
   const p={kind,view,part,zone}, geometry=render(h(Fragment,null,h(SahurBasePart,p),h(SahurRangedPart,p),h(SahurArmorPart,p))),k=sahurMeshKey(kind,zone,part,view);
   if(seen.has(k))assert.ok(seen.get(k)===geometry,JSON.stringify(p)+' must not alias '+k);else seen.set(k,geometry);
 }
 assert.ok(seen.size<255,'mesh reuse lost');
});
