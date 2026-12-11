"use client";

import { useSyncExternalStore } from "react";
import { earlyPlayRequested, earlyPlayServerSnapshot, requestEarlyPlay, subscribeEarlyPlay } from "./game-start-intent";
import { GoMenuLayout } from "./game-launch";
import { ExitGameButton } from "./game-settings-access";

export function GameLoadingScreen({ starting = false }: { starting?: boolean }) {
  const requested = useSyncExternalStore(subscribeEarlyPlay, earlyPlayRequested, earlyPlayServerSnapshot);
  const playRequested = starting || requested;
  return <GoMenuLayout busy>
    <nav aria-label="Главное меню">
      <button className="go-menu-play loading-quick-play" type="button" disabled={playRequested} onClick={requestEarlyPlay}>
        {playRequested ? "Запускаем…" : "Играть"}<span aria-hidden="true">▶</span>
      </button>
      <ExitGameButton />
    </nav>
    <p role="status">Загружаем ваш прогресс…</p>
  </GoMenuLayout>;
}
