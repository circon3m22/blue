import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
  assert.match(html,/>Играть</);assert.match(html,/aria-describedby="go-campaign-kind"/);assert.doesNotMatch(html,/Продолжить|Пройдено уровней|Рекорд:/);
  assert.ok(html.includes(GAME_PRESENTATION.id==="terminal-080"?"/ui/home-departure.webp":GAME_PRESENTATION.artwork));
  assert.match(html,/>RUN</);assert.match(html,/Играть вдвоём/);assert.match(html,/Настройки/);
 }
});

test('each mode has its own button with a hint or the corresponding saved result',()=>{
 for (const progress of [undefined,{started:true,completed:3,best:185.9}]) {
  const html=render(h(GameLaunch,{...callbacks,progress}));
  const modes=html.match(/<nav[^>]*>(.*?)<\/nav>/s)[1].match(/<button\b.*?<\/button>/gs);
  assert.equal(modes.length,3);
  assert.match(modes[0],progress ? /Продолжить.*Пройдено уровней: 3/ : /Играть.*Сюжетная кампания/);
  assert.match(modes[1],progress ? /RUN.*Рекорд: .*185 м/ : /RUN.*Забег на рекорд/);
  assert.match(modes[2],/Играть вдвоём.*По сети с другом/);
 }
});

test('returning players see their real records; early checkpoints are not completed levels',()=>{
 const partial=render(h(GameLaunch,{...callbacks,progress:{started:true,completed:0,best:0}}));
 assert.match(partial,/Продолжить/);assert.doesNotMatch(partial,/Пройдено уровней|Рекорд:/);
 const html=render(h(GameLaunch,{...callbacks,progress:{started:true,completed:8,best:1750}}));
 assert.match(html,/aria-describedby="go-campaign-kind go-campaign-progress"/);assert.match(html,/Пройдено уровней: 8/);assert.match(html,/Рекорд: <span class="departure-distance">1750 м<\/span>/);
});

test('account bootstrap keeps one quick play intent and offers no ready-only route or fabricated record',()=>{
 const html=render(h(GameLoadingScreen,{starting:true}));
 assert.match(html,/Загружаем ваш прогресс/);assert.match(html,/Запускаем…/);
 assert.doesNotMatch(html,/departure-mode"|Рекорд:|Играть вдвоём|Пройдено уровней/);
});

test('menu illustration is a compact local still, not a second animated scene',()=>{
 const file=readFileSync(new URL('../public/ui/home-departure.webp',import.meta.url));
 assert.equal(file.subarray(0,4).toString(),'RIFF');
 assert.equal(file.subarray(8,16).toString(),'WEBPVP8L','lossless still, no animated WebP container');
 assert.equal(file[20],0x2f);
 const dimensions=file.readUInt32LE(21);
 assert.deepEqual([(dimensions&0x3fff)+1,((dimensions>>>14)&0x3fff)+1],[640,560]);
 assert.ok(file.length<12000);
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
