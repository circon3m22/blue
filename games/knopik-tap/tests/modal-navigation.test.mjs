import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL("../app/" + path, import.meta.url), "utf8");

test("player settings and release history use the shared focus boundary", async () => {
  const [page, journal, focus] = await Promise.all([
    read("page.tsx"), read("update-center.tsx"), read("modal-focus.ts"),
  ]);
  assert.match(page, /useModalFocus\(settingsOpen, settingsPanelRef, settingsCloseRef, settingsTriggerRef\)/);
  assert.match(page, /ref=\{settingsTriggerRef\}\s+className="account-identity"/);
  assert.match(page, /contenteditable\],\[role=dialog\]\[aria-modal=true\]/);
  assert.match(page, /ref=\{settingsPanelRef\} tabIndex=\{-1\} className="sheet settings-sheet player-settings-sheet"/);
  assert.match(journal, /useModalFocus\(isDialogOpen, panelRef, closeButtonRef, focusFallbackRef\)/);
  assert.match(journal, /className="kn-release-history" tabIndex=\{0\} role="region"/);
  assert.match(focus, /owner\.addEventListener\("keydown", onKeyDown, true\)/);
  assert.match(focus, /owner\.removeEventListener\("keydown", onKeyDown, true\)/);
  assert.match(focus, /target\?\.isConnected\) target\.focus/);
});

test("personal settings provide a safe-area-aware sticky close button and space for focused content", async () => {
  const css = await read("settings-panel.css");
  const heading = css.match(/\.player-settings-sheet \.player-settings-heading\s*\{[^}]*}/)?.[0];
  const close = css.match(/\.player-settings-sheet \.player-settings-heading \.admin-close-button\s*\{[^}]*}/)?.[0];
  assert.ok(heading?.includes("position: sticky"));
  assert.ok(heading.includes("top: env(safe-area-inset-top)"));
  assert.ok(close?.includes("min-height: 44px"));
  assert.match(css, /scroll-padding-top: calc\(env\(safe-area-inset-top\) \+ 74px\)/);
});

test("opening player settings cancels the unfinished dog gesture before showing the overlay", async () => {
  const page = await read("page.tsx");
  const open = page.slice(page.indexOf("const openPlayerSettings ="), page.indexOf("// Stop costly ultratap visuals"));
  assert.match(open, /activeHoldPointer\.current;\s*finishHold\(true\);/);
  assert.match(open, /dog\.releasePointerCapture\(pointerId\)[\s\S]+setSettingsOpen\(true\)/);
  assert.match(page, /else openPlayerSettings\(\);/);
  assert.match(page, /ref=\{dogButtonRef\}\s+data-testid="knopik"/);
});

test("Cases gives the keyboard to the visible surface and returns it to its launcher button", async () => {
  const page = await read("page.tsx");
  assert.match(page, /useModalFocus\(casesOpen && !caseSequence, casesPanelRef, casesCloseRef, casesTriggerRef\)/);
  assert.match(page, /useModalFocus\(Boolean\(caseSequence\), caseOpeningRef, caseOpeningRef, casesTriggerRef\)/);
  assert.match(page, /ref=\{casesTriggerRef\}[\s\S]{0,250}<span>Кейсы<\/span>/);
  assert.match(page, /ref=\{casesPanelRef\}\s+tabIndex=\{-1\}\s+inert=\{caseSequence !== null\}/);
  assert.match(page, /ref=\{casesCloseRef\}[^\n]+>Закрыть<\/button>/);
  assert.match(page, /ref=\{caseOpeningRef\}\s+tabIndex=\{-1\}[\s\S]{0,200}aria-label="Открытие кейса"/);
});

test("Shop confines the keyboard to its dialog and returns it to its footer trigger", async () => {
  const page = await read("page.tsx");
  assert.match(page, /useModalFocus\(shopOpen, shopPanelRef, shopCloseRef, shopTriggerRef\)/);
  assert.match(page, /ref=\{shopTriggerRef\}[\s\S]{0,250}<span>Магазин<\/span>/);
  assert.match(page, /ref=\{shopPanelRef\}\s+tabIndex=\{-1\}\s+className="sheet shop-sheet" role="dialog"/);
  assert.match(page, /ref=\{shopCloseRef\}[^\n]+>Закрыть<\/button>/);
});

test("tutorial owns focus and its short-screen layout can scroll without hiding the CTA", async () => {
  const [page, css] = await Promise.all([read("page.tsx"), read("interface-v2.css")]);
  assert.match(page, /useModalFocus\(hydrated && tutorialOpen, tutorialPanelRef, tutorialActionRef, settingsTriggerRef\)/);
  assert.match(page, /ref=\{tutorialPanelRef\}\s+tabIndex=\{-1\}\s+className="tutorial-sheet"/);
  assert.match(page, /ref=\{tutorialActionRef\}\s+className="primary-button"/);
  assert.match(css, /\.tutorial-sheet\s*\{[^}]*max-height:\s*100%;[^}]*overflow-y:\s*auto;/);
  assert.match(css, /@media \(max-height: 460px\)\s*\{\s*\.tutorial-sheet\s*\{[^}]*min-height:\s*0;/);
});

test("unfinished case opening can return to the inert list without consuming a case", async () => {
  const {canDismissCaseOpening} = await import("../app/case-engine.ts");
  assert.equal(canDismissCaseOpening(undefined, false), false);
  for (const phase of ["ready", "charging", "burst", "reward"]) {
    assert.equal(canDismissCaseOpening(phase, false), phase === "ready" || phase === "charging");
    assert.equal(canDismissCaseOpening(phase, true), false, "award already committed");
  }
  const [page, css] = await Promise.all([read("page.tsx"), read("desktop-workspace.css")]);
  const dismiss = page.slice(page.indexOf("const dismissCaseOpening ="), page.indexOf("const signOutAccount ="));
  assert.match(dismiss, /if \(!canDismissCaseOpening\(caseSequence\?\.phase, caseAwardCommittedRef\.current\)\) return;/);
  assert.match(dismiss, /clearTimeout\(caseHoldTimerRef\.current\);[\s\S]*caseHoldTimerRef\.current = null;[\s\S]*setCaseSequence\(null\)/);
  assert.doesNotMatch(dismiss, /setCommonCases|setBigCases|applyCaseRewards|updateCoins/);
  assert.match(dismiss, /else if \(caseSequence\) \{[\s\S]*dismissCaseOpening\(\)/);
  const hold = page.slice(page.indexOf("const beginCaseHold ="), page.indexOf("const buyCommonCase ="));
  assert.match(hold, /caseHoldTimerRef\.current !== null \|\| caseAwardCommittedRef\.current/);
  assert.match(hold, /caseAwardCommittedRef\.current = true;\s*const rewards = createCaseRewards/);
  assert.match(hold, /caseAwardCommittedRef\.current = false;[\s\S]*phase: "ready"/);
  assert.match(page, /canDismissCaseOpening\(caseSequence\.phase, caseAwardCommittedRef\.current\) && \([\s\S]*className="tap-panel-close case-opening-back"[\s\S]*onClick=\{dismissCaseOpening\}[\s\S]*Назад к кейсам/);
  assert.match(page, /caseBackPointerRef\.current = event\.pointerId;[\s\S]*setPointerCapture\(event\.pointerId\)[\s\S]*event\.preventDefault\(\)/);
  assert.match(css, /\.case-opening \.case-opening-back\s*\{[^}]*min-width:44px; min-height:44px/);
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
