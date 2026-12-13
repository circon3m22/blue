import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
const source=await readFile(new URL('../launcher/music.js',import.meta.url),'utf8');
const settled=()=>new Promise(resolve=>setImmediate(resolve));

function shell(available=true) {
  const events={}, visibility={}, feedback={textContent:''}, attempts=[];
  const audio={paused:true,pause(){this.paused=true;},addEventListener(){},play(){
    return new Promise((resolve,reject)=>attempts.push({resolve,reject}));
  }};
  const document={hidden:false,addEventListener:(type,fn)=>visibility[type]=fn,
    getElementById:id=>id==='music-feedback'?feedback:{addEventListener(){}}};
  const window={BLUE_LAUNCHER_MUSIC:available?'track.mp3':null};
  runInNewContext(source,{window,document,Audio:function(){return audio;},
    localStorage:{getItem:()=>null},addEventListener:(type,fn)=>events[type]=fn});
  return {events,feedback,attempts,document,visibility,music:window.BlueMusic};
}
test('autoplay hint clears after the track actually starts', async()=>{
  const x=shell();x.music.setEnabled(true);
  x.attempts.at(-1).reject({name:'NotAllowedError'});await settled();
  assert.match(x.feedback.textContent,/Нажмите на экран/);
  x.events.pointerdown();x.attempts.at(-1).resolve();await settled();
  assert.equal(x.feedback.textContent,'');
});
test('a late rejection from the old attempt cannot override playback or user settings',async()=>{
  const x=shell();x.music.setEnabled(true);x.events.pointerdown();
  x.attempts[1].resolve();await settled();
  x.attempts[0].reject({name:'NotAllowedError'});await settled();
  assert.equal(x.feedback.textContent,'');
  x.events.focus();x.music.setEnabled(false);x.attempts.at(-1).reject({name:'NotSupportedError'});await settled();
  assert.equal(x.feedback.textContent,'');
});
test('unavailable media is not mislabeled as requiring a user gesture',async()=>{
  const x=shell();x.music.setEnabled(true);
  x.attempts[0].reject({name:'NotSupportedError'});await settled();
  assert.match(x.feedback.textContent,/Не удалось/);
  const missing=shell(false);missing.music.setEnabled(false);
  assert.match(missing.feedback.textContent,/недоступна/);
});
