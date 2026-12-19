"use client";

import { useLayoutEffect, type RefObject } from "react";

const TAB_TARGETS = "a[href],button,input,select,textarea,[tabindex],[contenteditable=true]";

function tabTargets(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLElement>(TAB_TARGETS)).filter((element) =>
    element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[hidden],[inert]") &&
    element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible"
  );
}

/** Keeps keyboard focus in the active panel without changing its layout or dismiss rules. */
export function useModalFocus(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  initialRef: RefObject<HTMLElement | null>,
  fallbackRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const currentPanel = panelRef.current;
    if (!open || !currentPanel) return;
    const panel: HTMLElement = currentPanel;
    const owner = panel.ownerDocument;
    const focused = owner.activeElement;
    const prior = focused instanceof HTMLElement && focused !== owner.body && !panel.contains(focused)
      ? focused : null;
    const fallback = fallbackRef.current;
    const moveInside = () => (initialRef.current ?? tabTargets(panel)[0] ?? panel).focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const targets = tabTargets(panel);
      const first = targets.at(0);
      const last = targets.at(-1);
      const active = owner.activeElement;
      if (!first || !last) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
      } else if (!targets.includes(active as HTMLElement) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }

    function onFocusIn(event: FocusEvent) {
      if (event.target instanceof Node && !panel.contains(event.target)) moveInside();
    }

    moveInside();
    owner.addEventListener("keydown", onKeyDown, true);
    owner.addEventListener("focusin", onFocusIn);
    return () => {
      owner.removeEventListener("keydown", onKeyDown, true);
      owner.removeEventListener("focusin", onFocusIn);
      const target = prior?.isConnected ? prior : fallback;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [open, panelRef, initialRef, fallbackRef]);
}
