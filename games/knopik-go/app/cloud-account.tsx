"use client";

import saveWarningStyles from "./save-warning.module.css";
import { ExitGameButton } from "./game-settings-access";
import { BranchJournal, type BranchEntry } from "./branch-journal";
import { BranchChoices, downloadSnapshot, useAccountWriter } from "./branch-save-ui";
import {loginFailureMessage} from './login-error';
import { deviceIsOffline, readOfflineAccount, rememberOfflineAccount, forgetOfflineAccount } from "./offline-account";
import { OfflineDownloadStatus } from "./offline-support";
import { isTemporaryReadFailure, shouldLoadCloudGame } from "./cloud-session-policy";
import { canAccessKnopikGo, isKnopikGoLogin, GO_ACCESS_DENIED } from "./go-access";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { PixelLogo } from "./pixel-artwork";
import { GameLoadingScreen } from "./game-loading-screen";
import { SAVE_KEY, sanitizeSave, type SaveData } from "./game-logic";
import {
  acknowledgedSave,
  chooseRecovery,
  hasUnsupportedSaveVersion,
  writeSaveRecord,
  chooseVisibleSaveState,
  serializeSaveBackup,
  sameSave,
  type PendingProgress,
} from "./save-synchronization";
import { getSupabaseClient, usernameToEmail } from "./supabase-client";
import {
  DEFAULT_DIFFICULTY,
  clampDifficulty,
} from "./difficulty-engine";

type ProfileRow = {
  id: string;
  username: string;
  is_admin: boolean;
};

type GameSaveRow = {
  user_id: string;
  save: unknown;
  revision: number;
  source_id: string | null;
};

type PromoCodeRow = {
  id: string;
  code: string;
  amount: number;
  created_at: string;
  redeemed_by: string | null;
  redeemed_at: string | null;
};

type GameConfigRow = {
  difficulty: number;
};

export type CloudAccount = {
  userId: string;
  username: string;
  isAdmin: boolean;
};

export type CloudSyncState = "saved" | "saving" | "offline" | "error" | "conflict" | "unsaved";

export type PromoCode = {
  id: string;
  code: string;
  amount: number;
  createdAt: string;
  redeemed: boolean;
  redeemedAt: string | null;
};

export type PromoResult = {
  message: string;
  amount?: number;
};

export type CloudGameSession = {
  account: CloudAccount;
  initialSave: SaveData;
  gameKey: string;
  syncState: CloudSyncState;
  difficulty: number;
  promoCodes: PromoCode[];
  saveProgress: (save: SaveData) => void;
  retrySave: () => Promise<boolean>;
  downloadSave: () => void;
  refreshPromoCodes: () => Promise<void>;
  updateDifficulty: (difficulty: number) => Promise<string>;
  createPromoCode: (code: string, amount: number) => Promise<string>;
  redeemPromoCode: (code: string) => Promise<PromoResult>;
  getDailyCase: () => Promise<import("./daily-case").DailyCaseStatus>;
  claimDailyCase: (save: SaveData) => Promise<import("./daily-case").DailyCaseStatus>;
  signOut: () => Promise<void>;
};

type CloudAccountGateProps = {
  children: (session: CloudGameSession) => ReactNode;
};

const SAVE_DELAY_MS = 2_000;
const RETRY_INITIAL_MS = 2_000;
const RETRY_MAX_MS = 30_000;
const MAX_PROMO_AMOUNT = 1_000_000_000;
const CLOUD_SOURCE_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `knopik-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function localSaveKey(userId: string) {
  return `${SAVE_KEY}:${userId}`;
}

function pendingProgressKey(userId: string) {
  return `${SAVE_KEY}:pending:${userId}`;
}

function readLocalSave(userId: string): SaveData | null {
  try {
    const raw = localStorage.getItem(localSaveKey(userId));
    if (!raw) return null;
    const candidate: unknown = JSON.parse(raw);
    return hasUnsupportedSaveVersion(candidate) ? null : sanitizeSave(candidate);
  } catch {
    return null;
  }
}

function decodePendingProgress(value:unknown):PendingProgress|null {
  try {
    if(!value || typeof value!=="object")return null;
    const record=value as Partial<PendingProgress>;
    if(!Number.isSafeInteger(record.baseRevision)||Number(record.baseRevision)<0||hasUnsupportedSaveVersion(record.save))return null;
    return {
      save:sanitizeSave(record.save),baseRevision:Number(record.baseRevision),savedAt:Number(record.savedAt)||Date.now(),
      attempt: record.attempt && !hasUnsupportedSaveVersion(record.attempt.save) &&
        Number.isSafeInteger(record.attempt.revision) && record.attempt.revision>=0 && typeof record.attempt.sourceId==="string"
        ? {...record.attempt,save:sanitizeSave(record.attempt.save)} : undefined,
    };
  } catch { return null; }
}
function journalFor(userId:string,writer=CLOUD_SOURCE_ID) {
  return new BranchJournal(()=>window.localStorage,SAVE_KEY,userId,writer,decodePendingProgress);
}
function readPendingProgress(userId:string):PendingProgress|null {
  return journalFor(userId).readOwn()?.pending??null;
}
function rememberPendingProgress(userId:string,pending:PendingProgress,requiresChoice=false):boolean {
  return !!journalFor(userId).write(pending,requiresChoice);
}

function writeLocalSave(userId: string, save: SaveData) {
  (window as Window & { BLUE_ONE_PROGRESS?: (account: string, snapshot: unknown) => void }).BLUE_ONE_PROGRESS?.(userId, save);
  if(!writeSaveRecord(()=>window.localStorage,localSaveKey(userId),save))return false;
  try{return localStorage.getItem(localSaveKey(userId))===JSON.stringify(save);}catch{return false;}
}

function normalizePromoCode(code: string) {
  return code.trim().toUpperCase();
}

function mapPromoCode(row: PromoCodeRow): PromoCode {
  return {
    id: row.id,
    code: row.code,
    amount: row.amount,
    createdAt: row.created_at,
    redeemed: Boolean(row.redeemed_by),
    redeemedAt: row.redeemed_at,
  };
}

export function CloudAccountGate({ children }: CloudAccountGateProps) {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const writerLease=useAccountWriter(SAVE_KEY,user?.id);
  const [conflictCopies,setConflictCopies]=useState<readonly BranchEntry<PendingProgress>[]>([]);
  const [conflictCloud,setConflictCloud]=useState<GameSaveRow|null>(null);
  const lastCloudRef=useRef<GameSaveRow|null>(null);
  const [account, setAccount] = useState<CloudAccount | null>(null);
  const [initialSave, setInitialSave] = useState<SaveData | null>(null);
  const [gameRevision, setGameRevision] = useState(0);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginPending, setLoginPending] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [conflictComparison, setConflictComparison] = useState<{ cloud: SaveData; local: SaveData } | null>(null);
  const [syncState, setSyncState] = useState<CloudSyncState>("saved");
  const [localWriteFailed, setLocalWriteFailed] = useState(false);
  const conflictPendingRef = useRef<PendingProgress | null>(null);
  const storePending = useCallback((userId: string, pending: PendingProgress, requiresChoice=false) => {
    setLocalWriteFailed(!rememberPendingProgress(userId,pending,requiresChoice));
  }, []);
  const checkpointCloudSave = useCallback((userId: string, save: SaveData) => {
    const saved = writeLocalSave(userId, save);
    const journal=journalFor(userId), own=journal.readOwn();
    // Never delete another visit's or another tab's pending snapshot.
    if(saved && own?.pending && sameSave(own.pending.save,save))journal.acknowledge(own);
    const pending = saved ? null : readPendingProgress(userId);
    setLocalWriteFailed(!saved && (!pending || !sameSave(pending.save, save)));
  }, []);
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const attemptRef = useRef<PendingProgress["attempt"]>(undefined);
  const [sessionExpired,setSessionExpired] = useState(false);
  const offlineBootRef = useRef(false);
  const reconnectRequiredRef = useRef(false);
  const profileToRecheckRef = useRef<string | null>(null);
  const loggingOutRef = useRef(false);
  const reauthNeededRef = useRef(false);
  const difficultyRef = useRef(DEFAULT_DIFFICULTY);
  const accountRef = useRef<CloudAccount | null>(null);
  const latestSaveRef = useRef<SaveData | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);
  const saveVersionRef = useRef(0);
  const flushedVersionRef = useRef(0);
  const cloudRevisionRef = useRef(0);
  const conflictRef = useRef(false);
  // One write flight per identity; a delayed ACK must not block a different player's queue.
  // The account object also identifies a particular visit (A → B → A is a new visit).
  const flushInFlightRef = useRef(new Map<string, {account:CloudAccount;operation:Promise<boolean>}>());
  const rewardWriteLockRef = useRef(false);
  const enterBranchConflict=useCallback((userId:string,cloud?:GameSaveRow)=>{
    const journal=journalFor(userId),own=journal.readOwn();
    if(own?.pending&&!own.requiresChoice&&!journal.requireChoice(own))setLocalWriteFailed(true);
    const scan=journal.scan();
    conflictRef.current=true;
    setConflictCopies(scan.leaves);
    setConflictCloud(cloud??lastCloudRef.current);
    const first=scan.leaves[0]?.pending??null;
    conflictPendingRef.current=first;
    const remote=cloud??lastCloudRef.current;
    setConflictComparison(remote&&first?{cloud:sanitizeSave(remote.save),local:first.save}:null);
    setSyncState("conflict");
  },[]);
  const hasCompetingBranch=useCallback((userId:string)=>{
    const j=journalFor(userId),scan=j.scan();
    return scan.invalid&&!scan.unavailable || scan.leaves.length>1 || scan.leaves.some(e=>!j.isOwnKey(e.key)||e.requiresChoice);
  },[]);
  useEffect(()=>{
    if(!account?.userId)return;
    const userId=account.userId;
    const changed=(e:StorageEvent)=>{
      if(accountRef.current?.userId!==userId || !e.key || !journalFor(userId).affectsScan(e.key))return;
      if(journalFor(userId).isCurrentOwnKey(e.key)&&e.newValue===null&&e.oldValue!==null&&
        saveVersionRef.current>flushedVersionRef.current&&latestSaveRef.current){
        storePending(userId,{save:latestSaveRef.current,baseRevision:cloudRevisionRef.current,savedAt:Date.now(),attempt:attemptRef.current},true);
        enterBranchConflict(userId);return;
      }
      if(hasCompetingBranch(userId)||conflictRef.current)enterBranchConflict(userId);
    };
    window.addEventListener("storage",changed);
    return ()=>window.removeEventListener("storage",changed);
  },[account?.userId,hasCompetingBranch,enterBranchConflict,storePending]);
  const flushProgressRef = useRef<(rewardFlush?: boolean) => Promise<boolean>>(async () => false);

  useEffect(() => {
    if (!localWriteFailed || syncState === "saved") return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [localWriteFailed, syncState]);

  const refreshPromoCodes = useCallback(async () => {
    if (!accountRef.current?.isAdmin) return;
    const { data, error } = await getSupabaseClient()
      .from("knopik_go_promo_codes")
      .select("id, code, amount, created_at, redeemed_by, redeemed_at")
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<PromoCodeRow[]>();
    if (!error) setPromoCodes((data ?? []).map(mapPromoCode));
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let active = true;

    const restoreIdentity = () => {
      const cached = readOfflineAccount();
      if (!active || !cached || (!journalFor(cached.userId).scan().all.length && !readLocalSave(cached.userId))) return false;
      offlineBootRef.current = true;
      reconnectRequiredRef.current = true;
      setUser(current => current?.id === cached.userId ? current : {id:cached.userId} as User);
      setAuthLoading(false);
      return true;
    };
    const timer = setTimeout(() => { if (active) restoreIdentity(); }, 3500);
    if (deviceIsOffline()) {
      clearTimeout(timer);
      if (!restoreIdentity()) {setAuthLoading(false);setLoginError("Для первого входа нужен интернет.");}
    } else {
      void supabase.auth.getUser().then(({ data }) => {
        clearTimeout(timer);
        if (!active) return;
        if (!data.user && restoreIdentity()) return;
        setUser(current => current?.id === data.user?.id ? current : data.user ?? null);
        setAuthLoading(false);
      }).catch(() => {clearTimeout(timer);if(active&&!restoreIdentity()){setAuthLoading(false);setLoginError("Нужен интернет для первого входа.");}});
    }

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session?.user && !loggingOutRef.current && (offlineBootRef.current || accountRef.current)) {
        reconnectRequiredRef.current = true;
        setSyncState(deviceIsOffline() ? "offline" : "error");
        return; // Expiry/network failure cannot discard unsent device progress.
      }
      setUser(current => current?.id === session?.user?.id ? current : session?.user ?? null);
      setAuthLoading(false);
      if (!session?.user || session.user.id !== accountRef.current?.userId) {
        if (session?.user && readOfflineAccount()?.userId !== session.user.id) forgetOfflineAccount();
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        saveTimerRef.current = null;
        retryTimerRef.current = null;
        if (accountRef.current) {
          rewardWriteLockRef.current = false;
          reauthNeededRef.current = false;
          setSessionExpired(false);
        }
        accountRef.current = null;
        latestSaveRef.current = null;
        conflictPendingRef.current = null;
        setLocalWriteFailed(false);
        setAccount(null);
        setInitialSave(null);
        setConflictComparison(null);
        setPromoCodes([]);
        setDifficulty(DEFAULT_DIFFICULTY);
      }
    });

    return () => {
      active = false;
      clearTimeout(timer);
      data.subscription.unsubscribe();
    };
  }, []);

  const scheduleRetry = useCallback(() => {
    if (reauthNeededRef.current || deviceIsOffline() || conflictRef.current || retryTimerRef.current || !accountRef.current) return;
    retryAttemptRef.current += 1;
    const delay = Math.min(
      RETRY_MAX_MS,
      RETRY_INITIAL_MS * 2 ** Math.min(5, retryAttemptRef.current - 1),
    );
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      void flushProgressRef.current();
    }, delay);
  }, []);

  useEffect(() => {
    if (!user || writerLease.state==="checking" || writerLease.state==="busy" || !shouldLoadCloudGame(accountRef.current?.userId, user.id)) return;
    const supabase = getSupabaseClient();
    const userId = user.id;
    let active = true;

    function restoreCachedGame(outage?: "profile" | "save") {
      const cached = readOfflineAccount();
      if (!cached || cached.userId !== userId) return false;
      const journal=journalFor(userId),scan=journal.scan();
      if(scan.unavailable){setLoginError("Не удалось проверить локальное сохранение. Данные не сброшены.");setAuthLoading(false);return true;}
      const candidate=scan.leaves.length===1?scan.leaves[0]:null;
      let pending=candidate?.pending??null;
      let conflicted=scan.invalid||scan.leaves.length>1||scan.leaves.some(e=>e.requiresChoice);
      if(pending&&candidate&&!conflicted){
        const adopted=journal.recover(candidate,pending);
        if(!adopted){setLoginError("Не удалось защитить локальную копию. Данные не сброшены.");setAuthLoading(false);return true;}
        pending=adopted.pending;
      }
      const local=(!conflicted?pending?.save:null)??readLocalSave(userId)??scan.leaves.find(e=>e.pending)?.pending?.save;
      if(!local&&!conflicted)return false;
      profileToRecheckRef.current=outage==="profile"?userId:null;
      const nextAccount={userId,username:cached.username,isAdmin:cached.isAdmin};
      accountRef.current=nextAccount;latestSaveRef.current=local??null;
      setLocalWriteFailed(false);
      attemptRef.current=conflicted?undefined:pending?.attempt;
      cloudRevisionRef.current=(!conflicted?pending?.baseRevision:undefined)??cached.revision;
      difficultyRef.current=cached.difficulty;
      saveVersionRef.current=pending&&!conflicted?1:0;flushedVersionRef.current=0;
      const after=journal.scan();conflicted=conflicted||after.invalid||after.leaves.length>1||after.leaves.some(e=>!journal.isOwnKey(e.key)||e.requiresChoice);
      conflictRef.current=conflicted;
      conflictPendingRef.current=conflicted?(after.leaves.find(e=>e.pending)?.pending??null):null;
      setConflictCopies(conflicted?after.leaves:[]);
      setConflictCloud(null);lastCloudRef.current=null;
      setConflictComparison(null);
      reconnectRequiredRef.current=true;
      setAccount(nextAccount);setInitialSave(local??null);
      setGameRevision(v=>v+1);setDifficulty(cached.difficulty);
      setSyncState(conflicted?"conflict":deviceIsOffline()?"offline":outage?"error":"saving");
      setAuthLoading(false);setLoginError("");
      if(conflicted)return true;
      if (!deviceIsOffline()) {
        if (outage) scheduleRetry();
        else queueMicrotask(()=>{if(active)void flushProgressRef.current();});
      }
      return true;
    }

    async function loadCloudAccount() {
      setAuthLoading(true);
      if ((offlineBootRef.current || deviceIsOffline()) && restoreCachedGame()) return;
      setLoginError("");
      const { data: profile, error: profileError, status: profileStatus } = await supabase
        .from("profiles")
        .select("id, username, is_admin")
        .eq("id", userId)
        .single<ProfileRow>();
      if (!active) return;
      if (profileError || !profile) {
        const temporary = profileError && isTemporaryReadFailure(profileStatus);
        if (temporary && restoreCachedGame("profile")) return;
        setLoginError(temporary
          ? "Сервис профилей временно недоступен. На этом устройстве нет сохранения для данного аккаунта. Повтори попытку позже."
          : "Профиль игрока не найден.");
        setAuthLoading(false);
        return;
      }
      if (profile.id !== userId || !canAccessKnopikGo(profile.id)) {
        accountRef.current = null;
        latestSaveRef.current = null;
        conflictPendingRef.current = null;
        setLocalWriteFailed(false);
        setAccount(null);
        setInitialSave(null);
        setLoginError(GO_ACCESS_DENIED);
        setAuthLoading(false);
        return;
      }
      const [
        { data: cloudSave, error: saveError, status: saveStatus },
        { data: gameConfig },
      ] = await Promise.all([
        supabase.from("knopik_go_saves")
          .select("user_id, save, revision, source_id")
          .eq("user_id", userId)
          .maybeSingle<GameSaveRow>(),
        supabase.from("knopik_go_config")
          .select("difficulty")
          .eq("id", true)
          .maybeSingle<GameConfigRow>(),
      ]);
      if (!active) return;
      if (saveError) {
        if (isTemporaryReadFailure(saveStatus) && restoreCachedGame("save")) return;
        setLoginError("Не удалось загрузить прогресс из Supabase. Повтори попытку, данные не сбрасывались.");
        setAuthLoading(false);
        return;
      }
      // GO already has a separate save row; never interpret a missing row as
      // permission to create a new blank account or silently re-import TAP.
      if (!cloudSave) {
        setLoginError("Облачное сохранение GO не найдено. Автоматический сброс заблокирован. Обратись к администратору.");
        setAuthLoading(false);
        return;
      }
      if (hasUnsupportedSaveVersion(cloudSave.save)) {
        setLoginError("Версия или структура сохранения не поддерживается. Обнови игру; перезапись заблокирована.");
        setAuthLoading(false);
        return;
      }
      if (cloudSave.user_id !== userId) {
        setLoginError("Сохранение не соответствует текущему аккаунту. Перезапись заблокирована.");
        setAuthLoading(false);
        return;
      }
      const serverRevision = Number(cloudSave.revision);
      if (!Number.isSafeInteger(serverRevision) || serverRevision < 0) {
        setLoginError("Ошибка версии облачного прогресса. Перезапись заблокирована.");
        setAuthLoading(false);
        return;
      }
      const serverSave = sanitizeSave(cloudSave.save);
      const journal=journalFor(userId);
      let scan=journal.scan();
      if(scan.unavailable){setLoginError("Не удалось проверить локальное сохранение. Данные не сброшены.");setAuthLoading(false);return;}
      if(!scan.all.length) {
        const oldBrowserSave=readLocalSave(userId);
        const confirmed=readOfflineAccount();
        const cleanDevice=confirmed?.userId===userId&&confirmed.revision<=serverRevision;
        if(oldBrowserSave&&!cleanDevice&&!sameSave(oldBrowserSave,serverSave)){
          if(!journal.write({save:oldBrowserSave,baseRevision:serverRevision+1,savedAt:Date.now()})){
            setLoginError("Не удалось защитить прежнюю локальную копию. Данные не сброшены.");setAuthLoading(false);return;
          }
          scan=journal.scan();
        }
      }
      const candidate=scan.leaves.length===1?scan.leaves[0]:null;
      let pending=candidate?.pending??null;
      let choice:ReturnType<typeof chooseRecovery>=scan.invalid||scan.leaves.length>1||scan.leaves.some(e=>e.requiresChoice)?"conflict":"cloud";
      let priorAttempt:PendingProgress["attempt"];
      if(pending&&candidate&&choice!=="conflict") {
        choice=chooseRecovery(serverSave,serverRevision,pending,cloudSave.source_id);
        const ownAck=!!pending.attempt&&pending.attempt.revision===pending.baseRevision&&
          acknowledgedSave(cloudSave,pending.baseRevision,pending.attempt.sourceId,pending.attempt.save);
        if(choice==="cloud"&&!candidate.legacy&&pending.baseRevision!==serverRevision&&!ownAck)choice="conflict";
        if(choice!=="conflict"){
          priorAttempt=choice==="pending"&&pending.baseRevision===serverRevision?pending.attempt:undefined;
          const adopted=journal.recover(candidate,{...pending,baseRevision:serverRevision,attempt:priorAttempt});
          if(!adopted){setLoginError("Не удалось сохранить прежнюю локальную копию. Данные не сброшены.");setAuthLoading(false);return;}
          pending=adopted.pending;
          if(choice==="cloud"&&!journal.acknowledge(adopted))choice="conflict";
        }
      }
      scan=journal.scan();
      if(scan.invalid||scan.leaves.length>1||scan.leaves.some(e=>!journal.isOwnKey(e.key)||e.requiresChoice))choice="conflict";
      const loadedSave=choice==="pending"&&pending?pending.save:serverSave;
      attemptRef.current=choice==="pending"?priorAttempt:undefined;
      lastCloudRef.current=cloudSave;
      setConflictCopies(choice==="conflict"?scan.leaves:[]);
      setConflictCloud(choice==="conflict"?cloudSave:null);
      setLocalWriteFailed(false);
      const nextAccount: CloudAccount = {
        userId: profile.id,
        username: profile.username,
        isAdmin: profile.is_admin,
      };
      accountRef.current = nextAccount;
      latestSaveRef.current = loadedSave;
      cloudRevisionRef.current = serverRevision;
      saveVersionRef.current = choice === "pending" ? 1 : 0;
      flushedVersionRef.current = 0;
      retryAttemptRef.current = 0;
      conflictRef.current = choice === "conflict";
      conflictPendingRef.current = choice === "conflict" ? scan.leaves.find(e=>e.pending)?.pending??null : null;
      setConflictComparison(choice === "conflict" && pending
        ? { cloud: serverSave, local: pending.save }
        : null);
      if (choice === "cloud") checkpointCloudSave(userId, loadedSave);
      setAccount(nextAccount);
      setInitialSave(loadedSave);
      setGameRevision(current => current + 1);
      setSyncState(choice === "conflict" ? "conflict" : choice === "pending" ? "saving" : "saved");
      difficultyRef.current = clampDifficulty(gameConfig?.difficulty ?? DEFAULT_DIFFICULTY);
      setDifficulty(difficultyRef.current);
      rememberOfflineAccount(nextAccount,serverRevision,difficultyRef.current);
      offlineBootRef.current = false;
      reconnectRequiredRef.current = false;
      profileToRecheckRef.current = null;
      if (nextAccount.isAdmin) {
        const { data: codes } = await supabase.from("knopik_go_promo_codes")
          .select("id, code, amount, created_at, redeemed_by, redeemed_at")
          .order("created_at", { ascending: false })
          .limit(200)
          .returns<PromoCodeRow[]>();
        if (active) setPromoCodes((codes ?? []).map(mapPromoCode));
      } else {
        setPromoCodes([]);
      }
      if (active) {
        setAuthLoading(false);
        if (choice === "pending") queueMicrotask(() => {
          if (active) void flushProgressRef.current();
        });
      }
    }

    void loadCloudAccount().catch(() => {
      if (!active || (deviceIsOffline() && restoreCachedGame())) return;
      setLoginError("Не удалось загрузить данные. Проверь подключение и повтори попытку.");setAuthLoading(false);
    });
    return () => { active = false; };
  }, [user, writerLease.state, storePending, checkpointCloudSave, scheduleRetry]);

  const reconcileDevice = useCallback(async () => {
    const account = accountRef.current;
    if (!account) return false;
    const client = getSupabaseClient();
    const {data:auth,error:authError} = await client.auth.getUser();
    if (accountRef.current !== account) return false;
    if (authError || auth.user?.id !== account.userId) {
      if (!deviceIsOffline() && (!authError || authError.status===400 || authError.status===401 || authError.status===403)) {
        reauthNeededRef.current=true;setUsername(account.username);setSessionExpired(true);
      }
      throw new Error("Sign in to synchronize");
    }
    if (profileToRecheckRef.current === account.userId) {
      // The service was down while reading the profile. A readable save alone
      // does not confirm that profile: keep local changes pending until both recover.
      const {data:profile,error:profileError} = await client.from("profiles").select("id").eq("id",account.userId).single<{id:string}>();
      if (accountRef.current !== account) return false;
      if (profileError || profile?.id !== account.userId) throw new Error("Cloud profile unavailable");
      profileToRecheckRef.current = null;
    }
    const {data:row,error} = await client.from("knopik_go_saves").select("user_id, save, revision, source_id").eq("user_id",account.userId).single<GameSaveRow>();
    if (accountRef.current !== account) return false;
    if (error || !row || row.user_id !== account.userId || Number(row.revision) < 0 || hasUnsupportedSaveVersion(row.save) || !Number.isSafeInteger(Number(row.revision))) throw new Error("Cloud save unavailable");
    lastCloudRef.current=row;
    if(hasCompetingBranch(account.userId)){enterBranchConflict(account.userId,row);return false;}
    const pending = saveVersionRef.current > flushedVersionRef.current && latestSaveRef.current
      ? {save:latestSaveRef.current,baseRevision:cloudRevisionRef.current,savedAt:Date.now(),attempt:attemptRef.current} : null;
    const choice = chooseRecovery(row.save,Number(row.revision),pending,row.source_id);
    if (choice === "conflict") {
      enterBranchConflict(account.userId,row);
      conflictPendingRef.current=pending;
      return false;
    }
    cloudRevisionRef.current=Number(row.revision);
    attemptRef.current=undefined;
    if(choice==="pending"&&pending)storePending(account.userId,{...pending,baseRevision:cloudRevisionRef.current,attempt:undefined});
    if (choice === "cloud") {
      const save=sanitizeSave(row.save);
      if (!sameSave(latestSaveRef.current,save)) {setInitialSave(save);setGameRevision(v=>v+1);}
      latestSaveRef.current=save;flushedVersionRef.current=saveVersionRef.current;
      checkpointCloudSave(account.userId,save);
    }
    rememberOfflineAccount(account,cloudRevisionRef.current,difficultyRef.current);
    reconnectRequiredRef.current=false;offlineBootRef.current=false;
    return true;
  }, [storePending, checkpointCloudSave, hasCompetingBranch, enterBranchConflict]);

  // Keep normal runner writes paced even when the game changes every frame.
  // Reward operations request an immediate complete flush before their RPC.
  const flushProgress = useCallback(async function flush(rewardFlush = false): Promise<boolean> {
    const owner = accountRef.current;
    if (!owner || (rewardWriteLockRef.current && !rewardFlush)) return false;
    if (conflictRef.current) return false;
    if(hasCompetingBranch(owner.userId)){enterBranchConflict(owner.userId);return false;}
    if (deviceIsOffline()) {setSyncState("offline");return false;}
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    const running = flushInFlightRef.current.get(owner.userId);
    if (running) {
      const finished = await running.operation;
      if (accountRef.current !== owner || conflictRef.current) return false;
      if (running.account !== owner) {
        // We returned to this account while its prior visit was still saving.
        // Re-read the server before writing instead of trusting an old result.
        if (flushInFlightRef.current.get(owner.userId) === running) flushInFlightRef.current.delete(owner.userId);
        reconnectRequiredRef.current = true;
        return flush(rewardFlush);
      }
      if (rewardFlush && finished && flushedVersionRef.current < saveVersionRef.current) return flush(true);
      return finished && flushedVersionRef.current >= saveVersionRef.current;
    }

    const operation = (async (): Promise<boolean> => {
      if (reconnectRequiredRef.current) {
        try {if (!await reconcileDevice()) return false;}
        catch {
          if (accountRef.current === owner) {setSyncState(deviceIsOffline()?"offline":"error");scheduleRetry();}
          return false;
        }
      }
      if (accountRef.current !== owner || conflictRef.current) return false;
      let writes = 0;
      while (flushedVersionRef.current < saveVersionRef.current && (rewardFlush || writes < 1)) {
        writes += 1;
        const currentAccount: CloudAccount | null = accountRef.current;
        const latestSave = latestSaveRef.current;
        const version = saveVersionRef.current;
        const expectedRevision = cloudRevisionRef.current;
        if (currentAccount !== owner || !latestSave) return false;

        setSyncState("saving");
        attemptRef.current={save:latestSave,revision:expectedRevision,sourceId:CLOUD_SOURCE_ID};
        storePending(currentAccount.userId,{save:latestSave,baseRevision:expectedRevision,savedAt:Date.now(),attempt:attemptRef.current});
        try {
          const { data, error } = await getSupabaseClient().rpc("save_knopik_go_progress", {
            new_save: latestSave,
            expected_revision: expectedRevision,
            save_source_id: CLOUD_SOURCE_ID,
          });
          if (accountRef.current !== owner) return false;
          if (error || !data) {
            reconnectRequiredRef.current = true;
            setSyncState(deviceIsOffline()?"offline":"error");
            scheduleRetry();
            return false;
          }
          const response = data as GameSaveRow;
          if (response.user_id !== owner.userId) {
            // A response for another identity cannot acknowledge this account
            // and must never populate its conflict comparison.
            reconnectRequiredRef.current = true;
            setSyncState("error");
            scheduleRetry();
            return false;
          }
          if (!acknowledgedSave(response, expectedRevision, CLOUD_SOURCE_ID, latestSave)) {
            enterBranchConflict(currentAccount.userId,response);
            conflictPendingRef.current = {
              save: latestSaveRef.current ?? latestSave,
              baseRevision: expectedRevision, savedAt: Date.now(), attempt: attemptRef.current,
            };
            if (!hasUnsupportedSaveVersion(response.save)) {
              setConflictComparison({ cloud: sanitizeSave(response.save), local: latestSaveRef.current ?? latestSave });
            }
            setSyncState("conflict");
            return false;
          }

          attemptRef.current=undefined;
          lastCloudRef.current=response;
          cloudRevisionRef.current = Number(response.revision);
          rememberOfflineAccount(currentAccount,cloudRevisionRef.current,difficultyRef.current);
          flushedVersionRef.current = version;
          retryAttemptRef.current = 0;
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
          if (version === saveVersionRef.current) {
            checkpointCloudSave(currentAccount.userId, latestSave);
          } else if (latestSaveRef.current) {
            storePending(currentAccount.userId, {
              save: latestSaveRef.current,
              baseRevision: cloudRevisionRef.current,
              savedAt: Date.now(),
            });
          }
          if(conflictRef.current||hasCompetingBranch(currentAccount.userId)){
            enterBranchConflict(currentAccount.userId,response);return false;
          }
        } catch {
          if (accountRef.current !== owner) return false;
          reconnectRequiredRef.current = true;
          setSyncState(deviceIsOffline()?"offline":"error");
          scheduleRetry();
          return false;
        }
      }
      if (accountRef.current !== owner || conflictRef.current) return false;
      if (flushedVersionRef.current < saveVersionRef.current) {
        if (!rewardWriteLockRef.current && !saveTimerRef.current) {
          saveTimerRef.current = setTimeout(() => { if (accountRef.current === owner) void flush(); }, SAVE_DELAY_MS);
        }
        return !rewardFlush;
      }
      setSyncState("saved");
      return true;
    })();

    const flight = {account:owner,operation};
    flushInFlightRef.current.set(owner.userId, flight);
    try {
      const finished = await operation;
      return accountRef.current === owner && finished;
    } finally {
      if (flushInFlightRef.current.get(owner.userId) === flight) flushInFlightRef.current.delete(owner.userId);
    }
  }, [scheduleRetry, reconcileDevice, storePending, checkpointCloudSave, hasCompetingBranch, enterBranchConflict]);

  flushProgressRef.current = flushProgress;

  const retrySave = useCallback(() => {
    reauthNeededRef.current = false;
    const account = accountRef.current, save = latestSaveRef.current;
    if (!conflictRef.current && account && save && saveVersionRef.current > flushedVersionRef.current) {
      storePending(account.userId, {
        save, baseRevision: cloudRevisionRef.current, savedAt: Date.now(), attempt: attemptRef.current,
      });
    }
    return flushProgress();
  }, [flushProgress, storePending]);

  const saveProgress = useCallback((save: SaveData) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) return;
    const nextSave = sanitizeSave(save);
    if (latestSaveRef.current && sameSave(latestSaveRef.current, nextSave)) return;
    latestSaveRef.current = nextSave;
    storePending(currentAccount.userId, {
      save: nextSave,
      baseRevision: cloudRevisionRef.current,
      savedAt: Date.now(),
      attempt: attemptRef.current,
    }, conflictRef.current);
    saveVersionRef.current += 1;
    if(conflictRef.current||hasCompetingBranch(currentAccount.userId)){enterBranchConflict(currentAccount.userId);return;}
    setSyncState(deviceIsOffline()?"offline":"saving");
    if (deviceIsOffline() || rewardWriteLockRef.current || saveTimerRef.current || retryTimerRef.current) return;
    saveTimerRef.current = setTimeout(() => {
      void flushProgress();
    }, SAVE_DELAY_MS);
  }, [flushProgress, storePending, hasCompetingBranch, enterBranchConflict]);

  const downloadPendingCopy = useCallback(() => {
    const current = accountRef.current;
    if (!current) return;
    const content = serializeSaveBackup(latestSaveRef.current, cloudRevisionRef.current, localWriteFailed ? null : conflictPendingRef.current);
    if (!content) return;
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `knopik-go-${current.username}-local-backup.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }, [localWriteFailed]);

  const [restoringSave,setRestoringSave]=useState(false);
  const resolveConflict=useCallback(async(selected:BranchEntry<PendingProgress>|null)=>{
    const current=accountRef.current;
    if(!current||restoringSave)return;
    const journal=journalFor(current.userId);
    setRestoringSave(true);setRecoveryError("");
    try{
      const {data:row,error}=await getSupabaseClient().from("knopik_go_saves")
        .select("user_id, save, revision, source_id").eq("user_id",current.userId).single<GameSaveRow>();
      if(error||!row||row.user_id!==current.userId||hasUnsupportedSaveVersion(row.save)||
        !Number.isSafeInteger(Number(row.revision)))throw new Error("Не удалось проверить облачное сохранение.");
      if(accountRef.current!==current)return;
      if(!conflictCloud||conflictCloud.user_id!==current.userId||Number(conflictCloud.revision)!==Number(row.revision)||
        !sameSave(conflictCloud.save,row.save)){
        enterBranchConflict(current.userId,row);
        throw new Error("Проверь актуальные версии и выбери ещё раз.");
      }
      const scan=journal.scan();
      if(scan.unavailable)throw new Error("Не удалось проверить локальные копии.");
      if(scan.leaves.length!==conflictCopies.length||scan.leaves.some(e=>!conflictCopies.some(c=>c.key===e.key&&c.raw===e.raw))){
        enterBranchConflict(current.userId,row);throw new Error("Локальная копия изменилась. Проверь версии ещё раз.");
      }
      if(selected&&(!selected.pending||!scan.leaves.some(e=>e.key===selected.key&&e.raw===selected.raw)))throw new Error("Выбранная копия изменилась.");
      if(localWriteFailed && latestSaveRef.current) {
        if(!rememberPendingProgress(current.userId,{save:latestSaveRef.current,baseRevision:cloudRevisionRef.current,savedAt:Date.now(),attempt:attemptRef.current},true))
          throw new Error("Не удалось записать последние изменения. Скачай копию до выхода; выбор пока заблокирован.");
        setLocalWriteFailed(false);enterBranchConflict(current.userId,row);
        throw new Error("Последняя копия сохранена. Проверь версии и выбери ещё раз.");
      }
      if(selected&&!window.confirm("Восстановить выбранную локальную копию в Supabase? Облачная версия будет заменена, остальные копии сохранены в архиве."))return;
      const receipts=journal.archive(scan.all);
      if(!receipts)throw new Error("Не удалось сохранить резервные копии. Скачай их перед продолжением; данные не удалены.");
      let checkpoint=sanitizeSave(row.save);
      let restoreJournal:ReturnType<typeof journalFor>|null=null;
      let restoreEntry:BranchEntry<PendingProgress>|null=null;
      if(selected?.pending){
        restoreJournal=journalFor(current.userId,CLOUD_SOURCE_ID+"-restore-"+Date.now());
        const revision=Number(row.revision);
        restoreEntry=restoreJournal.recover(selected,{save:selected.pending.save,baseRevision:revision,savedAt:Date.now(),
          attempt:{save:selected.pending.save,revision,sourceId:CLOUD_SOURCE_ID}});
        if(!restoreEntry)throw new Error("Не удалось записать копию перед восстановлением.");
        const {data,error:writeError}=await getSupabaseClient().rpc("save_knopik_go_progress",{
          new_save:selected.pending.save,expected_revision:revision,save_source_id:CLOUD_SOURCE_ID});
        const response=data as GameSaveRow;
        if(accountRef.current!==current)return;
        if(writeError||!response||response.user_id!==current.userId||!acknowledgedSave(response,revision,CLOUD_SOURCE_ID,selected.pending.save)){
          enterBranchConflict(current.userId);throw new Error("Облачная версия не подтверждена. Локальные копии сохранены.");
        }
        checkpoint=sanitizeSave(response.save);lastCloudRef.current=response;
      }
      const afterArchive=journal.scan();
      const known=[...scan.all,...(restoreEntry?[restoreEntry]:[])];
      if(afterArchive.unavailable||afterArchive.all.some(e=>!known.some(k=>k.key===e.key&&k.raw===e.raw))){
        enterBranchConflict(current.userId,lastCloudRef.current??row);throw new Error("Появилась другая локальная копия. Проверь версии снова.");
      }
      if(!writeLocalSave(current.userId,checkpoint))throw new Error("Не удалось обновить локальный указатель. Копии не удалены.");
      if(!journal.removeArchived(receipts)){
        enterBranchConflict(current.userId,lastCloudRef.current??row);throw new Error("Не удалось надёжно завершить выбор: локальные данные могли измениться или недостаточно места. Проверь доступные копии и повтори.");
      }
      if(restoreJournal&&restoreEntry)restoreJournal.acknowledge(restoreEntry);
      rememberOfflineAccount(current,Number((lastCloudRef.current??row).revision),difficultyRef.current);
      window.location.reload();
    }catch(error){setRecoveryError(error instanceof Error?error.message:"Не удалось восстановить сохранение.");}
    finally{setRestoringSave(false);}
  },[restoringSave,conflictCopies,conflictCloud,enterBranchConflict,localWriteFailed]);

  const createPromoCode = useCallback(async (code: string, amount: number) => {
    const currentAccount = accountRef.current;
    if (!currentAccount?.isAdmin) return "Создавать промокоды может только администратор.";

    const normalizedCode = normalizePromoCode(code);
    const normalizedAmount = Math.floor(amount);
    if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) {
      return "Код: 3–32 латинских символа, цифры, _ или -.";
    }
    if (!Number.isSafeInteger(normalizedAmount) || normalizedAmount < 1 || normalizedAmount > MAX_PROMO_AMOUNT) {
      return `Сумма должна быть от 1 до ${MAX_PROMO_AMOUNT.toLocaleString("ru-RU")}.`;
    }

    const { data, error } = await getSupabaseClient()
      .from("knopik_go_promo_codes")
      .insert({
        code: normalizedCode,
        amount: normalizedAmount,
        created_by: currentAccount.userId,
      })
      .select("id, code, amount, created_at, redeemed_by, redeemed_at")
      .single<PromoCodeRow>();

    if (error) {
      return error.code === "23505" ? "Такой промокод уже существует." : "Не удалось создать промокод.";
    }
    setPromoCodes((current) => [mapPromoCode(data), ...current]);
    return "Промокод создан.";
  }, []);

  const updateDifficulty = useCallback(async (nextDifficulty: number) => {
    const currentAccount = accountRef.current;
    if (!currentAccount?.isAdmin) return "Менять сложность может только администратор.";
    const normalized = clampDifficulty(nextDifficulty);
    const { data, error } = await getSupabaseClient()
      .from("knopik_go_config")
      .update({
        difficulty: normalized,
        updated_by: currentAccount.userId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true)
      .select("difficulty")
      .single<GameConfigRow>();
    if (error || !data) return "Не удалось сохранить сложность.";
    setDifficulty(clampDifficulty(data.difficulty));
    return "Сложность сохранена.";
  }, []);

  const redeemPromoCode = useCallback(async (code: string): Promise<PromoResult> => {
    const currentAccount = accountRef.current;
    if (!currentAccount) return { message: "Сначала войди в аккаунт." };
    if (currentAccount.isAdmin) return { message: "Промокоды предназначены для другого игрока." };

    const normalizedCode = normalizePromoCode(code);
    if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) {
      return { message: "Проверь формат промокода." };
    }

    if (!await flushProgress(true) || accountRef.current !== currentAccount) {
      return { message: "Сначала сохрани прогресс в Supabase. Награда не была списана." };
    }
    const beforeRewardVersion = saveVersionRef.current;
    const { data, error } = await getSupabaseClient().rpc("redeem_knopik_go_promo_code", {
      promo_code: normalizedCode,
    });
    if (accountRef.current !== currentAccount) return { message: "Аккаунт изменился. Открой игру снова." };
    if (error) return { message: error.message || "Не удалось применить промокод." };

    const result = data as { amount?: unknown; save?: unknown } | null;
    const amount = typeof result?.amount === "number" ? Math.max(0, Math.floor(result.amount)) : 0;
    if (!amount || !result?.save) return { message: "Не удалось получить награду." };

    const nextSave = sanitizeSave(result.save);
    cloudRevisionRef.current += 1;
    if(accountRef.current) rememberOfflineAccount(accountRef.current,cloudRevisionRef.current,difficultyRef.current); // Promo RPC updates the save and revision atomically.
    if (saveVersionRef.current !== beforeRewardVersion) {
      // Preserve any in-flight local play and apply only the new wallet balance.
      const local = latestSaveRef.current ?? nextSave;
      const combined = sanitizeSave({ ...local, walletCoins: nextSave.walletCoins });
      latestSaveRef.current = combined;
      saveVersionRef.current += 1;
      storePending(currentAccount.userId, {
        save: combined, baseRevision: cloudRevisionRef.current, savedAt: Date.now(),
      });
      setSyncState("saving");
      void flushProgressRef.current();
    } else {
      latestSaveRef.current = nextSave;
      checkpointCloudSave(currentAccount.userId, nextSave);
      saveVersionRef.current += 1;
      flushedVersionRef.current = saveVersionRef.current;
      setSyncState("saved");
    }
    return { amount, message: `Начислено ${amount.toLocaleString("ru-RU")} монет.` };
  }, [flushProgress, storePending, checkpointCloudSave]);

  const getDailyCase = useCallback(async () => {
    const { parseDailyCase } = await import("./daily-case");
    const { data, error } = await getSupabaseClient().rpc("get_knopik_go_daily_case");
    if (error) throw new Error("Для ежедневного кейса нужно соединение с сервером.");
    return parseDailyCase(data);
  }, []);

  const claimDailyCase = useCallback(async (save: SaveData) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) throw new Error("Сначала войди в аккаунт.");
    if (rewardWriteLockRef.current) throw new Error("Кейс уже запрашивается.");
    rewardWriteLockRef.current = true;
    try {
      saveProgress(save);
      const committed = await flushProgress(true);
      if (!committed || accountRef.current !== currentAccount || flushedVersionRef.current < saveVersionRef.current) {
        throw new Error("Прогресс ещё не сохранён. Проверь соединение и попробуй снова.");
      }
      const beforeRewardVersion = saveVersionRef.current;
      const { data, error } = await getSupabaseClient().rpc("claim_knopik_go_daily_case");
      if (error) throw new Error(error.message || "Не удалось получить ежедневный кейс.");
      const { parseDailyCase } = await import("./daily-case");
      if (accountRef.current !== currentAccount) throw new Error("Аккаунт изменился. Открой игру снова.");
      const status = parseDailyCase(data);
      if (status.claimed) {
        const response = data as { save?: unknown };
        if (!response.save) throw new Error("Кейс начислен. Перезагрузи игру, чтобы обновить запас.");
        const nextSave = sanitizeSave(response.save);
        cloudRevisionRef.current += 1;
    if(accountRef.current) rememberOfflineAccount(accountRef.current,cloudRevisionRef.current,difficultyRef.current); // Server increments revision when a daily case is claimed.
        if (saveVersionRef.current !== beforeRewardVersion) {
          const local = latestSaveRef.current ?? nextSave;
          const combined = sanitizeSave({ ...local, commonCases: nextSave.commonCases });
          latestSaveRef.current = combined;
          saveVersionRef.current += 1;
          storePending(currentAccount.userId, {
            save: combined, baseRevision: cloudRevisionRef.current, savedAt: Date.now(),
          });
          setSyncState("saving");
        } else {
          latestSaveRef.current = nextSave;
          checkpointCloudSave(currentAccount.userId, nextSave);
          saveVersionRef.current += 1;
          flushedVersionRef.current = saveVersionRef.current;
          setSyncState("saved");
        }
      }
      return status;
    } finally {
      if (accountRef.current === currentAccount) {
        rewardWriteLockRef.current = false;
        if (!conflictRef.current && flushedVersionRef.current < saveVersionRef.current) {
          void flushProgressRef.current();
        }
      }
    }
  }, [flushProgress, saveProgress, storePending, checkpointCloudSave]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") void flushProgress();
    };
    const handlePageHide = () => void flushProgress();
    const handleOnline = () => {reconnectRequiredRef.current=true;if (!conflictRef.current) void flushProgress();};
    const handleOffline = () => {reconnectRequiredRef.current=true;setSyncState("offline");};
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [flushProgress]);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deviceIsOffline()) {setLoginError("Первый вход в аккаунт требует интернета.");return;}
    if (!isKnopikGoLogin(username)) {
      setLoginError(GO_ACCESS_DENIED);
      return;
    }
    const email = usernameToEmail(username);
    if (!email) {
      setLoginError("Логин должен содержать от 3 до 32 латинских букв или цифр.");
      return;
    }
    if(sessionExpired && accountRef.current && email!==usernameToEmail(accountRef.current.username)){setLoginError("Войди в тот же аккаунт, чтобы отправить его прогресс.");return;}
    setLoginPending(true);
    setLoginError("");
    offlineBootRef.current=false;
    try{
      const {error}=await getSupabaseClient().auth.signInWithPassword({email,password});
      if(error)setLoginError(loginFailureMessage(error));
      else {reauthNeededRef.current=false;setSessionExpired(false);if(accountRef.current)void flushProgressRef.current();}
    }catch(error){setLoginError(loginFailureMessage(error));}
    finally{setLoginPending(false);}
  }

  const signOut = useCallback(async () => {
    const owner = accountRef.current;
    const finished = await flushProgress(true);
    if (accountRef.current !== owner) return;
    if (!finished) {
      setSyncState(conflictRef.current ? "conflict" : "error");
      return; // Never sign out while unsynced game progress remains.
    }
    loggingOutRef.current=true;
    forgetOfflineAccount();
    await getSupabaseClient().auth.signOut({scope:"local"});
    loggingOutRef.current=false;
  }, [flushProgress]);

  if(user&&writerLease.state==="busy"){
    return <main className="auth-screen go-auth pixel-game pixel-auth branch-recovery-screen"><section className="auth-card branch-recovery-card" role="alert">
      <h1>Игра уже открыта в другой вкладке</h1>
      <p>Чтобы не потерять прогресс этого аккаунта, закрой первую вкладку и повтори вход.</p>
      <button type="button" onClick={writerLease.retry}>Повторить</button>
      {process.env.NEXT_PUBLIC_BLUE_LAUNCHER==="true" ? <ExitGameButton/> : <button type="button" onClick={()=>void getSupabaseClient().auth.signOut()}>Выйти из аккаунта</button>}
    </section></main>;
  }
  if (authLoading || (user&&writerLease.state==="checking")) {
    return <GameLoadingScreen />;
  }

  if (user && account?.userId === user.id && syncState === "conflict") {
    return (
      <main className="auth-screen go-auth pixel-game pixel-auth branch-recovery-screen">
        <section className="auth-card branch-recovery-card" role="alert">
          <p className="auth-kicker" aria-label="Knopik GO"><PixelLogo /></p>
          <h1>Обнаружены разные сохранения</h1>
          <p>Есть разные локальные копии либо изменилась облачная версия. Автоматическое сохранение остановлено, чтобы защитить прогресс.</p>
          <p>Закрой другие вкладки игры, скачай важные копии и выбери нужную. Копии не объединяются автоматически.</p>
          {conflictCloud && <div className="go-compare-saves">
            <p><strong>Supabase, версия {conflictCloud.revision}:</strong> {sanitizeSave(conflictCloud.save).walletCoins.toLocaleString("ru-RU")} KC, сейф {sanitizeSave(conflictCloud.save).vaultCoins.toLocaleString("ru-RU")}, глава {sanitizeSave(conflictCloud.save).storyCheckpoint}, рекорд {sanitizeSave(conflictCloud.save).runnerBest} м</p>
          </div>}
          <BranchChoices entries={conflictCopies} disabled={restoringSave} restore={entry=>void resolveConflict(entry)} filename={"knopik-go-"+account.username+"-local-backup"}/>
          {localWriteFailed && <p>Не удалось записать последние изменения. <button type="button" onClick={downloadPendingCopy}>Скачать последнюю копию</button></p>}
          <button type="button" disabled={restoringSave} onClick={()=>void resolveConflict(null)}>Продолжить с облачным сохранением</button>
          {recoveryError && <p className="auth-error" role="alert">{recoveryError}</p>}
          <p>Перед восстановлением облачная версия сохраняется в истории Supabase.</p>
        </section>
      </main>
    );
  }

  if (user && !account && loginError) {
    return (
      <main className="auth-screen go-auth pixel-game pixel-auth">
        <section className="auth-card" role="alert">
          <p className="auth-kicker" aria-label="Knopik GO"><PixelLogo /></p>
          <h1>Ошибка загрузки прогресса</h1>
          <p>{loginError}</p>
          <button type="button" onClick={() => window.location.reload()}>Повторить</button>
          {process.env.NEXT_PUBLIC_BLUE_LAUNCHER === "true" ? <ExitGameButton /> : <button type="button" onClick={() => void getSupabaseClient().auth.signOut()}>Выйти</button>}
        </section>
      </main>
    );
  }

  if (sessionExpired || !user || !account || account.userId !== user.id || !canAccessKnopikGo(account.userId) || !initialSave) {
    if (process.env.NEXT_PUBLIC_BLUE_LAUNCHER === "true") {
      const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").split("/games/")[0];
      return (
        <main className="auth-screen go-auth pixel-game pixel-auth">
          <section className="auth-card">
            <h1>Вход в Knopik GO</h1>
            <p>{loginError || "Откройте игру из своего аккаунта в BLUE Launcher."}</p>
            <a href={`${base}/?game=knopik-go`}>В BLUE Launcher</a>
            {sessionExpired && localWriteFailed && <SaveWarning onDownload={downloadPendingCopy}/>}
            {sessionExpired && <button type="button" onClick={() => setSessionExpired(false)}>Пока играть без синхронизации</button>}
          </section>
        </main>
      );
    }
    return (
      <main className="auth-screen go-auth pixel-game pixel-auth">
        <form className="auth-card" onSubmit={submitLogin}>
          <p className="auth-kicker" aria-label="Knopik GO"><PixelLogo /></p>
          <h1>{sessionExpired?"Подтверди вход":"Кнопик ждёт."}</h1>
          {sessionExpired&&<p>Войди снова, чтобы синхронизировать прогресс.</p>}
          {sessionExpired&&localWriteFailed&&<SaveWarning onDownload={downloadPendingCopy}/>}
          <p>{GO_ACCESS_DENIED}</p>
          <label>
            <span>Логин</span>
            <input
              value={username}
              onChange={(event) => setUsername(event.currentTarget.value)}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              required
            />
          </label>
          <label>
            <span>Пароль</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.currentTarget.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <OfflineDownloadStatus/>
          {loginError && <p className="auth-error" role="alert">{loginError}</p>}
          {sessionExpired&&<button type="button" onClick={()=>setSessionExpired(false)}>Пока играть без синхронизации</button>}
          <button type="submit" disabled={loginPending}>
            {loginPending ? "Входим…" : "Войти"}
          </button>
        </form>
      </main>
    );
  }

  // The render prop receives callbacks; none of their refs are read while rendering.
  const visibleSyncState = chooseVisibleSaveState(syncState, localWriteFailed);
  return <>
    {visibleSyncState === "unsaved" && <SaveWarning onDownload={downloadPendingCopy} floating/>}
    {children({
    account,
    initialSave,
    gameKey: `${account.userId}:${gameRevision}`,
    syncState: visibleSyncState,
    downloadSave: downloadPendingCopy,
    difficulty,
    promoCodes,
    saveProgress,
    retrySave,
    refreshPromoCodes,
    updateDifficulty,
    createPromoCode,
    redeemPromoCode,
    getDailyCase,
    claimDailyCase,
    signOut,
    })}
  </>;
}

function SaveWarning({onDownload,floating=false}: {onDownload: () => void;floating?:boolean}) {
  return <section className={floating ? `${saveWarningStyles.warning} ${saveWarningStyles.floating}` : saveWarningStyles.warning}>
    <span role="alert">Не удалось сохранить прогресс на устройстве. Скачай копию до выхода.</span>
    <button type="button" onClick={onDownload}>Скачать копию</button>
  </section>;
}
