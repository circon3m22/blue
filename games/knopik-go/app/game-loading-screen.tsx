"use client";

import { useSyncExternalStore } from "react";
import { earlyPlayRequested, earlyPlayServerSnapshot, requestEarlyPlay, subscribeEarlyPlay } from "./game-start-intent";
import { CampaignPlay, GoMenuLayout } from "./game-launch";
import { ExitGameButton } from "./game-settings-access";

export function GameLoadingScreen({ starting = false }: { starting?: boolean }) {
  const requested = useSyncExternalStore(subscribeEarlyPlay, earlyPlayRequested, earlyPlayServerSnapshot);
  const playRequested = starting || requested;
  return <GoMenuLayout busy>
    <nav aria-label="Главное меню" className="departure-modes">
      <CampaignPlay loading pending={playRequested} onClick={requestEarlyPlay} />
    </nav>
    <p className="departure-bootstrap-status" role="status">Загружаем ваш прогресс…</p>
    <div className="departure-tools"><ExitGameButton /></div>
  </GoMenuLayout>;
}
