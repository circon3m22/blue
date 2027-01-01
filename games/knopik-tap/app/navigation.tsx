"use client";
import { memo, useCallback, useLayoutEffect, useRef } from "react";
import { GlassTabBar } from "../components/liquid-glass/glass-tab-bar";

const tabs = [
  ["home","Кнопик","M5 16Q12 4 19 16Q21 22 12 19Q3 22 5 16ZM4 9v1M9 4v2M15 4v2M20 9v1"],
  ["games","Игры","M8 6H16Q20 6 21 15T15 16H9Q2 23 3 15T8 6ZM6 11H10M8 9V13M15 12H15.1M18 10H18.1"],
  ["shop","Магазин","M5 8H19L21 21H3ZM9 10V6A3 3 0 0 1 15 6V10"],
  ["cases","Кейсы","M3 8L12 3L21 8V17L12 22L3 17ZM3 8L12 13L21 8M12 13V22M8 5.3L17 10.3"],
  ["settings","Настройки","M3 7H8M13 7H21M3 17H12M17 17H21M8 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0M12 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0"],
] as const;
export type Screen = typeof tabs[number][0];
const items = tabs.map(([value,label,d]) => ({
  value,label,icon:<svg viewBox="0 0 24 24"><path d={d}/></svg>
}));

// Keep all live game data outside the glass renderer. Selecting an active
// tab also returns from a game, an open case or the admin view.
export function Navigation({screen, select}: {
  screen: Screen; select: (next: Screen) => void;
}) {
  const latest = useRef(select);
  useLayoutEffect(() => { latest.current = select; }, [select]);
  const dispatch = useCallback((next: Screen) => latest.current(next), []);
  return <Dock screen={screen} select={dispatch}/>;
}

const Dock = memo(function Dock({screen, select}: {
  screen: Screen; select: (next: Screen) => void;
}) {
  return <nav className="glass-dock" aria-label="Разделы"
    onClickCapture={event => {
      const tab = (event.target as Element).closest('[role=tab]');
      if (tab?.getAttribute("aria-selected") === "true") select(screen);
    }}>
    <GlassTabBar aria-label="Разделы игры" value={screen} items={items}
      onValueChange={select} surface="liquid" tint={0.85} style={{width:"100%"}} />
  </nav>;
});
