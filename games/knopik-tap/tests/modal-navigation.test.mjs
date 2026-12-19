import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = path => readFile(new URL("../app/" + path, import.meta.url), "utf8");

test("only player settings and release history use the shared focus boundary", async () => {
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
