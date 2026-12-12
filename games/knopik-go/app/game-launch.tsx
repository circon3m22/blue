"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { GAME_VERSION } from "./game-release";
import { retryOfflinePack, useOfflinePack } from "./offline-support";
import { installSnapshot, installServerSnapshot, requestGameInstall, subscribeInstall } from "./game-install";
import { ExitGameButton } from "./game-settings-access";
import { ReleasePoster } from "./release-poster";
import { PixelLogo } from "./pixel-artwork";

type LaunchProps = { onPlay: () => void; onCoop: () => void; onSettings: () => void };

export function GoMenuLayout({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return <main className="pixel-game go-main-menu" aria-busy={busy}>
    <section className="go-menu-panel" aria-labelledby="go-menu-title">
      <h1 id="go-menu-title" aria-label="Knopik GO"><PixelLogo /></h1>
      {children}
      <small>Версия {GAME_VERSION}</small>
    </section>
    <div className="go-menu-illustration" aria-hidden="true"><ReleasePoster /></div>
  </main>;
}

export function GameLaunch({ onPlay, onCoop, onSettings }: LaunchProps) {
  const [instructions, setInstructions] = useState(false);
  const { state, bytes, totalBytes } = useOfflinePack();
  const install = useSyncExternalStore(subscribeInstall, installSnapshot, installServerSnapshot);
  const standalone = process.env.NEXT_PUBLIC_BLUE_LAUNCHER !== "true";
  return <GoMenuLayout>
      <nav aria-label="Главное меню">
        <button type="button" className="go-menu-play" onClick={onPlay}>Играть <span aria-hidden="true">▶</span></button>
        <button type="button" onClick={onCoop}>Играть вдвоём</button>
        <button type="button" onClick={onSettings}>Настройки</button>
        <ExitGameButton />
        {standalone && !install.installed && <button type="button" onClick={async () => setInstructions(await requestGameInstall() === "manual")}>Установить игру</button>}
      </nav>
      {instructions && <p role="status">Откройте меню браузера и выберите «На экран Домой» или «Установить приложение».</p>}
      {standalone && state === "downloading" && <progress aria-label="Загрузка офлайн-пакета" max={totalBytes || 1} value={bytes} />}
      {standalone && state === "error" && <button className="go-menu-retry" type="button" onClick={retryOfflinePack}>Повторить загрузку</button>}
  </GoMenuLayout>;
}
