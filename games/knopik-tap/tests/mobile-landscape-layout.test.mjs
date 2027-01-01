import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/desktop-workspace.css", import.meta.url), "utf8");
test("dock has its own row for every viewport and stays above the safe area", () => {
  assert.match(css, /\.tap-app \{[^}]*grid-template-rows:minmax\(0,1fr\) auto/);
  assert.match(css, /\.tap-app>.glass-dock \{[^}]*isolation:isolate/);
  assert.match(css, /min-height:44px/);
  for (const edge of ["top", "right", "bottom", "left"]) assert.ok(css.includes("env(safe-area-inset-"+edge+")"));
});
test("landscape fits the dog to the available second column", () => {
  assert.match(css, /orientation:landscape[\s\S]*grid-area:1\/2\/3\/3/);
  assert.match(css, /\.dog-stage \{ container-type:size/);
  assert.match(css, /\.dog-orbit \{ width:min\([^,]+cqw,[^,]+cqh,/);
  assert.match(css, /\.dog-button \{[^}]*min-width:0/);
});
