import test from "node:test";import assert from "node:assert/strict";import {readFile} from "node:fs/promises";
const read=p=>readFile(new URL(`../app/${p}`,import.meta.url),"utf8");
test("settings reuses the shared navigation without marking the new Games tab as settings",async()=>{
 const src=await read("knopik-go.tsx"),css=await read("game-settings.css");
 assert.match(src,/<div className="settings-page-layout">[\s\S]*?<BottomNavigation computer=\{computerOpen\} activeIndex=\{-1\}/);
 assert.match(src,/className="tap-settings-button" aria-label="Настройки и аккаунт"/);
 assert.ok(src.includes('onClick={closeSettings}>{inGameSettings?"Вернуться к паузе":"Закрыть"}</button>'));
 assert.ok(!src.includes('<h2 id="settings-title">'));
 assert.ok(css.includes("grid-template-rows:minmax(0,1fr) max-content"));
 assert.ok(css.includes(".settings-page-layout>.bottom-bar"));
});
test("the requested earlier stepped blue shield and its stylesheet are restored",async()=>{
 const game=await read("knopik-go.tsx"),css=await read("computer-ux.css");
 assert.ok(game.includes('<TapPixelShield/>'));
 assert.ok(css.includes('shield-pixel-body'));
 assert.ok(css.includes('has-vita-shield::before'));
});
test("pause settings close without navigating away or replacing the current scene",async()=>{
 const src=await read("knopik-go.tsx");
 // Restoring an adventure can set adventureOpen before Play is chosen.
 assert.match(src,/const inGameSettings=launchStarted&&\(adventureOpen\|\|neighborhoodOpen\|\|runnerOpen\);/);
 assert.match(src,/const navigateSettings=\(index:number\)=>\{\s*if\(inGameSettings\)return;/);
 assert.ok(src.includes("{launchStarted && !inGameSettings && <BottomNavigation"));
 assert.ok(src.includes('{!inGameSettings&&<ExitGameButton className="settings-action"/>'));
 assert.match(src,/const closeSettings=\(\)=>\{cancelModeEntry\(\);setSettingsOpen\(false\);\};/);
 assert.ok(src.includes('label="Настройки" onDismiss={closeSettings}'));
});
