import assert from 'node:assert/strict';
import test from 'node:test';
import {isTemporaryReadFailure,shouldLoadCloudGame} from '../app/cloud-session-policy.ts';
test('refresh and repeated sign-in for the loaded identity never reload the game',()=>{
  for(const event of ['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED']) {
    const renewed={id:'foma-id',token:event};
    assert.equal(shouldLoadCloudGame('foma-id',renewed.id),false,event);
  }
  assert.equal(shouldLoadCloudGame(null,'foma-id'),true);
  assert.equal(shouldLoadCloudGame('foma-id','proha-id'),true);
  assert.equal(shouldLoadCloudGame('foma-id',null),false);
  assert.equal(shouldLoadCloudGame(undefined,undefined),false);
});

test('a temporary outage can use the existing device save; explicit rejections and missing data cannot',()=>{
  for (const status of [0,502,503,504])
    assert.equal(isTemporaryReadFailure(status),true,String(status));
  for (const status of [200,204,400,401,403,404,406,408,409,429,500])
    assert.equal(isTemporaryReadFailure(status),false,String(status));
});
