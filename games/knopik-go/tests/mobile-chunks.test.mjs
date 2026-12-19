import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../app/'+name,import.meta.url),'utf8');

test('all eleven optional modes stay split, without a fullscreen loading fallback',()=>{
 const game=source('knopik-go.tsx'),entry=source('mode-entry.tsx');
 const names=['arcade-library','casino-game','mini-game-panel','drink-game-panel','lime-game','brainrot-game','runner-game','pitbull-game','coop-lobby','adventure-game','neighborhood-game'];
 for(const name of names)assert.ok(game.includes(`defineMode(()=>import("./${name}")`),name);
 assert.equal([...game.matchAll(/<ModeBoundary\b/g)].length,names.length);
 assert.doesNotMatch(game+entry+source('mobile-runtime.css'), /mobile-mode-loading|Загружаем игру|<GameModal[^>]+Загрузка игры/);
 assert.match(entry,/getDerivedStateFromError\(\)/);
 assert.match(entry,/role="alert"/);
 assert.doesNotMatch(entry,/<dialog|showModal|location\.reload/);
});
test('paused neighborhood rendering has a one second refresh budget',()=>{
 const game=source('neighborhood-game.tsx');
 assert.match(game,/!engine\.paused\|\|!lastPaused\|\|now-lastPaint>=1000/);
 assert.match(game,/lastPaint=now;lastPaused=engine\.paused/);
});

test('lost touchend cancels only the matching active hold after normal pointerup has a chance to settle',()=>{
 const game=source('knopik-go.tsx');
 assert.ok(game.includes('window.addEventListener("touchend",touchEnded,true)'));
 assert.ok(game.includes('window.removeEventListener("touchend",touchEnded,true)'));
 assert.ok(game.includes('holdPointerRef.current===owner&&holdStartRef.current===started'));
 assert.ok(game.includes('finishHoldLatestRef.current(true)'));
 assert.ok(game.includes('window.clearTimeout(touchEndTimer)'));
});
