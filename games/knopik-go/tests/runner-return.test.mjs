import test from 'node:test';
import assert from 'node:assert/strict';
import {runnerReturnDestination} from '../app/runner-return.ts';
test('RUN uses its real return destination for the caption on pause and finish',()=>{
 assert.deepEqual(runnerReturnDestination(true,false),{route:'menu',label:'В главное меню'});
 assert.deepEqual(runnerReturnDestination(false,true),{route:'street',label:'На улицу'});
 assert.deepEqual(runnerReturnDestination(false,false),{route:'story',label:'К сюжету'});
});
