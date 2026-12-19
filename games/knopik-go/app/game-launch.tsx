"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { GAME_VERSION } from "./game-release";
import { GAME_PRESENTATION } from "./release-presentation";
import { retryOfflinePack, useOfflinePack } from "./offline-support";
import { installSnapshot, installServerSnapshot, requestGameInstall, subscribeInstall } from "./game-install";
import { ExitGameButton } from "./game-settings-access";
import { PixelLogo } from "./pixel-artwork";

// Only the title menu has a landscape illustration. Announcements and archived
// editions keep their original, versioned covers; unknown editions use theirs.
const menuScenes: Partial<Record<string, { src: string; alt: string }>> = {
  "terminal-080": { src: "/ui/departure-platform.svg", alt: "Кнопик на платформе у вечерней электрички." },
};

type LaunchProps = {
  onPlay: () => void; onRun: () => void; onCoop: () => void; onSettings: () => void;
  progress?: { completed: number; started: boolean; best: number };
};

function RouteGlyph({ kind }: { kind: "run" | "coop" }) {
  const shape = {
    run:"M3 5h12l-2 3H3Zm-2 6h9l-2 3H1Zm1 6h5l-2 3H2Zm13-5 5-7h4l-6 8 3 2-4 5h-4l3-4-4-2-4 6H5l6-9Z",
    coop:"M3 3h6v6H3Zm12 0h6v6h-6ZM1 12h10v8H8v-4H4v4H1Zm12 0h10v8h-3v-4h-4v4h-3Z",
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" shapeRendering="crispEdges"><path fill="currentColor" fillRule="evenodd" d={shape[kind]} /></svg>;
}

export function GoMenuLayout({ children, busy }: { children: ReactNode; busy?: boolean }) {
  const scene = menuScenes[GAME_PRESENTATION.id];
  return <main className="pixel-game go-main-menu go-departure" aria-busy={busy}>
    <div className="departure-shell">
      <header className="departure-mast">
        <h1 aria-label="Knopik GO"><PixelLogo /></h1>
        <span className="departure-version">Версия {GAME_VERSION}</span>
      </header>
      <div className="departure-grid">
        <figure className="departure-scene">
          {/* Native pixel art; a fixed view, not an active game canvas or a second animation loop. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={(process.env.NEXT_PUBLIC_BASE_PATH ?? "") + (scene?.src ?? GAME_PRESENTATION.artwork)} width={scene ? 336 : 1080} height={scene ? 196 : 1080} fetchPriority="high" alt={scene?.alt ?? GAME_PRESENTATION.alt} />
        </figure>
        <section className="departure-board" aria-label="Меню игры">{children}</section>
      </div>
    </div>
  </main>;
}

export function GameLaunch({ onPlay, onRun, onCoop, onSettings, progress }: LaunchProps) {
  const [instructions, setInstructions] = useState(false);
  const { state, bytes, totalBytes } = useOfflinePack();
  const install = useSyncExternalStore(subscribeInstall, installSnapshot, installServerSnapshot);
  const standalone = process.env.NEXT_PUBLIC_BLUE_LAUNCHER !== "true";
  return <GoMenuLayout>
    <nav aria-label="Главное меню" className="departure-modes">
      <button type="button" className="go-menu-play" onClick={onPlay}>
        <span className="departure-main-copy"><small>{progress && progress.completed > 0 ? <>Кампания · <span className="departure-completed">Пройдено уровней: {progress.completed}</span></> : "Сюжетная кампания"}</small><strong>{progress?.started ? "Продолжить" : "Играть"}</strong></span>
        <span className="departure-next" aria-hidden="true">→</span>
      </button>
      <button type="button" className="departure-mode" onClick={onRun}>
        <span className="departure-icon"><RouteGlyph kind="run" /></span><span className="departure-mode-copy"><b>RUN</b><small>{progress && progress.best > 0 ? "Рекорд: " + Math.floor(progress.best) + " м" : "Забег по районам"}</small></span><i aria-hidden="true">›</i>
      </button>
      <button type="button" className="departure-mode" onClick={onCoop}>
        <span className="departure-icon"><RouteGlyph kind="coop" /></span><span className="departure-mode-copy"><b>Играть вдвоём</b><small>Комната для двух игроков</small></span><i aria-hidden="true">›</i>
      </button>
    </nav>
    <div className="departure-tools">
      <button type="button" onClick={onSettings}>Настройки</button><ExitGameButton />
      {standalone && !install.installed && <button type="button" onClick={async () => setInstructions(await requestGameInstall() === "manual")}>Установить игру</button>}
    </div>
    {instructions && <p className="departure-record" role="status">Откройте меню браузера и выберите «На экран Домой» или «Установить приложение».</p>}
    {standalone && state === "downloading" && <progress aria-label="Загрузка офлайн-пакета" max={totalBytes || 1} value={bytes} />}
    {standalone && state === "error" && <button className="departure-retry" type="button" onClick={retryOfflinePack}>Повторить загрузку</button>}
  </GoMenuLayout>;
}
