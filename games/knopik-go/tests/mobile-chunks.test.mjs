import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=name=>readFileSync(new URL('../app/'+name,import.meta.url),'utf8');

test('optional game modes are lazy and have their own loading boundaries',()=>{
 const game=source('knopik-go.tsx');
 const modes=['ArcadeLibrary','CasinoGame','MiniGamePanel','DrinkGamePanel','LimeGame','BrainrotGame','RunnerGame','PitbullGame','CoopLobby','AdventureGame','NeighborhoodGame'];
 for(const mode of modes){
  assert.ok(game.includes('const '+mode+'=lazy(()=>import('),mode);
  assert.match(game,new RegExp('<ModeBoundary onExit=\\{[^\\n]*?\\}><'+mode+'\\b'),mode);
 }
 assert.match(game,/function ModeLoading[\s\S]{0,300}hideFrameRate onDismiss=\{onExit\}/);
 assert.match(game,/getDerivedStateFromError\(\)/);
 assert.match(game,/fallback=\{<ModeLoading onExit=\{onExit\}\/>\}/);
 assert.match(game,/onClick=\{onExit\}>Выйти/);
 assert.match(game,/window\.location\.reload\(\)/);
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
