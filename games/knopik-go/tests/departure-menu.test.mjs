import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import postcss from 'postcss';
const {GAME_PRESENTATION}=await import('../app/release-presentation.ts');
const {GameLaunch}=await import('../app/game-launch.tsx');
const {GameLoadingScreen}=await import('../app/game-loading-screen.tsx');
const callbacks={onPlay(){},onRun(){},onCoop(){},onSettings(){}};

test('a fresh or not-yet-hydrated departure board never invents campaign or RUN records',()=>{
 for(const progress of [undefined,{started:false,completed:0,best:0}]){
  const html=render(h(GameLaunch,{...callbacks,progress}));
  assert.match(html,/>Играть</);assert.doesNotMatch(html,/Продолжить|Пройдено уровней|Рекорд:/);
  assert.ok(html.includes(GAME_PRESENTATION.id==="terminal-080"?"/ui/departure-platform.svg":GAME_PRESENTATION.artwork));
  assert.match(html,/>RUN</);assert.match(html,/Играть вдвоём/);assert.match(html,/Настройки/);
 }
});

test('returning players see their real records; early checkpoints are not completed levels',()=>{
 const partial=render(h(GameLaunch,{...callbacks,progress:{started:true,completed:0,best:0}}));
 assert.match(partial,/Продолжить/);assert.doesNotMatch(partial,/Пройдено уровней|Рекорд:/);
 const html=render(h(GameLaunch,{...callbacks,progress:{started:true,completed:8,best:1750}}));
 assert.match(html,/Пройдено уровней: 8/);assert.match(html,/Рекорд: 1750 м/);
});

test('account bootstrap keeps one quick play intent and offers no ready-only route or fabricated record',()=>{
 const html=render(h(GameLoadingScreen,{starting:true}));
 assert.match(html,/Загружаем ваш прогресс/);assert.match(html,/Запускаем…/);
 assert.doesNotMatch(html,/departure-mode"|Рекорд:|Играть вдвоём|Пройдено уровней/);
});

test('menu illustration is a compact local still, not a second animated scene',()=>{
 const file=readFileSync(new URL('../public/ui/departure-platform.svg',import.meta.url));
 assert.match(String(file),/viewBox="0 0 336 196"/);
 assert.doesNotMatch(String(file),/<(?:image|script|animate|filter|foreignObject)\b|\bhref=/i);
 assert.ok(gzipSync(file).length<5000);
});

test('only the document FPS meter is hidden on both departure screens',()=>{
 for (const [component,props] of [[GameLaunch,callbacks],[GameLoadingScreen,{}]]) {
  assert.match(render(h(component,props)),/<main class="[^"]*\bgo-departure\b/);
 }
 const css=postcss.parse(readFileSync(new URL('../app/departure-menu.css',import.meta.url),'utf8'));
 const fpsRules=[];
 css.walkRules(rule=>{if(rule.selector.includes('.game-frame-rate'))fpsRules.push(rule);});
 assert.equal(fpsRules.length,1);
 assert.equal(fpsRules[0].selector,'body:has(> main.go-departure) > .game-frame-rate');
 assert.deepEqual(fpsRules[0].nodes.map(d=>[d.prop,d.value]),[['visibility','hidden']]);
});
