import assert from 'node:assert/strict';
import test from 'node:test';
import {FrameRateTracker,writeFrameRateOutput} from '../app/frame-rate.ts';

test('runner meter counts 30 completed paints even on a 120Hz interface',()=>{
 const tracker=new FrameRateTracker();tracker.setRunner(true);let sample;
 for(let i=0;i<=120;i++) {
  assert.equal(tracker.record(100+i*1000/120,false),null);
  if(i%4===0)sample=tracker.record(100+i*1000/120,true,4)??sample;
 }
 assert.equal(sample.fps,30);assert.equal(sample.meanMs,4);assert.ok(Math.abs(sample.maxGapMs-1000/30)<.001);
});
test('pause and resumed measurements exclude the time spent in a stopped chase',()=>{
 const tracker=new FrameRateTracker();tracker.setRunner(true);tracker.record(100,true);tracker.record(200,true);
 tracker.setRunner(false);let sample;
 for(let i=0;i<=60;i++)sample=tracker.record(10000+i*1000/60,false)??sample;
 assert.equal(sample.fps,60);assert.equal(sample.runner,false);
 tracker.setRunner(true);tracker.record(30000,true);
 for(let i=1;i<=10;i++)sample=tracker.record(30000+i*100,true,45)??sample;
 assert.equal(sample.fps,10);assert.equal(sample.runner,true);
});

test("the FPS overlay retains its text node and only replaces changed text and tooltip", () => {
  let label = "— FPS", writes = 0, replacements = 0, hint = "", hints = 0;
  const text = {
    nodeType: 3, nextSibling: null,
    get nodeValue() { return label; },
    set data(value) { label = value; writes++; },
  };
  const output = {
    get firstChild() { return text; },
    get textContent() { return label; },
    set textContent(value) { label = value; replacements++; },
    get title() { return hint; },
    set title(value) { hint = value; hints++; },
  };
  const sample = { fps: 48, meanMs: 2.45, maxGapMs: 23.8, runner: true };
  writeFrameRateOutput(output, sample);
  assert.equal(output.textContent, "48 FPS");
  assert.match(output.title, /JS 2\.5 мс .* 24 мс/);
  writeFrameRateOutput(output, sample);
  assert.deepEqual({writes, replacements, hints}, {writes:1,replacements:0,hints:1});
  writeFrameRateOutput(output, {...sample,fps:47,runner:false});
  assert.equal(output.firstChild, text);
  assert.equal(output.textContent, "47 FPS");
  assert.equal(output.title, "Частота кадров интерфейса");
  assert.deepEqual({writes, replacements, hints}, {writes:2,replacements:0,hints:2});
});
