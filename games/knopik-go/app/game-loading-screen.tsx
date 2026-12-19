"use client";

import { useSyncExternalStore } from "react";
import { earlyPlayRequested, earlyPlayServerSnapshot, requestEarlyPlay, subscribeEarlyPlay } from "./game-start-intent";
import { GoMenuLayout } from "./game-launch";
import { ExitGameButton } from "./game-settings-access";

export function GameLoadingScreen({ starting = false }: { starting?: boolean }) {
  const requested = useSyncExternalStore(subscribeEarlyPlay, earlyPlayRequested, earlyPlayServerSnapshot);
  const playRequested = starting || requested;
  return <GoMenuLayout busy>
    <nav aria-label="Главное меню" className="departure-modes">
      <button className="go-menu-play loading-quick-play" type="button" disabled={playRequested} onClick={requestEarlyPlay}>
        <span className="departure-main-copy"><small>Сюжетная кампания</small><strong>{playRequested ? "Запускаем…" : "Играть"}</strong></span>
        <span className="departure-next" aria-hidden="true">→</span>
      </button>
    </nav>
    <p className="departure-record" role="status">Загружаем ваш прогресс…</p>
    <div className="departure-tools"><ExitGameButton /></div>
  </GoMenuLayout>;
}
