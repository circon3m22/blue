"use client";

const launcherBuild = process.env.NEXT_PUBLIC_BLUE_LAUNCHER === "true";

export function ExitGameButton({ className = "" }: { className?: string }) {
  if (!launcherBuild) return null;
  const exit = () => {
    const home = (window as Window & { BLUE_PLATFORM_HOME?: string }).BLUE_PLATFORM_HOME;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "/blue/games/knopik-tap";
    window.location.assign(home ?? base.replace(/\/games\/knopik-tap\/?$/, "") + "/");
  };
  return <button type="button" className={`exit-game-button ${className}`.trim()} onClick={exit}>В лаунчер</button>;
}
