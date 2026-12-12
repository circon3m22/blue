export const GAMES = [
  { id: 'knopik-go', name: 'Knopik GO', genre: 'Приключение', color: '#67ccda', position: '65% 72%', description: 'Исследуй город и подземелья, открывай оружие и играй вдвоём онлайн. Дома можно запустить тапалку и мини-игры на компьютере Кнопика.' },
  { id: 'knopik-tap', name: 'Knopik Tap', genre: 'Кликер', color: '#6ec4ff', position: '68% 52%', description: 'Нажимай на Кнопика или удерживай кнопку, чтобы зарядить ультратап. Переводи монеты в сейф, выполняй задания и открывай мини-игры.' },
  { id: 'irbis-game', name: 'Irbis Game', genre: 'Аркада на точность', color: '#ffd788', position: '31% 61%', description: 'Проведи курсор или палец до финиша мимо стен и движущихся препятствий. Выбери уровень в LITE, пройди кампанию BASE или проверь себя в HARD.' },
  { id: 'ottisk', name: 'Оттиск', genre: 'Головоломка', color: '#c4e3ba', position: '69% 49%', description: 'Проведи живую каплю через печатный станок. Меняй её размер, управляй противовесами и роликами, освобождай других капель и доведи их до края листа.' },
  { id: 'blue-game', name: 'Blue Game', genre: 'Экшен с видом сверху', color: '#b5db95', position: '70% 58%', description: 'Пройди десять арен, используй укрытия и взрывай бочки. Открой дробовик и гранатомёт по ходу кампании и загляни в Дом между вылазками.' },
] as const;

export type GameId = typeof GAMES[number]['id'];
export const getGame = (id: GameId) => GAMES.find(game => game.id === id)!;
export const artwork = (id: GameId, wallpaper = false) => `assets/library/${id}${wallpaper ? '-wallpaper' : ''}.png`;
const isGameId = (id: unknown): id is GameId => GAMES.some(game => game.id === id);

type Account = { id: string; email?: string; user_metadata?: { username?: string } };
type Session = { user: Account } | null;
type Build = { version: string; release: string; bytes: number; allowedUsers?: string[] };
type InstallStatus = { installed: boolean; release: string | null; updateAvailable: boolean };
type InstallTask = { bytes: number; verifying: boolean } | 'checking';
type Preferences = { anim: boolean; glow: boolean; snd: boolean; music: boolean };
type GameRecord = { status?: InstallStatus; task?: InstallTask; error?: string };

declare global {
  interface Window {
    BLUE_GAME_BUILDS?: Record<string, Build>;
    BluePlatform?: {
      auth: {
        onAuthStateChange: (listener: (event: string, session: Session) => void) => unknown;
        signOut: (options: { scope: 'local' }) => Promise<{ error?: Error }>;
      };
      checkForUpdates: (force?: boolean) => Promise<void>;
      request: (action: 'status' | 'install', id: GameId, progress?: (bytes: number, phase: string) => void) => Promise<InstallStatus>;
      signIn: (login: string, password: string) => Promise<{ data: { session: Session }; error?: Error & { code?: string } }>;
    };
    BlueAura?: { create: (id: string, url: string) => { balance: () => number } };
    BlueMusic?: { setEnabled: (value: boolean) => void; volume: number; message: string; setVolume: (value: number) => void };
  }
}

export const builds = window.BLUE_GAME_BUILDS ?? {};
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Optional display preferences. */ } };
const requestedGame = new URLSearchParams(location.search).get('game');
const preferenceDefaults = { anim: !matchMedia('(prefers-reduced-motion: reduce)').matches, glow: true, snd: false, music: true };
const initialPreferences = { ...preferenceDefaults };
try {
  const saved = JSON.parse(read('bluelauncher') ?? '{}');
  for (const key of Object.keys(initialPreferences) as (keyof Preferences)[]) {
    if (typeof saved?.[key] === 'boolean') initialPreferences[key] = saved[key];
  }
} catch { /* A corrupt preference must not prevent startup. */ }

const platform = window.BluePlatform;
let data = {
  selected: isGameId(requestedGame) ? requestedGame : GAMES[0].id as GameId,
  user: null as Account | null,
  authReady: !platform,
  last: null as GameId | null,
  games: {} as Partial<Record<GameId, GameRecord>>,
  preferences: initialPreferences,
  aura: 0,
  playtime: {} as Partial<Record<GameId, number>>,
};
const subscribers = new Set<() => void>();
export const snapshot = () => data;
export const subscribe = (callback: () => void) => {
  subscribers.add(callback);
  return () => { subscribers.delete(callback); };
};
function update(values: Partial<typeof data>) {
  data = { ...data, ...values };
  subscribers.forEach(callback => callback());
}
function changeGame(id: GameId, values: Partial<GameRecord>) {
  update({ games: { ...data.games, [id]: { ...data.games[id], ...values } } });
}

let audioContext: AudioContext | undefined;
export function selectGame(id: GameId) {
  if (data.selected === id) return;
  update({ selected: id });
  const url = new URL(location.href);
  url.searchParams.set('game', id);
  history.replaceState(history.state, '', url);
  if (data.preferences.snd) {
    try {
      audioContext ??= new AudioContext();
      void audioContext.resume().catch(() => {});
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const now = audioContext.currentTime;
      oscillator.frequency.value = 560;
      gain.gain.setValueAtTime(.025, now);
      gain.gain.exponentialRampToValueAtTime(.0001, now + .09);
      oscillator.connect(gain).connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + .1);
    } catch { /* The browser may have disabled Web Audio. */ }
  }
}
export function moveSelection(direction: number) {
  const current = GAMES.findIndex(game => game.id === data.selected);
  const next = Math.max(0, Math.min(GAMES.length - 1, current + direction));
  selectGame(GAMES[next].id);
}
export function setPreference(key: keyof Preferences, value: boolean) {
  const preferences = { ...data.preferences, [key]: value };
  update({ preferences });
  write('bluelauncher', JSON.stringify(preferences));
  if (key === 'music') window.BlueMusic?.setEnabled(value);
}

export function playedLabel(milliseconds = 0) {
  const minutes = Math.floor(milliseconds / 60000);
  if (!minutes) return milliseconds > 0 ? '< 1 мин' : '0 мин';
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours.toLocaleString('ru-RU')} ч ${minutes % 60} мин` : `${minutes} мин`;
}
export const accountName = (account: Account | null) => account?.user_metadata?.username || account?.email?.split('@')[0] || '';
export const hasAccess = (id: GameId, user = data.user) => !builds[id]?.allowedUsers || Boolean(user && builds[id].allowedUsers.includes(user.id));

let syncing: Promise<void> | undefined;
async function syncInstalled() {
  const owner = data.user?.id;
  if (!platform || !owner) return;
  if (syncing) return syncing;
  syncing = Promise.all(GAMES.map(async ({ id }) => {
    if (!builds[id] || data.games[id]?.task) return;
    try {
      const status = await platform.request('status', id);
      if (data.user?.id === owner && !data.games[id]?.task) changeGame(id, { status });
    } catch { /* A later focus or online event will try again. */ }
  })).then(() => {}).finally(() => { syncing = undefined; });
  return syncing;
}
function refreshLocal() {
  const id = data.user?.id;
  const aura = id ? window.BlueAura?.create(id, location.href).balance() ?? 0 : 0;
  const playtime: typeof data.playtime = {};
  if (id) {
    for (const { id: game } of GAMES) {
      const ms = Number(read(`blue:playtime:${id}:${game}:ms`));
      playtime[game] = Number.isFinite(ms) && ms > 0 ? ms : 0;
    }
  }
  update({ aura, playtime });
}
function checkUpdates() {
  void platform?.checkForUpdates();
  void syncInstalled();
  refreshLocal();
}
function acceptSession(session: Session) {
  const user = session?.user ?? null;
  const ownerChanged = data.user?.id !== user?.id;
  const last = user ? read(`bluelauncher.lastGame.${user.id}`) : null;
  update({ user, authReady: true, last: isGameId(last) ? last : null, ...(ownerChanged && { games: {} }) });
  refreshLocal();
  if (ownerChanged && syncing) void syncing.then(() => syncInstalled());
  else void syncInstalled();
}
export function startLibrary() {
  window.BlueMusic?.setEnabled(data.preferences.music);
  platform?.auth.onAuthStateChange((_event, session) => acceptSession(session));
  for (const event of ['focus', 'online', 'pageshow']) addEventListener(event, checkUpdates);
  addEventListener('blue:aura', refreshLocal);
  addEventListener('storage', event => {
    if (event.key?.startsWith('blue:aura:') || event.key?.startsWith('blue:playtime:')) refreshLocal();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdates(); });
  setInterval(() => { if (!document.hidden) checkUpdates(); }, 60000);
}
export async function signIn(login: string, password: string) {
  if (!platform) throw new Error('Вход недоступен. Обновите страницу.');
  const { data: result, error } = await platform.signIn(login, password);
  if (error) {
    throw new Error(error.code === 'invalid_credentials' ? 'Проверьте логин и пароль.' :
      error.code === 'email_not_confirmed' ? 'Аккаунт ещё не активирован.' : 'Не удалось войти. Проверьте соединение и попробуйте снова.');
  }
  acceptSession(result.session);
}
export async function signOut() {
  if (!platform) return;
  const { error } = await platform.auth.signOut({ scope: 'local' });
  if (error) throw new Error('Не удалось выйти. Попробуйте снова.');
  acceptSession(null);
}

export async function launchGame(id: GameId) {
  const owner = data.user?.id;
  if (!platform || !owner || !builds[id] || !hasAccess(id) || data.games[id]?.task) return;
  const sameAccount = () => data.user?.id === owner;
  changeGame(id, { task: 'checking', error: undefined });
  try {
    await platform.checkForUpdates();
    const status = await platform.request('status', id);
    if (!sameAccount()) return;
    changeGame(id, { status });
    if (!status.installed || status.updateAvailable) {
      if (!navigator.onLine) throw new Error('Для скачивания файлов нужен интернет.');
      changeGame(id, { task: { bytes: 0, verifying: false } });
      const result = await platform.request('install', id, (bytes, phase) => {
        if (sameAccount()) changeGame(id, { task: { bytes, verifying: phase === 'verify' } });
      });
      if (!sameAccount()) return;
      changeGame(id, { status: result });
      if (!result.installed || result.updateAvailable) throw new Error('Не удалось подтвердить новую версию. Обновите страницу и повторите.');
      return;
    }
    update({ last: id });
    write(`bluelauncher.lastGame.${owner}`, id);
    location.assign(`./games/${id}/`);
  } catch (error) {
    if (sameAccount()) changeGame(id, { error: error instanceof Error ? error.message : 'Не удалось открыть игру. Повторите попытку.' });
  } finally {
    if (sameAccount()) changeGame(id, { task: undefined });
  }
}
