import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { GlassButton } from './vendor/glass-button';
import { GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator } from './vendor/glass-button-group';
import { Icon } from './icons';
import { LauncherPanels, type Panel } from './panels';
import { accountName, artwork, builds, GAMES, getGame, hasAccess, launchGame, moveSelection, playedLabel, selectGame, snapshot, startLibrary, subscribe, type GameId } from './library';

type Library = ReturnType<typeof snapshot>;
const numberFormat = new Intl.NumberFormat('ru-RU');

function GameHero({ library, openProfile }: { library: Library; openProfile: () => void }) {
  const game = getGame(library.selected);
  const position = GAMES.findIndex(entry => entry.id === game.id);
  const build = builds[game.id];
  const { task, status, error } = library.games[game.id] ?? {};
  const inProgress = typeof task === 'object';
  const percent = inProgress && build ? Math.min(99, Math.floor(task.bytes * 100 / build.bytes)) : 0;
  const locked = Boolean(library.user && !hasAccess(game.id, library.user));
  let label = 'Играть';
  let icon: 'play' | 'download' | 'update' | 'signIn' | 'lock' = 'play';
  if (!build || locked) { label = locked ? 'Закрытый доступ' : 'Недоступно'; icon = 'lock'; }
  else if (!library.authReady) label = 'Проверяем профиль…';
  else if (!library.user) { label = 'Войти'; icon = 'signIn'; }
  else if (task === 'checking') label = 'Проверяем…';
  else if (inProgress) {
    label = task.verifying ? 'Проверяем файлы…' : `${status?.updateAvailable ? 'Обновляем' : 'Скачиваем'} ${percent}%`;
    icon = 'download';
  } else if (status?.updateAvailable) { label = 'Обновить'; icon = 'update'; }
  else if (!status?.installed) { label = 'Установить'; icon = 'download'; }
  const note = status?.updateAvailable ? 'Доступно обновление' :
    status?.installed ? 'Установлена' : build && !locked && library.user ? `${numberFormat.format(Math.round(build.bytes / 1048576))} МБ для установки` : '';
  const style = { '--game-accent': game.color, '--scene-position': game.position } as CSSProperties;
  const measure = (image: HTMLImageElement) => {
    // The transparent controls need to pick up the freshly decoded artwork,
    // including when a different game swaps in without changing their size.
    image.closest('.game-hero')?.querySelectorAll('[data-glass-host]').forEach(control => control.dispatchEvent(new Event('glass-measure')));
  };
  return <section className="game-hero" aria-labelledby="feature-title" style={style} data-game={game.id}>
    <div className="hero-art" aria-hidden="true">
      <img key={game.id} src={artwork(game.id, true)} alt="" decoding="async" fetchPriority="high" onLoad={event => measure(event.currentTarget)} />
      <div className="hero-shade" />
    </div>
    <div className="hero-content" key={game.id}>
      <span className="hero-genre">{game.genre}</span>
      <h1 id="feature-title">{game.name}</h1>
      <p className="hero-description">{game.description}</p>
      <div className="hero-actions">
        <GlassButton id="play" className="hero-play" material="clear" size="lg" tint={.12} iconPosition="start" icon={<Icon name={icon} />}
          disabled={!build || locked || !library.authReady || Boolean(task)}
          onClick={() => library.user ? launchGame(game.id) : openProfile()}
        >{label}</GlassButton>
        <div className="hero-meta">
          {build && <span title={`Сборка ${build.release}`}>v{build.version}</span>}
          {library.user && (library.playtime[game.id] ?? 0) > 0 && <span className="hero-time"><Icon name="clock" />{playedLabel(library.playtime[game.id])}</span>}
        </div>
      </div>
      <div className="hero-status" aria-live="polite">
        {inProgress ? <progress max={100} value={percent} aria-label={task.verifying ? 'Проверка файлов' : 'Скачивание игры'} /> :
          error ? <p className="install-error">{error}</p> : note ? <p>{note}</p> : null}
      </div>
    </div>
    <div className="hero-navigation">
      <GlassButtonGroup aria-label="Выбор игры" material="clear" size="lg" tint={.12}>
        <GlassButtonGroupItem id="prev" aria-label="Предыдущая игра" disabled={position === 0} onClick={() => moveSelection(-1)}><Icon name="left" /></GlassButtonGroupItem>
        <GlassButtonGroupSeparator />
        <GlassButtonGroupItem id="next" aria-label="Следующая игра" disabled={position === GAMES.length - 1} onClick={() => moveSelection(1)}><Icon name="right" /></GlassButtonGroupItem>
      </GlassButtonGroup>
    </div>
  </section>;
}

function GameGallery({ library, choose }: { library: Library; choose: (id: GameId) => void }) {
  const last = library.last;
  const lastStatus = last ? library.games[last]?.status : undefined;
  const canResume = last && lastStatus?.installed && hasAccess(last, library.user);
  return <section className="gallery" aria-labelledby="gallery-title">
    <header className="gallery-heading">
      <h2 id="gallery-title">Библиотека</h2>
      {canResume && <GlassButton className="continue-button" material="clear" size="md" tint={.13} icon={<Icon name="right" />}
        disabled={Boolean(library.games[last]?.task)} onClick={() => { choose(last); return launchGame(last); }}>
        {lastStatus.updateAvailable ? 'Обновить' : 'Продолжить'} · {getGame(last).name}
      </GlassButton>}
    </header>
    <ul className="game-grid">
      {GAMES.map(game => {
        const active = game.id === library.selected;
        const state = library.games[game.id]?.status;
        return <li key={game.id} style={{ '--game-accent': game.color } as CSSProperties}>
          <button type="button" className="game-choice" data-game={game.id} aria-pressed={active} onClick={() => choose(game.id)}>
            <img className="game-cover" src={artwork(game.id)} width={500} height={500} loading="lazy" decoding="async" alt="" />
            <span className="game-caption"><strong>{game.name}</strong><span>{state?.updateAvailable ? 'Есть обновление' : game.genre}</span></span>
            {active && <span className="selected-mark" aria-hidden="true" />}
          </button>
        </li>;
      })}
    </ul>
  </section>;
}

function App() {
  const library = useSyncExternalStore(subscribe, snapshot);
  const [panel, setPanel] = useState<Panel | null>(null);
  const panelRef = useRef<Panel | null>(null);
  const gamepadFrame = useRef(0);
  const choose = (id: GameId) => {
    selectGame(id);
    if (matchMedia('(max-width: 720px)').matches) {
      document.querySelector('.game-hero')?.scrollIntoView({ block: 'start', behavior: library.preferences.anim ? 'smooth' : 'instant' });
    }
  };
  const open = (next: Panel) => { panelRef.current = next; setPanel(next); };
  const close = () => { panelRef.current = null; setPanel(null); };
  const primary = () => {
    if (snapshot().user) void launchGame(snapshot().selected);
    else open('profile');
  };
  const profileName = accountName(library.user);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (panelRef.current || event.altKey || event.ctrlKey || event.metaKey || !(event.target instanceof Element) ||
          event.target.closest('input, textarea, select, [role="toolbar"]')) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        moveSelection(event.key === 'ArrowLeft' ? -1 : 1);
      } else if (event.key === 'Enter' && !event.repeat && !event.target.closest('button, a')) primary();
    }
    let lastDirection = 0;
    let repeatAt = 0;
    let pressedA = false;
    let pressedB = false;
    function poll(timestamp: number) {
      const pad = navigator.getGamepads().find(Boolean);
      gamepadFrame.current = 0;
      if (!pad) return;
      const left = pad.buttons[14]?.pressed || pad.buttons[4]?.pressed || (pad.axes[0] ?? 0) < -.6;
      const right = pad.buttons[15]?.pressed || pad.buttons[5]?.pressed || (pad.axes[0] ?? 0) > .6;
      const direction = Number(right) - Number(left);
      if (direction && !panelRef.current && (direction !== lastDirection || timestamp > repeatAt)) {
        moveSelection(direction);
        repeatAt = timestamp + (direction === lastDirection ? 195 : 380);
      }
      lastDirection = direction;
      if (pad.buttons[0]?.pressed && !pressedA && !panelRef.current) primary();
      if (pad.buttons[1]?.pressed && !pressedB && panelRef.current) close();
      pressedA = Boolean(pad.buttons[0]?.pressed);
      pressedB = Boolean(pad.buttons[1]?.pressed);
      gamepadFrame.current = requestAnimationFrame(poll);
    }
    function connect() { if (!gamepadFrame.current) gamepadFrame.current = requestAnimationFrame(poll); }
    addEventListener('keydown', keydown);
    addEventListener('gamepadconnected', connect);
    if (navigator.getGamepads?.().some(Boolean)) connect();
    return () => {
      removeEventListener('keydown', keydown);
      removeEventListener('gamepadconnected', connect);
      cancelAnimationFrame(gamepadFrame.current);
    };
  }, []);

  return <div className="launcher" data-motion={library.preferences.anim ? 'on' : 'off'} data-glow={library.preferences.glow ? 'on' : 'off'}>
    <header className="launcher-top">
      <div className="brand" aria-label="BLUE Launcher"><Icon name="blue"/><span>BLUE<span className="brand-secondary">Launcher</span></span></div>
      <div className="launcher-tools" aria-label="Аккаунт и настройки">
        <GlassButton id="bAura" size="lg" material="clear" tint={.12} className="aura-button" aria-label={`Баланс AURA: ${numberFormat.format(library.aura)}`}
          iconPosition="start" icon={<img src="aura-icon.svg" alt="" className="aura-glyph" />} onClick={() => open(library.user ? 'aura' : 'profile')}>
          <span id="aura-total">{numberFormat.format(library.aura)}</span>
        </GlassButton>
        <GlassButton id="bSet" size="lg" material="clear" tint={.12} className="w-12 !px-0" aria-label="Настройки" title="Настройки" icon={<Icon name="settings" />} onClick={() => open('settings')} />
        <GlassButton id="bAcc" size="lg" material="clear" tint={.12} className="w-12 !px-0" aria-label={profileName ? `Профиль ${profileName}` : 'Профиль'} title={profileName || 'Профиль'} icon={<Icon name="profile" />} onClick={() => open('profile')} />
      </div>
    </header>
    <main className="launcher-main" id="main">
      <GameHero library={library} openProfile={() => open('profile')} />
      <GameGallery library={library} choose={choose} />
    </main>
    {panel && <LauncherPanels key={panel} panel={panel} library={library} close={close} />}
  </div>;
}

startLibrary();
createRoot(document.getElementById('root')!).render(<App />);
