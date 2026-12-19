import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/desktop-workspace.css", import.meta.url), "utf8");
const landscape = css.match(/@media \(orientation:landscape\) and \(max-height:500px\) and \(pointer:coarse\) \{([\s\S]*?)\n\}/)?.[1];

function rule(selector) {
  const start = landscape.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `missing ${selector} in short touch landscape`);
  return landscape.slice(start, landscape.indexOf("}", start));
}

test("short touch landscape reserves a row for navigation below both game columns", () => {
  assert.ok(landscape, "the layout must be scoped away from desktop and portrait");
  assert.match(rule(".game-shell .game-motion-layer"), /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(rule(".game-shell .game-motion-layer"), /grid-template-rows:minmax\(0,1fr\) auto/);
  assert.match(rule(".game-motion-layer > .app-header"), /grid-area:1\/1/);
  assert.match(rule(".game-motion-layer > .game-stage"), /grid-area:1\/2/);
  assert.match(rule(".game-motion-layer > .bottom-bar"), /grid-area:2\/1\/3\/3/);
  assert.match(rule(".game-motion-layer .bottom-bar button"), /min-height:44px/);
});

test("the Tap target can shrink below the portrait minimum to stay inside the available slot", () => {
  assert.ok(landscape);
  assert.match(rule(".game-motion-layer .dog-stage"), /container-type:size/);
  assert.match(rule(".game-motion-layer .dog-orbit"), /width:min\([^,]+cqw,[^,]+cqh,/);
  assert.match(rule(".game-motion-layer .dog-button"), /min-width:0/);
  for (const edge of ["top", "right", "bottom", "left"]) {
    assert.ok(rule(".game-shell").includes(`env(safe-area-inset-${edge})`));
  }
});
