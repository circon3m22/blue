"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { GAME_VERSION } from "./game-release";
import { GAME_PRESENTATION } from "./release-presentation";
import { retryOfflinePack, useOfflinePack } from "./offline-support";
import { installSnapshot, installServerSnapshot, requestGameInstall, subscribeInstall } from "./game-install";
import { ModeEntryError } from "./mode-entry";
import { ExitGameButton } from "./game-settings-access";
import { PixelLogo } from "./pixel-artwork";

// Reserve the title scene for this presentation. Announcement art stays unchanged.
const menuScenes: Partial<Record<string, { src: string; alt: string; width: number; height: number }>> = {
  "terminal-080": { src: "/ui/home-departure.webp", alt: "Кнопик у двери квартиры, за которой вечерний город.", width: 640, height: 560 },
};

type LaunchProps = {
  onPlay: () => void; onRun: () => void; onCoop: () => void; onSettings: () => void;
  progress?: { completed: number; started: boolean; best: number };
  pending?: string;
  error?: { retry: () => void; dismiss: () => void };
};

function RouteGlyph({ kind }: { kind: "play" | "run" | "coop" }) {
  const shape = {
    play: "M5 2h3v2h3v2h3v2h3v2h3v4h-3v2h-3v2h-3v2H8v2H5Z",
    run: "M2 5h8v2H2ZM0 9h6v2H0ZM9 8h3v2h3v2h4V9h3v10H3v-4h3v-3h3Z",
    coop: "M5 3h5v2h2v6h-2v2H5v-2H3V5h2ZM3 15h9v2h2v4H1v-4h2ZM15 6h5v2h2v5h-2v2h-5v-2h-1V8h1Zm1 11h6v1h2v3h-8Z",
  };
  return <svg className="departure-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
    <path fill="currentColor" d={shape[kind]} />
    {kind === "run" && <path fill="#18344a" d="M3 16h19v1H3Zm7-5h2v2h-2Zm3 1h2v2h-2Z" />}
  </svg>;
}

export function GoMenuLayout({ children, busy }: { children: ReactNode; busy?: boolean }) {
  const scene = menuScenes[GAME_PRESENTATION.id];
  return <main className="pixel-game go-main-menu go-departure" aria-busy={busy}>
    <figure className="departure-scene" data-home-scene={scene ? "" : undefined}>
      {/* A static title scene: no duplicate game canvas or animation loop. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={(process.env.NEXT_PUBLIC_BASE_PATH ?? "") + (scene?.src ?? GAME_PRESENTATION.artwork)} width={scene?.width ?? 1080} height={scene?.height ?? 1080} fetchPriority="high" alt={scene?.alt ?? GAME_PRESENTATION.alt} />
    </figure>
    <div className="departure-shell">
      <header className="departure-mast"><h1 aria-label="Knopik GO"><PixelLogo /></h1></header>
      <section className="departure-board" aria-label="Меню игры">{children}</section>
      <small className="departure-version">Версия {GAME_VERSION}</small>
    </div>
  </main>;
}

export function CampaignPlay({ started, completed, pending, loading, onClick }: { started?: boolean; completed?: number; pending?: boolean; loading?: boolean; onClick: () => void }) {
  const label = pending ? "Запускаем…" : started ? "Продолжить" : "Играть";
  return <button type="button" className={loading ? "go-menu-play loading-quick-play" : "go-menu-play"}
    disabled={pending} onClick={onClick} aria-labelledby="go-campaign-label"
    aria-describedby={completed ? "go-campaign-kind go-campaign-progress" : "go-campaign-kind"}>
    <RouteGlyph kind="play" />
    <span className="departure-mode-copy">
      <strong id="go-campaign-label">{label}</strong>
      <small id="go-campaign-kind">Сюжетная кампания</small>
      {!!completed && <small id="go-campaign-progress">Пройдено уровней: {completed}</small>}
    </span>
  </button>;
}

export function GameLaunch({ onPlay, onRun, onCoop, onSettings, progress, pending, error }: LaunchProps) {
  const [instructions, setInstructions] = useState(false);
  const { state, bytes, totalBytes } = useOfflinePack();
  const install = useSyncExternalStore(subscribeInstall, installSnapshot, installServerSnapshot);
  const standalone = process.env.NEXT_PUBLIC_BLUE_LAUNCHER !== "true";
  return <GoMenuLayout>
    <nav aria-label="Главное меню" className="departure-modes">
      <CampaignPlay started={progress?.started} completed={progress?.completed} onClick={onPlay} pending={pending === "play"} />
      <button type="button" className="departure-mode" onClick={onRun} disabled={pending === "run"}>
        <RouteGlyph kind="run" />
        <span className="departure-mode-copy">
          <b>RUN</b>
          <small>{pending === "run" ? "Запускаем…" : progress && progress.best > 0 ? <>Рекорд: <span className="departure-distance">{Math.floor(progress.best)} м</span></> : "Забег на рекорд"}</small>
        </span>
      </button>
      <button type="button" className="departure-mode" onClick={onCoop} disabled={pending === "coop"}>
        <RouteGlyph kind="coop" />
        <span className="departure-mode-copy">
          <b>Играть вдвоём</b>
          <small>{pending === "coop" ? "Подключаем…" : "По сети с другом"}</small>
        </span>
      </button>
    </nav>
    <div className="departure-tools">
      <button type="button" onClick={onSettings}>
        <svg viewBox="0 0 24 24" aria-hidden="true" shapeRendering="crispEdges">
          <path fill="currentColor" fillRule="evenodd" d="M9 1h6v3h5v5h3v6h-3v5h-5v3H9v-3H4v-5H1V9h3V4h5ZM9 8v2H8v4h1v2h6v-2h1v-4h-1V8Z" />
        </svg>
        Настройки
      </button>
      <ExitGameButton />
      {standalone && !install.installed && <button type="button" onClick={async () => setInstructions(await requestGameInstall() === "manual")}>Установить игру</button>}
    </div>
    {error && <ModeEntryError retry={error.retry} dismiss={error.dismiss} />}
    {instructions && <p className="departure-record" role="status">Откройте меню браузера и выберите «На экран Домой» или «Установить приложение».</p>}
    {standalone && state === "downloading" && <progress aria-label="Загрузка офлайн-пакета" max={totalBytes || 1} value={bytes} />}
    {standalone && state === "error" && <button className="departure-retry" type="button" onClick={retryOfflinePack}>Повторить загрузку</button>}
  </GoMenuLayout>;
}
