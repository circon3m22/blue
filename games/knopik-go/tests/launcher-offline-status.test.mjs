import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyLauncherPack} from '../app/launcher-offline-status.ts';

const installerUrl='https://example.test/blue/sw.js';
function controller(send, scriptURL=installerUrl) {
  return {scriptURL,postMessage(data,[port]) {
    assert.deepEqual(data,{action:'offline-status',id:'knopik-go'});
    send(data,port);
    port.close();
  }};
}

test('the GO settings only show readiness from the expected BLUE worker',async()=>{
  assert.equal(await verifyLauncherPack(controller((_,port)=>port.postMessage({type:'offline-status',ready:true})),installerUrl),true);
  assert.equal(await verifyLauncherPack(controller((_,port)=>port.postMessage({type:'offline-status',ready:false})),installerUrl),false);
  assert.equal(await verifyLauncherPack(controller((_,port)=>port.postMessage({type:'status',ready:true})),installerUrl),false);
  assert.equal(await verifyLauncherPack(controller(()=>assert.fail('wrong worker should not receive any message'),'https://example.test/blue/games/knopik-go/sw.js'),installerUrl),false);
  assert.equal(await verifyLauncherPack(null,installerUrl),false);
});

test('the status check fails closed if the controller does not respond or throws',async()=>{
  assert.equal(await verifyLauncherPack(controller(()=>{}),installerUrl,10),false);
  assert.equal(await verifyLauncherPack(controller(()=>{throw new Error('detached') }),installerUrl),false);
});
