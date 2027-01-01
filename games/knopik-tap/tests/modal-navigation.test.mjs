import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL("../app/" + path, import.meta.url), "utf8");

test("navigation lives outside the animated scene and all screens use it", async () => {
  const [page, nav, games, arcade] = await Promise.all(["page.tsx","navigation.tsx","mini-game-panel.tsx","arcade.tsx"].map(read));
  assert.match(page, /<\/main>\s*<Navigation screen=\{screen\} select=\{selectScreen\}/);
  assert.match(nav, /const Dock = memo/);
  for (const id of ["home","games","shop","cases","settings"]) assert.ok(nav.includes('["'+id+'"'));
  for (const view of [page,games,arcade]) assert.doesNotMatch(view,/aria-modal="true"|showModal|Закрыть|Назад к кейсам|modal-backdrop/);
  assert.match(page, /if \(!miniCommitted.current\) setMiniGame\(null\)/);
  assert.match(page, /hidden=\{screen !== "games"\}/);
  assert.match(page, /const tapKeysBlocked = dogDisabled \|\| !showDog/);
});

test("tab changes release dog capture before switching screens", async () => {
  const page = await read("page.tsx");
  assert.match(page, /const cancelDogGesture =[\s\S]*?finishHold\(true\);[\s\S]*?dog.releasePointerCapture/);
  assert.match(page, /const selectScreen =[\s\S]*?cancelDogGesture\(\);[\s\S]*?setScreen\(next\)/);
});

test("unfinished case opening can return to the list without consuming a case", async () => {
  const {canDismissCaseOpening} = await import("../app/case-engine.ts");
  assert.equal(canDismissCaseOpening(undefined, false), false);
  for (const phase of ["ready", "charging", "burst", "reward"]) {
    assert.equal(canDismissCaseOpening(phase, false), phase === "ready" || phase === "charging");
    assert.equal(canDismissCaseOpening(phase, true), false, "award already committed");
  }
  const page = await read("page.tsx");
  const dismiss = page.slice(page.indexOf("const dismissCaseOpening ="), page.indexOf("const signOutAccount ="));
  assert.match(dismiss, /if \(!canDismissCaseOpening\(caseSequence\?\.phase, caseAwardCommittedRef\.current\)\) return;/);
  assert.match(dismiss, /clearTimeout\(caseHoldTimerRef\.current\);[\s\S]*caseHoldTimerRef\.current = null;[\s\S]*setCaseSequence\(null\)/);
  assert.doesNotMatch(dismiss, /setCommonCases|setBigCases|applyCaseRewards|updateCoins/);
  assert.match(page, /if \(!caseAwardCommittedRef.current\) dismissCaseOpening\(\)/);
  const hold = page.slice(page.indexOf("const beginCaseHold ="), page.indexOf("const buyCommonCase ="));
  assert.match(hold, /caseHoldTimerRef\.current !== null \|\| caseAwardCommittedRef\.current/);
  assert.match(hold, /caseAwardCommittedRef\.current = true;\s*const rewards = createCaseRewards/);
  assert.match(hold, /caseAwardCommittedRef\.current = false;[\s\S]*phase: "ready"/);
});


test("an unfinished case charge cancels when its input or page loses focus; committed rewards remain", async () => {
  const page = await read("page.tsx");
  const hold = page.slice(page.indexOf("const cancelCaseHold ="), page.indexOf("const openCase ="));
  assert.match(hold, /if \(caseAwardCommittedRef\.current \|\| caseHoldTimerRef\.current === null\) return;/);
  assert.match(hold, /clearTimeout\(caseHoldTimerRef\.current\);\s*caseHoldTimerRef\.current = null;/);
  assert.match(hold, /current\?\.phase === "charging" \? \{ \.\.\.current, phase: "ready" \} : current/);
  assert.doesNotMatch(hold, /setCommonCases|setBigCases|applyCaseRewards|updateCoins/);
  assert.match(hold, /if \(document\.hidden\) cancelCaseHold\(\);/);
  for (const [owner, event, handler] of [["document", "visibilitychange", "cancelHiddenCaseHold"], ["window", "blur", "cancelCaseHold"], ["window", "pagehide", "cancelCaseHold"]]) {
    assert.ok(hold.includes(`${owner}.addEventListener("${event}", ${handler})`));
    assert.ok(hold.includes(`${owner}.removeEventListener("${event}", ${handler})`));
  }
  const crate = page.slice(page.indexOf('className="case-crate"'), page.indexOf('className="case-crate-lid"'));
  for (const event of ["onPointerUp", "onPointerCancel", "onPointerLeave", "onLostPointerCapture", "onBlur"]) assert.ok(crate.includes(`${event}={cancelCaseHold}`));
  assert.match(crate, /onPointerDown=\{beginCaseHold\}/);
  assert.match(crate, /onKeyUp=\{\(event\) => \{\s*if \(event\.key === "Enter" \|\| event\.key === " "\) cancelCaseHold\(\);/);
});
