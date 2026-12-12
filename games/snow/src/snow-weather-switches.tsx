import type { SnowWeather } from './snow-atmosphere';

type Props = SnowWeather & {
  onToggleNight: () => void;
  onToggleBlizzard: () => void;
};

export function SnowWeatherSwitches({night,blizzard,onToggleNight,onToggleBlizzard}:Props) {
  return <>
    <button className="adventure-pause snow-weather-toggle" data-snow-toggle="" type="button"
      aria-label="Ночь" aria-pressed={night} title={night?'Включить день':'Включить ночь'} onClick={onToggleNight}>
      <svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
        {night?<><path fill="#283448" d="M12 3h10v4h-5v7h4v4h8v6h-4v4H11v-4H6V10h3V6h3Z"/><path fill="#ffefb9" d="M12 7h6v3h-4v7h4v4h8v4H12v-3H9V12h3Z"/><path fill="#ffffec" d="M24 7h3v3h-3Zm-3 5h3v3h-3Z"/></>
          :<><path fill="#453854" d="M13 1h6v5h5v3h6v6h-4v4h4v6h-6v3h-5v3h-6v-4H8v-3H2v-6h5v-4H2V8h6V5h5Z"/><path fill="#f3b760" d="M14 4h4v4h-4Zm10 5h4v4h-4Zm0 12h4v4h-4ZM14 26h4v3h-4ZM4 20h4v4H4ZM4 9h4v4H4Z"/><path fill="#fff0b0" d="M11 9h10v3h3v9h-3v3H11v-3H8v-9h3Z"/><path fill="#fff9d8" d="M12 11h7v3h-7Zm-2 3h3v5h-3Z"/></>}
      </svg>
    </button>
    <button className="adventure-pause snow-weather-toggle" data-snow-toggle="" type="button"
      aria-label="Метель" aria-pressed={blizzard} title={blizzard?'Включить тихий снегопад':'Включить метель'} onClick={onToggleBlizzard}>
      <svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
        {blizzard?<><path fill="#283448" d="M8 4h23v7H8Zm-7 9h23v7H1Zm4 9h22v7H5Z"/><path fill="#ecf8f6" d="M10 6h19v3H10ZM3 15h19v3H3Zm4 9h18v3H7Z"/><path fill="#b4d7e3" d="M4 6h3v3H4Zm22 9h4v3h-4Zm2 9h3v3h-3Z"/></>
          :<><path fill="#283448" d="M12 2h8v7h5v4h5v7h-5v4h-5v7h-8v-7H7v-4H2v-7h5V9h5Z"/><path fill="#eff9ef" d="M15 4h3v9h3V9h3v5h4v4h-4v5h-3v-4h-3v9h-3v-9h-3v4H9v-5H5v-4h4V9h3v4h3Z"/><path fill="#b7d7e6" d="M15 14h3v4h-3Z"/></>}
      </svg>
    </button>
  </>;
}
