import test from 'node:test';
import assert from 'node:assert/strict';
import {setGraphicsQuality,getGraphicsQuality,subscribeGraphicsQuality} from '../app/graphics-quality.ts';
test('the chosen preset is not downgraded by frame pacing',()=>{
 const changes=[];const off=subscribeGraphicsQuality(()=>changes.push(getGraphicsQuality()));
 try{setGraphicsQuality('medium');changes.length=0;setGraphicsQuality('ultra');
 assert.equal(getGraphicsQuality(),'ultra');assert.deepEqual(changes,['ultra']);
 setGraphicsQuality('low');assert.equal(getGraphicsQuality(),'low');
 }finally{off();setGraphicsQuality('medium');}
});
