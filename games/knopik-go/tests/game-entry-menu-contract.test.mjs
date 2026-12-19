import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

// Exercise both compile-time launcher modes without changing the environment
// of other tests or assuming the settings/exit order in the visual layout.
const project = fileURLToPath(new URL('../', import.meta.url));
function screens(blue) {
  const source = `
    import './tests/helpers/tsx-loader.mjs';
    import {createElement as h} from 'react';
    import {renderToStaticMarkup as render} from 'react-dom/server';
    const {GameLaunch}=await import('./app/game-launch.tsx');
    const {GameLoadingScreen}=await import('./app/game-loading-screen.tsx');
    const callbacks={onPlay(){},onRun(){},onCoop(){},onSettings(){}};
    console.log(JSON.stringify({loading:render(h(GameLoadingScreen)),
      starting:render(h(GameLoadingScreen,{starting:true})),
      ready:render(h(GameLaunch,{...callbacks,progress:{started:false,completed:0,best:0}})),
      returning:render(h(GameLaunch,{...callbacks,progress:{started:true,completed:0,best:42}}))}));`;
  return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '--eval', source], {
    cwd: project, encoding: 'utf8', env: {...process.env,
      NEXT_PUBLIC_BLUE_LAUNCHER: blue ? 'true' : 'false',
      NEXT_PUBLIC_BASE_PATH: blue ? '/blue/games/knopik-go' : ''},
  }));
}
const buttons = html => Array.from(html.matchAll(/<button\b([^>]*)>([^]*?)<\/button>/g), ([, attrs, body]) => ({
  attrs, label: attrs.match(/\baria-label="([^"]*)"/)?.[1] ?? body.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
}));
function button(html, label) {
  const matches = buttons(html).filter(el => label.test(el.label));
  assert.equal(matches.length, 1, `expected exactly one native button for ${label}`);
  assert.match(matches[0].attrs, /\btype="button"/);
  assert.doesNotMatch(matches[0].attrs, /\btabindex="-1"|\baria-hidden="true"/i);
  return matches[0];
}
const isDisabled = ({attrs}) => /(?:^|\s)disabled(?:=""|\s|$)/.test(attrs);
const mediaSources = html => Array.from(html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g), ([, path]) => path);

for (const blue of [false, true]) {
  test(`${blue ? 'BLUE' : 'standalone'} home preserves keyboard actions and does not offer ready-only controls during bootstrap`, () => {
    const {loading,starting,ready,returning} = screens(blue);
    for (const html of [ready,returning]) {
      assert.doesNotMatch(html, /aria-busy="true"/);
      assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
      for (const label of [/\bRUN\b/, /Играть вдвоём/, /Настройки/]) assert.equal(isDisabled(button(html,label)), false);
    }
    assert.equal(isDisabled(button(ready,/Играть(?! вдвоём)/)), false);
    assert.equal(isDisabled(button(returning,/Продолжить/)), false);
    assert.match(returning, /42\s*м/);
    assert.doesNotMatch(returning, /Пройдено уровней:\s*0/);
    for (const html of [loading,starting]) {
      assert.match(html, /aria-busy="true"/);
      assert.match(html, /role="status"/);
      assert.equal(buttons(html).length, blue ? 2 : 1, 'only early Play and optional BLUE exit while the save is pending');
      assert.doesNotMatch(html, /Играть вдвоём|Рекорд:|Пройдено уровней/);
    }
    assert.equal(isDisabled(button(loading,/Играть/)), false);
    assert.equal(isDisabled(button(starting,/Запускаем/)), true);
    if (blue) {
      for (const html of [loading,starting,ready,returning]) assert.equal(isDisabled(button(html,/В лаунчер/)), false);
      assert.doesNotMatch(ready, /Установить игру/);
    } else {
      for (const html of [loading,starting,ready,returning]) assert.doesNotMatch(html, /В лаунчер/);
      assert.equal(isDisabled(button(ready,/Установить игру/)), false);
    }
    assert.ok(mediaSources(loading).some(path => mediaSources(ready).includes(path)), 'boot and ready should be able to reuse a local illustration');
    assert.ok(mediaSources(ready).every(path => path.startsWith(blue ? '/blue/games/knopik-go/' : '/') && !path.includes('://')));
  });
}
