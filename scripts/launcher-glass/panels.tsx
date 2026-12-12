import { useEffect, useRef, useState, type FormEvent } from 'react';
import { GlassButton } from './vendor/glass-button';
import { Icon } from './icons';
import { accountName, GAMES, playedLabel, setPreference, signIn, signOut, type snapshot } from './library';

type Library = ReturnType<typeof snapshot>;
export type Panel = 'settings' | 'profile' | 'aura';
const amountFormat = new Intl.NumberFormat('ru-RU');

export function LauncherPanels({ panel, close, library }: { panel: Panel; close: () => void; library: Library }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLElement | null>(null);
  const wallet = panel === 'aura';
  const title = panel === 'settings' ? 'Настройки' : panel === 'profile' ? 'Профиль' : 'Кошелёк AURA';

  useEffect(() => {
    const node = dialog.current!;
    button.current = document.activeElement as HTMLElement | null;
    node.showModal();
    // Native dialogs trap focus and restore it again after Escape or dismissal.
    if (panel === 'profile' && !library.user) node.querySelector<HTMLInputElement>('#login')?.focus();
    return () => {
      node.close();
      button.current?.focus({ preventScroll: true });
    };
  }, []);

  return <dialog
    ref={dialog}
    id={wallet ? 'aura-dialog' : 'launcher-panel'}
    className={wallet ? 'aura-dialog' : 'utility-dialog'}
    aria-labelledby="panel-title"
    onCancel={event => { event.preventDefault(); close(); }}
    onClick={event => { if (!wallet && event.target === event.currentTarget) close(); }}
  >
    {wallet ? <AuraWallet close={close} balance={library.aura} motion={library.preferences.anim} /> : <div className="utility-content">
      <header className="utility-heading">
        <h2 id="panel-title">{title}</h2>
        <GlassButton size="lg" tint={.13} className="w-12 !px-0" aria-label="Закрыть" icon={<Icon name="close" />} onClick={close} />
      </header>
      {panel === 'settings' ? <Settings preferences={library.preferences} /> : <Profile library={library} close={close} />}
    </div>}
  </dialog>;
}

function Settings({ preferences }: { preferences: Library['preferences'] }) {
  const music = window.BlueMusic;
  const [volume, setVolume] = useState(music?.volume ?? 18);
  const [message, setMessage] = useState(music?.message ?? '');
  useEffect(() => {
    const refresh = () => setMessage(music?.message ?? '');
    addEventListener('blue:music', refresh);
    return () => removeEventListener('blue:music', refresh);
  }, [music]);
  const toggles = [
    ['anim', 'Анимации'], ['glow', 'Цветное свечение'], ['snd', 'Звуки интерфейса'], ['music', 'Фоновая музыка'],
  ] as const;
  return <section className="preferences" aria-label="Настройки лаунчера">
    {toggles.map(([key, title]) => <label className="setting-row" key={key}>
      <span>{title}</span>
      <input type="checkbox" role="switch" className="setting-switch" checked={preferences[key]} onChange={event => setPreference(key, event.currentTarget.checked)} />
    </label>)}
    <div className="volume-row">
      <label htmlFor="music-volume">Громкость музыки</label><output htmlFor="music-volume">{volume}%</output>
      <input id="music-volume" type="range" min="0" max="100" value={volume} disabled={!preferences.music} onChange={event => {
        const value = Number(event.currentTarget.value);
        setVolume(value);
        music?.setVolume(value);
      }} />
    </div>
    <p className="panel-feedback" role="status">{preferences.music ? message : ''}</p>
  </section>;
}

function Membership() {
  return <section className="membership" aria-label="BLUE PASS">
    <img src="assets/library/blue-pass.png" width="64" height="64" alt="" decoding="async" />
    <div><h3>BLUE PASS</h3><span className="pass-status">Активирован</span></div>
  </section>;
}

function Profile({ library, close }: { library: Library; close: () => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const name = accountName(library.user);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      await signIn(String(values.get('username')), String(values.get('password')));
      close();
    } catch (reason) { setError((reason as Error).message); }
    finally { setPending(false); }
  }
  async function logout() {
    if (pending) return;
    setPending(true);
    setError('');
    try { await signOut(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setPending(false); }
  }
  return <div className="profile-content">
    {library.user ? <>
      <div className="profile-identity">
        {name.toLowerCase() === 'proclick' ? <img src="assets/library/proclick.jpg" width="56" height="56" alt="" /> : <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>}
        <strong>{name}</strong>
      </div>
      <Membership />
      <section className="playtime" aria-labelledby="playtime-title">
        <h3 id="playtime-title">Наигранное время</h3>
        <dl>{GAMES.map(game => <div key={game.id}><dt>{game.name}</dt><dd>{playedLabel(library.playtime[game.id])}</dd></div>)}</dl>
      </section>
      <GlassButton type="button" size="lg" tint={.13} onClick={logout} disabled={pending}>{pending ? 'Выходим…' : 'Выйти из аккаунта'}</GlassButton>
    </> : <>
      <form className="login-form" onSubmit={submit}>
        <label>Логин<input id="login" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} required /></label>
        <label>Пароль<input name="password" type="password" autoComplete="current-password" required /></label>
        <GlassButton type="submit" size="lg" tint={.13} disabled={pending} icon={<Icon name="signIn" />}>{pending ? 'Входим…' : 'Войти'}</GlassButton>
      </form>
      <Membership />
    </>}
    <p className="panel-feedback" role="status">{error}</p>
  </div>;
}

function AuraWallet({ close, balance, motion }: { close: () => void; balance: number; motion: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data?.type === 'blue-aura-ready') setReady(true);
    };
    addEventListener('message', receive);
    const timeout = setTimeout(() => setReady(true), 3500);
    return () => { clearTimeout(timeout); removeEventListener('message', receive); };
  }, []);
  return <>
    <h2 id="panel-title" className="sr-only">Кошелёк AURA</h2>
    <div className={`aura-world${ready ? ' is-live' : ''}${motion ? '' : ' is-still'}`}>
      <iframe ref={frame} title="Интерактивная AURA" src="frog-orb.html?mode=wallet" />
    </div>
    <div className="aura-actions"><GlassButton size="lg" tint={.12} className="w-12 !px-0" aria-label="Закрыть" icon={<Icon name="close" />} onClick={close} /></div>
    <div className="aura-readout" aria-live="polite"><span>AURA</span><strong id="aura-menu-total">{amountFormat.format(balance)}</strong></div>
  </>;
}
