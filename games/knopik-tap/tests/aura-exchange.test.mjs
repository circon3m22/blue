import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const [page, styles] = await Promise.all([
  readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  readFile(new URL("../app/final-polish.css", import.meta.url), "utf8"),
]);

test("the launcher shop gives Aura exchange its own control without changing the amount or price", () => {
  const block = page.match(/className="tap-aura-exchange"[\s\S]*?<\/button>/)?.[0];
  assert.ok(block);
  assert.match(block, /className="tap-aura-buy" disabled=\{coins\.walletCoins < 1000\} onClick=\{buyAura\}/);
  assert.match(block, /Купить 1 AURA[\s\S]*?className="tap-aura-price">1 000 KC/);
  assert.doesNotMatch(block, /shop-buy-button|style=\{/);
  assert.match(page, /wallet\.earn\("tap_exchange",1\)/);
  assert.match(page, /walletCoins:current\.walletCoins-1000/);
  assert.match(styles, /\.tap-aura-buy\s*\{[^}]*min-height:\s*46px/);
  assert.match(styles, /\.tap-aura-buy:focus-visible/);
  assert.match(styles, /\.tap-aura-buy:disabled/);
});
