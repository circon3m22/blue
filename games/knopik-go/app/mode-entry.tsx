"use client";

import {Component, createElement, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode} from "react";
import {createPortal} from "react-dom";
import {ExitGameButton} from "./game-settings-access";
import {modeRequest, modeResource} from "./mode-resource";

export function defineMode<P extends object>(load: () => Promise<ComponentType<P>>) {
  const resource = modeResource(load);
  const View = (props: P) => {
    const Mode = resource.get();
    // All entry actions prepare the component before changing the current view.
    if (!Mode) throw new Error("Attempted to enter an unprepared game mode");
    return createElement(Mode, props);
  };
  return { ...resource, View };
}

type Notice = { key: string; phase: "pending" | "error"; host: HTMLElement | null; retry: () => void };

type NavigationResource = Pick<ReturnType<typeof modeResource<unknown>>, "load" | "get">;

export function useModeEntry() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const mounted = useRef(true);
  const [request] = useState(() => modeRequest(pending => { if (!pending && mounted.current) setNotice(null); }));
  const lastKey = useRef<string | null>(null);
  const cancel = useCallback(() => { request.cancel(); lastKey.current = null; if (mounted.current) setNotice(null); }, [request]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.cancel(); lastKey.current = null; };
  }, [request]);
  const enter = useCallback((key: string, resource: NavigationResource, commit: () => void, onCancel?: () => void) => {
    if (lastKey.current === key) return;
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Touch interaction on Safari need not focus its button; use the open dialog instead.
    const host = active?.closest<HTMLDialogElement>("dialog[open]") ?? [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1) ?? null;
    const allowed = () => mounted.current && (!host || (host.isConnected && host.open));
    const attempt = () => {
      if (!allowed()) return;
      request.enter(resource,
        () => { lastKey.current = null; if (allowed()) commit(); },
        () => { lastKey.current = null; if (allowed()) setNotice({ key, phase: "error", host, retry: attempt }); },
        onCancel,
      );
      if (!resource.get()) {
        lastKey.current = key;
        setNotice({ key, phase: "pending", host, retry: attempt });
      }
    };
    attempt();
  }, [request]);
  return { enter, cancel, notice };
}

export function ModeEntryError({retry, dismiss, launcherExit}: {retry: () => void; dismiss: () => void; launcherExit?: boolean}) {
  return <div className="go-mode-entry-error" role="alert">
    <span>Не удалось открыть режим.</span>
    <button type="button" onClick={retry}>Повторить</button>
    <button type="button" onClick={dismiss}>Назад</button>
    {launcherExit && <ExitGameButton />}
  </div>;
}

export function ModeEntryNotice({notice, dismiss}: {notice: Notice | null; dismiss: () => void}) {
  if (notice?.phase !== "error" || typeof document === "undefined") return null;
  if (notice.host && (!notice.host.isConnected || !(notice.host instanceof HTMLDialogElement && notice.host.open))) return null;
  return createPortal(<ModeEntryError retry={notice.retry} dismiss={dismiss} launcherExit />, notice.host ?? document.body);
}

/** Runtime errors are not routine loading, and never block the whole screen. */
export class ModeBoundary extends Component<{onExit: () => void; children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <ModeEntryError retry={() => this.setState({failed: false})} dismiss={this.props.onExit} />;
  }
}
