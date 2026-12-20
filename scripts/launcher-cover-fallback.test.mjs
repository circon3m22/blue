import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const launcher=await readFile(new URL('../launcher/index.html',import.meta.url),'utf8');

test('offline covers retain readable monograms without changing card geometry',()=>{
  assert.match(launcher,/\.art-unavailable>\.cover-art\{visibility:hidden\}/);
  assert.match(launcher,/\.full-art\.art-unavailable \.mono,\.cont \.cv\.has-art\.art-unavailable \.mono\{display:block\}/);
  assert.match(launcher,/\.d-cover\.full-art\{aspect-ratio:1\}/);
});

test('only failed visible cover URLs retry on reconnect, not on normal status redraws',()=>{
  const listeners=new Map(), retries=[];
  const image=(name,hidden=false)=>{
    const classes=new Set(),writes=[];
    let src='assets/library/'+name+'.webp';
    return {hidden,matches:()=>Boolean(src),getAttribute:()=>src,removeAttribute:()=>{src=null},
      set src(value){writes.push(value);src=value}, get src(){return src},
      parentElement:{classList:{toggle:(key,yes)=>yes?classes.add(key):classes.delete(key),remove:key=>classes.delete(key)}},classes,writes};
  };
  const failed=image('irbis-game'), healthy=image('ottisk'), hidden=image('blue-game',true);
  const document={
    addEventListener:(type,fn,capture)=>{assert.equal(capture,true);listeners.set(type,fn)},
    querySelectorAll:selector=>{
      assert.equal(selector,'.art-unavailable > img.cover-art[src]:not([hidden])');
      const pending=[failed,healthy,hidden].filter(node=>node.classes.has('art-unavailable')&&node.src&&!node.hidden);
      retries.push(pending.length);return pending;
    },
  };
  const coverLogic=launcher.slice(launcher.indexOf('const artworkPath='),launcher.indexOf('stage.innerHTML='));
  const assigning=launcher.slice(launcher.indexOf('function setArtwork('),launcher.indexOf('function renderCont('));
  const controls=runInNewContext(coverLogic+assigning+';({retryMissingCoverArt,setArtwork})',{document});
  listeners.get('error')({target:failed});listeners.get('error')({target:hidden});
  listeners.get('error')({target:{matches:()=>false}});
  assert.equal(failed.classes.has('art-unavailable'),true);
  controls.setArtwork(failed,{art:'irbis-game.webp',fullArt:true});
  assert.equal(failed.writes.length,0);
  assert.match(launcher,/addEventListener\('online',\(\)=>\{retryMissingCoverArt\(\);refreshLibrary/);
  controls.retryMissingCoverArt();
  assert.deepEqual(retries,[1]);assert.deepEqual(failed.writes,['assets/library/irbis-game.webp']);
  assert.deepEqual(hidden.writes,[]);assert.deepEqual(healthy.writes,[]);
  assert.equal(failed.classes.has('art-unavailable'),true);
  listeners.get('load')({target:failed});
  assert.equal(failed.classes.has('art-unavailable'),false);
  controls.retryMissingCoverArt();
  assert.deepEqual(retries,[1,0]);
  controls.setArtwork(hidden,{});
  assert.equal(hidden.classes.has('art-unavailable'),false);
  assert.equal(hidden.src,null);
});
