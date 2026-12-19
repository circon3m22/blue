import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RUNNER_ZONES} from '../app/runner-districts.ts';
const {RunnerHorizonArt}=await import('../app/runner-horizon-art.tsx');

test('each outdoor RUN district has its own static layered horizon and the tunnel is enclosed',()=>{
 const html=renderToStaticMarkup(createElement(RunnerHorizonArt,{prefix:'qa'}));
 const defs=Array.from(html.matchAll(/<g id="qa-run-horizon-(\d+)">(.*?)<\/g>/g));
 assert.equal(defs.length,RUNNER_ZONES.length);
 assert.equal(defs[5][2],'');
 const outdoor=defs.filter(d=>d[1]!=='5');
 assert.equal(new Set(outdoor.map(d=>d[2])).size,12);
 for(const [,zone,model] of outdoor){
   assert.match(model,/--run-distant/);assert.match(model,/--run-mid/);
   assert.equal((html.match(new RegExp('href="#qa-run-horizon-'+zone+'"','g'))??[]).length,7);
   assert.doesNotMatch(model,/<image|<filter|<animate/);
 }
 assert.equal((html.match(/data-runner-horizon-zone="\d+" display="inline"/g)??[]).length,1);
});
