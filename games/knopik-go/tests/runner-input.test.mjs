import test from 'node:test';
import assert from 'node:assert/strict';
import {observeControlOrientation} from '../app/joystick-release.ts';
import {discardRunnerGesture} from '../app/runner-input.ts';

const touch=id=>({id,x:312,y:218,consumed:false});

test('RUN discards the old coordinate origin and only its capture when orientation flips',()=>{
  const media=new EventTarget(),gesture={current:touch(4)},captures=new Set([4,8]);
  const target={hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>{
    assert.equal(gesture.current,null,'clear before lostpointercapture can run');captures.delete(id);
  }};
  const stop=observeControlOrientation(media,()=>discardRunnerGesture(gesture,target));
  media.dispatchEvent(new Event('resize'));assert.equal(gesture.current.id,4);assert.deepEqual([...captures],[4,8]);
  media.dispatchEvent(new Event('change'));assert.equal(gesture.current,null);assert.deepEqual([...captures],[8]);
  gesture.current=touch(9);stop();media.dispatchEvent(new Event('change'));assert.equal(gesture.current.id,9);
});

test('RUN still discards the contact if the browser has already dropped capture',()=>{
  const gesture={current:touch(4)};
  assert.doesNotThrow(()=>discardRunnerGesture(gesture,{hasPointerCapture:()=>true,releasePointerCapture:()=>{throw new Error('Already released');}}));
  assert.equal(gesture.current,null);
  assert.doesNotThrow(()=>discardRunnerGesture(gesture,null));
});
