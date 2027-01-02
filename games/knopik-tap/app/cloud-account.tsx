"use client";

import { ExitGameButton } from "./exit-game";
import { BranchJournal, type BranchEntry } from "./branch-journal";
import { BranchChoices, downloadSnapshot, useAccountWriter } from "./branch-save-ui";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { isAuthSessionMissingError, type User } from "@supabase/supabase-js";
import {
  SAVE_KEY,
  SAVE_VERSION,
  sanitizeSave,
  type SaveData,
} from "./game-logic";
import { getSupabaseClient, usernameToEmail } from "./supabase-client";
import {
  chooseCloudSave, isCommittedSave, matchesPendingSnapshot, MAX_SAVE_ATTEMPTS, rebaseOwnAcknowledgement,
  rememberSaveAttempt, savesMatch, type SaveAttempt, type UnsyncedSave,
} from "./save-sync-protocol";
import {
  hasSupportedSaveVersion,
  hasUnflushedProgress,
  shouldArmCloudSaveTimer,
} from "./save-queue-policy";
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

export type CloudSyncState = "saved" | "saving" | "error" | "conflict" | "unsaved";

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

type CloudGameSession = {
  account: CloudAccount;
  initialSave: SaveData;
  gameKey: string;
  syncState: CloudSyncState;
  difficulty: number;
  promoCodes: PromoCode[];
  saveProgress: (save: SaveData) => void;
  retrySave: () => Promise<boolean>;
  downloadPendingCopy: () => void;
  refreshPromoCodes: () => Promise<void>;
  updateDifficulty: (difficulty: number) => Promise<string>;
  createPromoCode: (code: string, amount: number) => Promise<string>;
  redeemPromoCode: (code: string) => Promise<PromoResult>;
  signOut: () => Promise<void>;
};

type CloudAccountGateProps = {
  children: (session: CloudGameSession) => ReactNode;
};

const SAVE_DELAY_MS = 1_200;
const SAVE_RETRY_BASE_MS = 2_000;
const SAVE_RETRY_MAX_MS = 30_000;
const MAX_PROMO_AMOUNT = 1_000_000_000;
const CLOUD_SOURCE_ID =
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `knopik-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function localSaveKey(userId: string) {
  return `${SAVE_KEY}:${userId}`;
}

function pendingSaveKey(userId: string) {
  return `${SAVE_KEY}:pending:${userId}`;
}

type PendingSave = UnsyncedSave;

function hasNewerLocalSave(userId: string): boolean {
  try {
    for (const key of [pendingSaveKey(userId), localSaveKey(userId)]) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const value = JSON.parse(raw) as { save?: unknown; version?: unknown };
      const candidate = key === pendingSaveKey(userId) ? value.save : value;
      if (candidate && typeof candidate === "object") {
        const version = (candidate as { version?: unknown }).version;
        if (typeof version === "number" && version > SAVE_VERSION) return true;
      }
    }
  } catch {
    // Do not block login if localStorage itself is unavailable.
  }
  return false;
}

function decodePendingSave(userId: string, value: unknown): PendingSave | null {
  try {
    if (!value || typeof value !== "object") return null;
    const record = value as Partial<PendingSave>;
    if (!Number.isSafeInteger(record.baseRevision) || Number(record.baseRevision) < 0 || !hasSupportedSaveVersion(record.save)) return null;
    return {
      save: sanitizeSave(record.save),
      baseRevision: Number(record.baseRevision),
      savedAt: Number(record.savedAt) || Date.now(),
      attempts: Array.isArray(record.attempts)
        ? record.attempts.slice(0, MAX_SAVE_ATTEMPTS).flatMap((attempt: Partial<SaveAttempt> | null) => {
            if (!attempt || attempt.accountId !== userId || typeof attempt.sourceId !== "string" ||
                !attempt.sourceId || attempt.sourceId.length > 128 ||
                !hasSupportedSaveVersion(attempt.submitted)) return [];
            return [{ accountId: userId, sourceId: attempt.sourceId, submitted: sanitizeSave(attempt.submitted) }];
          })
        : undefined,
    };
  } catch { return null; }
}

function journalFor(userId: string, writer = CLOUD_SOURCE_ID) {
  return new BranchJournal(() => window.localStorage, SAVE_KEY, userId, writer, value => decodePendingSave(userId, value));
}
function writePendingSave(
  userId: string, save: SaveData, baseRevision: number,
  attempts: readonly SaveAttempt[] = [], savedAt = Date.now(), requiresChoice=false,
) {
  const snapshot = { save, baseRevision, savedAt, attempts } satisfies PendingSave;
  return !!journalFor(userId).write(snapshot,requiresChoice);
}
function removePendingSave(userId: string, acknowledged?: SaveData) {
  const journal = journalFor(userId), own = journal.readOwn();
  return !own || (!!acknowledged && !!own.pending && savesMatch(own.pending.save, acknowledged) && journal.acknowledge(own));
}
function updatePendingSaveIfCurrent(
  userId: string,
  expectedRevision: number,
  expectedSave: SaveData,
  update: (stored: PendingSave) => PendingSave | null,
) {
  const journal=journalFor(userId), entry=journal.readOwn(), stored=entry?.pending ?? null;
  if (!entry || !matchesPendingSnapshot(stored, expectedRevision, expectedSave)) return false;
  const next=update(stored);
  return next ? !!journal.update(entry,next) : journal.acknowledge(entry);
}

function readExistingLocalSave(userId: string): SaveData | null {
  try {
    const raw = localStorage.getItem(localSaveKey(userId));
    if (!raw) return null;
    const candidate: unknown = JSON.parse(raw);
    return hasSupportedSaveVersion(candidate) ? sanitizeSave(candidate) : null;
  } catch {
    return null;
  }
}

function reportLocalProgress(userId: string, save: SaveData) {
  (window as Window & { BLUE_ONE_PROGRESS?: (account: string, snapshot: unknown) => void }).BLUE_ONE_PROGRESS?.(userId, save);
}
function writeLocalSave(userId: string, save: SaveData, report=true): boolean {
  if(report)reportLocalProgress(userId, save);
  try {
    const raw=JSON.stringify(save);
    localStorage.setItem(localSaveKey(userId), raw);
    return localStorage.getItem(localSaveKey(userId))===raw;
  } catch { return false; }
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
  const writerLease = useAccountWriter(SAVE_KEY, user?.id);
  const [localWriteFailed, setLocalWriteFailed] = useState(false);
  const [conflictCopies, setConflictCopies] = useState<readonly BranchEntry<PendingSave>[]>([]);
  const [conflictCloud, setConflictCloud] = useState<GameSaveRow | null>(null);
  const lastCloudRef = useRef<GameSaveRow | null>(null);
  const [account, setAccount] = useState<CloudAccount | null>(null);
  const [initialSave, setInitialSave] = useState<SaveData | null>(null);
  const [gameRevision, setGameRevision] = useState(0);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginPending, setLoginPending] = useState(false);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [syncState, setSyncState] = useState<CloudSyncState>("saved");
  const [difficulty, setDifficulty] = useState(DEFAULT_DIFFICULTY);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const accountRef = useRef<CloudAccount | null>(null);
  const latestSaveRef = useRef<SaveData | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryAttemptRef = useRef(0);
  const saveVersionRef = useRef(0);
  const flushedVersionRef = useRef(0);
  const cloudRevisionRef = useRef(0);
  const ownAttemptsRef = useRef<readonly SaveAttempt[]>([]);
  const conflictRef = useRef(false);
  const promoInFlightRef = useRef(false);
  const enterBranchConflict = useCallback((userId: string, cloud?: GameSaveRow) => {
    const journal=journalFor(userId), own=journal.readOwn();
    // A copy which encountered a competing version must retain an explicit
    // decision barrier even if its sibling is later archived by another tab.
    if(own?.pending&&!own.requiresChoice&&!journal.requireChoice(own))setLocalWriteFailed(true);
    const scan = journal.scan();
    conflictRef.current=true;
    setConflictCopies(scan.leaves);
    setConflictCloud(cloud ?? lastCloudRef.current);
    setSyncState("conflict");
  }, []);
  const hasCompetingBranch = useCallback((userId: string) => {
    const j=journalFor(userId), scan=j.scan();
    // Unavailable storage is reported, not silently used as evidence of safety.
    return scan.invalid && !scan.unavailable || scan.leaves.length>1 || scan.leaves.some(e=>!j.isOwnKey(e.key) || e.requiresChoice);
  }, []);
  useEffect(() => {
    if (!account?.userId) return;
    const userId=account.userId;
    const changed=(event: StorageEvent) => {
      if (accountRef.current?.userId!==userId || !event.key || !journalFor(userId).affectsScan(event.key)) return;
      // An explicit choice in another live tab cannot silently discard this
      // visit's still-unsent in-memory state. Re-protect and freeze it.
      if(journalFor(userId).isCurrentOwnKey(event.key) && event.newValue===null && event.oldValue!==null &&
        hasUnflushedProgress(flushedVersionRef.current,saveVersionRef.current) && latestSaveRef.current) {
        setLocalWriteFailed(!writePendingSave(userId,latestSaveRef.current,cloudRevisionRef.current,ownAttemptsRef.current,Date.now(),true));
        enterBranchConflict(userId);return;
      }
      if (hasCompetingBranch(userId) || conflictRef.current) enterBranchConflict(userId);
    };
    window.addEventListener("storage",changed);
    return ()=>window.removeEventListener("storage",changed);
  }, [account?.userId, hasCompetingBranch, enterBranchConflict]);
  const flushInFlightRef = useRef<Promise<boolean> | null>(null);

  useEffect(()=>{
    if(!localWriteFailed||syncState==="saved")return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[localWriteFailed,syncState]);

  const refreshPromoCodes = useCallback(async () => {
    if (!accountRef.current?.isAdmin) return;
    const { data, error } = await getSupabaseClient()
      .from("promo_codes")
      .select("id, code, amount, created_at, redeemed_by, redeemed_at")
      .order("created_at", { ascending: false })
      .limit(200)
      .returns<PromoCodeRow[]>();
    if (!error) setPromoCodes((data ?? []).map(mapPromoCode));
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    let active = true;

    void supabase.auth.getUser()
      .then(({ data, error }) => {
        if (!active) return;
        if (error && !isAuthSessionMissingError(error)) {
          setLoginError("Не удалось проверить вход. Проверь соединение и повтори попытку.");
        } else {
          const user = data.user ?? null;
          setUser((current) => current?.id === user?.id ? current : user);
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoginError("Не удалось проверить вход. Проверь соединение и повтори попытку.");
        setAuthLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser((current) => current?.id === session?.user?.id ? current : session?.user ?? null);
      setAuthLoading(false);
      if (!session?.user) {
        accountRef.current = null;
        ownAttemptsRef.current = [];
        setAccount(null);
        setInitialSave(null);
        setPromoCodes([]);
        setDifficulty(DEFAULT_DIFFICULTY);
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user || writerLease.state === "checking" || writerLease.state === "busy") return;
    const supabase = getSupabaseClient();
    let active = true;
    const userId = user.id;

    async function loadCloudAccount() {
      setAuthLoading(true);
      setLoginError("");
      if (accountRef.current?.userId !== userId) {
        accountRef.current = null;
        ownAttemptsRef.current = [];
        setAccount(null);
        setInitialSave(null);
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);

      const [
        { data: profile, error: profileError },
        { data: cloudSave, error: saveError },
        { data: gameConfig },
      ] = await Promise.all([
        supabase.from("profiles")
          .select("id, username, is_admin")
          .eq("id", userId)
          .single<ProfileRow>(),
        supabase.from("game_saves")
          .select("user_id, save, revision, source_id")
          .eq("user_id", userId)
          .maybeSingle<GameSaveRow>(),
        supabase.from("game_config")
          .select("difficulty")
          .eq("id", true)
          .maybeSingle<GameConfigRow>(),
      ]);

      if (!active) return;
      if (profileError || !profile) {
        setLoginError("Профиль игрока не найден.");
        setAuthLoading(false);
        return;
      }
      if (saveError) {
        setLoginError("Не удалось загрузить облачный прогресс. Повторите попытку, данные не сброшены.");
        setAuthLoading(false);
        return;
      }
      if (!cloudSave) {
        // Absence of a row for an existing account is NOT permission to create an empty save.
        setLoginError("В Supabase отсутствует сохранение этого аккаунта. Автоматический сброс запрещён. Обратитесь к администратору.");
        setAuthLoading(false);
        return;
      }
      if (!hasSupportedSaveVersion(cloudSave.save)) {
        setLoginError("Облачное сохранение повреждено. Перезапись запрещена.");
        setAuthLoading(false);
        return;
      }

      if (hasNewerLocalSave(userId)) {
        setLoginError("На этом устройстве есть сохранение от более новой версии KNOPIK TAP. Обнови игру: перезапись локальных данных заблокирована.");
        setAuthLoading(false);
        return;
      }
      if (cloudSave.user_id !== userId || profile.id !== userId) {
        setLoginError("Сохранение не соответствует текущему аккаунту. Перезапись запрещена.");
        setAuthLoading(false); return;
      }
      const cloudData = sanitizeSave(cloudSave.save);
      const cloudRevision = Number(cloudSave.revision);
      if (!Number.isSafeInteger(cloudRevision) || cloudRevision < 0) {
        setLoginError("Некорректная ревизия облачного сохранения.");
        setAuthLoading(false); return;
      }
      const journal=journalFor(userId);
      let scan=journal.scan();
      if (scan.unavailable) {
        setLoginError("Не удалось проверить локальное сохранение. Проверь доступ к памяти и повтори загрузку.");
        setAuthLoading(false); return;
      }
      if (!scan.all.length) {
        const legacyLocal=readExistingLocalSave(userId);
        if (legacyLocal && !savesMatch(legacyLocal, cloudData)) {
          if (!journal.write({save:legacyLocal,baseRevision:cloudRevision===0?1:cloudRevision-1,savedAt:Date.now()})) {
            setLoginError("Не удалось защитить прежнюю локальную копию. Данные не перезаписаны.");
            setAuthLoading(false); return;
          }
          scan=journal.scan();
        }
      }
      const candidate=scan.leaves.length===1 ? scan.leaves[0] : null;
      let pending=candidate?.pending ?? null;
      let needsRecovery=false;
      let hasConflict=scan.invalid || scan.leaves.length>1 || scan.leaves.some(e=>e.requiresChoice);
      if (pending && candidate && !hasConflict) {
        const acknowledged=rebaseOwnAcknowledgement(cloudSave,pending);
        const decision=chooseCloudSave(cloudData,cloudRevision,acknowledged);
        // Same payload with a different source is not proof of our own upload
        // for independent v2 branches at an older base revision.
        const ambiguousEqual=decision==="cloud" && !candidate.legacy &&
          pending.baseRevision!==cloudRevision && acknowledged===pending;
        hasConflict=decision==="conflict" || ambiguousEqual;
        if (!hasConflict) {
          const adopted=journal.recover(candidate,acknowledged);
          if (!adopted) {
            setLoginError("Не удалось сохранить прежнюю локальную копию. Данные не сброшены.");
            setAuthLoading(false); return;
          }
          pending=adopted.pending;
          if (decision==="cloud") {
            if (pending && !journal.acknowledge(adopted)) hasConflict=true;
          } else needsRecovery=true;
        }
      }
      scan=journal.scan();
      if (scan.invalid || scan.leaves.length>1 || scan.leaves.some(e=>!journal.isOwnKey(e.key)||e.requiresChoice)) hasConflict=true;
      if (hasConflict) needsRecovery=false;
      const loadedSave=needsRecovery && pending ? pending.save : cloudData;
      lastCloudRef.current=cloudSave;
      setConflictCopies(hasConflict?scan.leaves:[]);
      setConflictCloud(hasConflict?cloudSave:null);
      setLocalWriteFailed(false);
      const nextAccount: CloudAccount = {
        userId: profile.id,
        username: profile.username,
        isAdmin: profile.is_admin,
      };

      accountRef.current = nextAccount;
      latestSaveRef.current = loadedSave;
      cloudRevisionRef.current = cloudRevision;
      ownAttemptsRef.current = needsRecovery ? pending?.attempts ?? [] : [];
      saveVersionRef.current = 0;
      flushedVersionRef.current = 0;
      conflictRef.current = hasConflict;
      retryAttemptRef.current = 0;
      // Legacy cache is authoritative only; queued state belongs to this branch.
      writeLocalSave(userId, cloudData);
      if (needsRecovery && pending) reportLocalProgress(userId, pending.save);
      setAccount(nextAccount);
      setInitialSave(loadedSave);
      setGameRevision((current) => current + 1);
      setSyncState(hasConflict ? "conflict" : needsRecovery ? "saving" : "saved");
      if (needsRecovery) {
        saveVersionRef.current = 1;
        // Resume the locally queued update only when its base revision is still current.
        queueMicrotask(() => { if (active) void flushProgressRef.current(); });
      }
      setDifficulty(clampDifficulty(gameConfig?.difficulty ?? DEFAULT_DIFFICULTY));

      if (nextAccount.isAdmin) {
        const { data: codes } = await supabase.from("promo_codes")
          .select("id, code, amount, created_at, redeemed_by, redeemed_at")
          .order("created_at", { ascending: false })
          .limit(200)
          .returns<PromoCodeRow[]>();
        if (active) setPromoCodes((codes ?? []).map(mapPromoCode));
      } else {
        setPromoCodes([]);
      }
      if (active) setAuthLoading(false);
    }

    void loadCloudAccount().catch(() => {
      if (!active) return;
      setLoginError("Не удалось загрузить данные из Supabase. Попробуй ещё раз.");
      setAuthLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user, writerLease.state]);

  const scheduleSaveRetry = useCallback(() => {
    if (conflictRef.current || retryTimerRef.current || !accountRef.current) return;
    // Do not let a previous throttle bypass exponential backoff on a bad network.
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    retryAttemptRef.current += 1;
    const delay = Math.min(
      SAVE_RETRY_MAX_MS,
      SAVE_RETRY_BASE_MS * 2 ** Math.min(5, retryAttemptRef.current - 1),
    );
    retryTimerRef.current = setTimeout(() => {
      retryTimerRef.current = null;
      void flushProgressRef.current();
    }, delay);
  }, []);

  const flushProgressRef = useRef<(drain?: boolean) => Promise<boolean>>(async () => false);
  const flushProgress = useCallback(async (drain = false): Promise<boolean> => {
    if (conflictRef.current) return false;
    const owner=accountRef.current;
    if (owner && hasCompetingBranch(owner.userId)) { enterBranchConflict(owner.userId); return false; }
    // Promotional rewards are a server-side write; normal auto-save must not race it.
    if (promoInFlightRef.current && !drain) return false;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = null;
    if (retryTimerRef.current && drain) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    if (flushInFlightRef.current) {
      const completed = await flushInFlightRef.current;
      if (drain && completed && hasUnflushedProgress(flushedVersionRef.current, saveVersionRef.current)) {
        return flushProgressRef.current(true);
      }
      return completed && !hasUnflushedProgress(flushedVersionRef.current, saveVersionRef.current);
    }

    const operation = (async (): Promise<boolean> => {
      let writes = 0;
      while (hasUnflushedProgress(flushedVersionRef.current, saveVersionRef.current)) {
        if (!drain && writes >= 1) break;
        writes += 1;
        const currentAccount = accountRef.current;
        const latestSave = latestSaveRef.current;
        const version = saveVersionRef.current;
        const expectedRevision = cloudRevisionRef.current;
        if (!currentAccount || !latestSave) return false;

        ownAttemptsRef.current = rememberSaveAttempt(ownAttemptsRef.current, {
          accountId: currentAccount.userId, sourceId: CLOUD_SOURCE_ID, submitted: latestSave,
        });
        if (!updatePendingSaveIfCurrent(currentAccount.userId, expectedRevision, latestSave, stored => ({
          ...stored, attempts: ownAttemptsRef.current,
        }))) {
          setLocalWriteFailed(!writePendingSave(currentAccount.userId,latestSave,expectedRevision,ownAttemptsRef.current));
        }
        setSyncState("saving");
        let response: { data: unknown; error: { message?: string } | null };
        try {
          response = await getSupabaseClient().rpc("save_game_progress", {
            new_save: latestSave,
            expected_revision: expectedRevision,
            save_source_id: CLOUD_SOURCE_ID,
          });
        } catch {
          // Fetch can reject directly in offline Safari, rather than returning
          // a Supabase error. The copy in localStorage must remain recoverable.
          if (accountRef.current !== currentAccount || cloudRevisionRef.current !== expectedRevision) return false;
          setSyncState("error");
          scheduleSaveRetry();
          return false;
        }

        if (accountRef.current !== currentAccount || cloudRevisionRef.current !== expectedRevision) return false;
        if (response.error || !response.data) {
          setSyncState("error");
          scheduleSaveRetry();
          return false;
        }

        const remote = response.data as GameSaveRow;
        if (remote.user_id !== currentAccount.userId) { setSyncState("error"); scheduleSaveRetry(); return false; }
        if (!isCommittedSave(remote, expectedRevision, CLOUD_SOURCE_ID, latestSave)) {
          const pending: PendingSave = {
            save: latestSaveRef.current ?? latestSave,
            baseRevision: expectedRevision,
            savedAt: Date.now(),
            attempts: ownAttemptsRef.current,
          };
          const acknowledged = rebaseOwnAcknowledgement(remote, pending);
          if (acknowledged !== pending) {
            // The earlier upload committed but its reply never reached this
            // page. Rebase newer local progress without replaying that upload.
            cloudRevisionRef.current = acknowledged.baseRevision;
            ownAttemptsRef.current = [];
            retryAttemptRef.current = 0;
            if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
            updatePendingSaveIfCurrent(
              currentAccount.userId, expectedRevision, acknowledged.save, stored => ({
                ...stored, baseRevision: acknowledged.baseRevision, attempts: undefined,
              }),
            );
            continue;
          }
          // No exact proof of our own previous upload. Leave this conflict
          // and the pending player's copy intact.
          enterBranchConflict(currentAccount.userId, remote);
          return false;
        }

        cloudRevisionRef.current = Number(remote.revision);
        lastCloudRef.current = remote;
        writeLocalSave(currentAccount.userId, sanitizeSave(remote.save), false);
        ownAttemptsRef.current = [];
        flushedVersionRef.current = version;
        retryAttemptRef.current = 0;
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
        if (version === saveVersionRef.current) {
          updatePendingSaveIfCurrent(currentAccount.userId, expectedRevision, latestSave, () => null);
          setLocalWriteFailed(false);
        } else if (latestSaveRef.current) {
          updatePendingSaveIfCurrent(
            currentAccount.userId, expectedRevision, latestSaveRef.current, stored => ({
              ...stored, baseRevision: cloudRevisionRef.current, attempts: undefined,
            }),
          );
        }
        if (conflictRef.current || hasCompetingBranch(currentAccount.userId)) {
          enterBranchConflict(currentAccount.userId, remote); return false;
        }
      }

      if (hasUnflushedProgress(flushedVersionRef.current, saveVersionRef.current)) {
        // One server write per regular interval prevents overlapping requests and
        // heat under heavy continuous taps. Explicit logout/reward drains all.
        if (shouldArmCloudSaveTimer(
          Boolean(saveTimerRef.current),
          Boolean(retryTimerRef.current),
          conflictRef.current,
        )) {
          saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null;
            void flushProgressRef.current();
          }, SAVE_DELAY_MS);
        }
        return false;
      }
      setSyncState("saved");
      return true;
    })();

    flushInFlightRef.current = operation;
    try {
      return await operation;
    } finally {
      if (flushInFlightRef.current === operation) flushInFlightRef.current = null;
    }
  }, [scheduleSaveRetry, hasCompetingBranch, enterBranchConflict]);

  flushProgressRef.current = flushProgress;

  const saveProgress = useCallback((save: SaveData) => {
    const currentAccount = accountRef.current;
    if (!currentAccount) return;
    const nextSave = sanitizeSave(save);
    if (latestSaveRef.current && savesMatch(nextSave, latestSaveRef.current)) return;
    latestSaveRef.current = nextSave;
    reportLocalProgress(currentAccount.userId, nextSave);
    setLocalWriteFailed(!writePendingSave(currentAccount.userId,nextSave,cloudRevisionRef.current,ownAttemptsRef.current,Date.now(),conflictRef.current));
    saveVersionRef.current += 1;
    // Preserve the last pending state when Game unmounts on a local conflict.
    if (conflictRef.current || hasCompetingBranch(currentAccount.userId)) {
      enterBranchConflict(currentAccount.userId);
      return;
    }
    setSyncState("saving");
    // A fixed throttle, NOT a trailing debounce: continuous tapping uploads
    // regularly rather than postponing the first network write forever.
    if (shouldArmCloudSaveTimer(
      Boolean(saveTimerRef.current),
      Boolean(retryTimerRef.current),
      conflictRef.current,
    ) && !promoInFlightRef.current) {
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        void flushProgress();
      }, SAVE_DELAY_MS);
    }
  }, [flushProgress, hasCompetingBranch, enterBranchConflict]);

  const downloadLocalPending = useCallback(() => {
    const current=accountRef.current, latest=latestSaveRef.current;
    if(!current || !latest)return;
    const pending={save:latest,baseRevision:cloudRevisionRef.current,savedAt:Date.now(),attempts:ownAttemptsRef.current};
    downloadSnapshot(JSON.stringify(pending,null,2), "knopik-"+current.username+"-unsynced.json");
  }, []);

  const resolveConflict = useCallback(async (selected: BranchEntry<PendingSave> | null) => {
    const current=accountRef.current;
    if(!current || recoveryPending)return;
    const journal=journalFor(current.userId);
    setRecoveryPending(true);setRecoveryError("");
    try {
      const {data:row,error}=await getSupabaseClient().from("game_saves")
        .select("user_id, save, revision, source_id").eq("user_id",current.userId).single<GameSaveRow>();
      if(error || !row || row.user_id!==current.userId || !hasSupportedSaveVersion(row.save) ||
          !Number.isSafeInteger(Number(row.revision)))throw new Error("Не удалось проверить облачное сохранение.");
      if(accountRef.current!==current)return;
      if(!conflictCloud || conflictCloud.user_id!==current.userId || Number(conflictCloud.revision)!==Number(row.revision) ||
          !savesMatch(conflictCloud.save,row.save)){
        enterBranchConflict(current.userId,row);
        throw new Error("Облачная копия изменилась. Проверь версии и выбери ещё раз.");
      }
      const scan=journal.scan();
      if(scan.unavailable)throw new Error("Не удалось проверить локальные копии.");
      if(scan.leaves.length!==conflictCopies.length || scan.leaves.some(e=>!conflictCopies.some(c=>c.key===e.key&&c.raw===e.raw))){
        enterBranchConflict(current.userId,row);throw new Error("Локальная копия изменилась. Проверь версии ещё раз.");
      }
      if(selected && (!selected.pending || !scan.leaves.some(e=>e.key===selected.key&&e.raw===selected.raw)))throw new Error("Выбранная копия изменилась.");
      if(localWriteFailed && latestSaveRef.current) {
        if(!writePendingSave(current.userId,latestSaveRef.current,cloudRevisionRef.current,ownAttemptsRef.current,Date.now(),true))
          throw new Error("Не удалось записать последние изменения. Скачай копию до выхода; выбор пока заблокирован.");
        setLocalWriteFailed(false);enterBranchConflict(current.userId,row);
        throw new Error("Последняя копия сохранена. Проверь версии и выбери ещё раз.");
      }
      if(selected && !window.confirm("Восстановить выбранную локальную копию в Supabase? Облачная версия будет заменена, остальные копии сохранены в архиве."))return;
      const receipts=journal.archive(scan.all);
      if(!receipts)throw new Error("Не удалось сохранить резервные копии. Скачай их перед продолжением; данные не удалены.");
      let checkpoint=sanitizeSave(row.save);
      let restoreJournal: ReturnType<typeof journalFor> | null=null;
      let restoreEntry: BranchEntry<PendingSave> | null=null;
      if(selected?.pending) {
        // Manual choice gets its own durable attempt; a lost reply can't erase
        // previously unresolved copies or authorize an unrelated write.
        restoreJournal=journalFor(current.userId,CLOUD_SOURCE_ID+"-restore-"+Date.now());
        const revision=Number(row.revision);
        restoreEntry=restoreJournal.recover(selected,{
          save:selected.pending.save,baseRevision:revision,savedAt:Date.now(),
          attempts:[{accountId:current.userId,sourceId:CLOUD_SOURCE_ID,submitted:selected.pending.save}],
        });
        if(!restoreEntry)throw new Error("Не удалось записать копию перед восстановлением.");
        const {data,error:writeError}=await getSupabaseClient().rpc("save_game_progress",{
          new_save:selected.pending.save,expected_revision:revision,save_source_id:CLOUD_SOURCE_ID,
        });
        const response=data as GameSaveRow;
        if(accountRef.current!==current)return;
        if(writeError || !response || response.user_id!==current.userId ||
            !isCommittedSave(response,revision,CLOUD_SOURCE_ID,selected.pending.save)){
          enterBranchConflict(current.userId);
          throw new Error("Облачная версия не подтверждена. Локальные копии сохранены.");
        }
        checkpoint=sanitizeSave(response.save); lastCloudRef.current=response;
      }
      const afterArchive=journal.scan();
      const known=[...scan.all,...(restoreEntry?[restoreEntry]:[])];
      if(afterArchive.unavailable || afterArchive.all.some(e=>!known.some(k=>k.key===e.key&&k.raw===e.raw))) {
        enterBranchConflict(current.userId,lastCloudRef.current??row);
        throw new Error("Появилась другая локальная копия. Проверь версии снова.");
      }
      if(!writeLocalSave(current.userId,checkpoint))throw new Error("Не удалось обновить локальный указатель. Копии не удалены.");
      if(!journal.removeArchived(receipts)){
        enterBranchConflict(current.userId,lastCloudRef.current??row);
        throw new Error("Не удалось надёжно завершить выбор: локальные данные могли измениться или недостаточно места. Проверь доступные копии и повтори.");
      }
      if(restoreJournal&&restoreEntry)restoreJournal.acknowledge(restoreEntry);
      window.location.reload();
    } catch(err){setRecoveryError(err instanceof Error?err.message:"Не удалось восстановить сохранение.");}
    finally{setRecoveryPending(false);}
  }, [recoveryPending,conflictCopies,conflictCloud,enterBranchConflict,localWriteFailed]);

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
      .from("promo_codes")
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
      .from("game_config")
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
    if (promoInFlightRef.current) return { message: "Начисление уже выполняется." };
    const normalizedCode = normalizePromoCode(code);
    if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) {
      return { message: "Проверь формат промокода." };
    }

    promoInFlightRef.current = true;
    try {
      if (!await flushProgress(true)) {
        return { message: "Сначала дождись сохранения прогресса в облако." };
      }
      const versionBeforeReward = saveVersionRef.current;
      const { data, error } = await getSupabaseClient().rpc("redeem_promo_code", {
        promo_code: normalizedCode,
      });
      if (accountRef.current?.userId !== currentAccount.userId) {
        return { message: "Аккаунт изменился — проверь баланс после входа." };
      }
      if (error) return { message: error.message || "Не удалось применить промокод." };

      const result = data as { amount?: unknown; save?: unknown } | null;
      const amount = typeof result?.amount === "number" ? Math.max(0, Math.floor(result.amount)) : 0;
      if (!amount || !hasSupportedSaveVersion(result?.save)) {
        return { message: "Не удалось проверить ответ сервера. Обнови страницу для сверки баланса." };
      }

      const serverSave = sanitizeSave(result!.save);
      cloudRevisionRef.current += 1; // Promo RPC atomically advances cloud revision.
      if (saveVersionRef.current !== versionBeforeReward && latestSaveRef.current) {
        // Taps made while the reward RPC was in flight must survive. The
        // promotional amount is merged into the newest local save, then
        // re-uploaded with the server's new revision.
        const local = latestSaveRef.current;
        const combined = sanitizeSave({
          ...local,
          walletCoins: Math.min(Number.MAX_SAFE_INTEGER, local.walletCoins + amount),
        });
        latestSaveRef.current = combined;
        saveVersionRef.current += 1;
        reportLocalProgress(currentAccount.userId, combined);
        setLocalWriteFailed(!writePendingSave(currentAccount.userId, combined, cloudRevisionRef.current));
        setSyncState("saving");
      } else {
        latestSaveRef.current = serverSave;
        writeLocalSave(currentAccount.userId, serverSave);
        removePendingSave(currentAccount.userId,serverSave);
        saveVersionRef.current += 1;
        flushedVersionRef.current = saveVersionRef.current;
        setSyncState("saved");
      }
      return { amount, message: `Начислено ${amount.toLocaleString("ru-RU")} монет.` };
    } catch {
      return { message: "Ошибка соединения. Проверь баланс после восстановления связи." };
    } finally {
      promoInFlightRef.current = false;
      if (!conflictRef.current && hasUnflushedProgress(flushedVersionRef.current, saveVersionRef.current)) {
        if (shouldArmCloudSaveTimer(
          Boolean(saveTimerRef.current),
          Boolean(retryTimerRef.current),
          conflictRef.current,
        )) {
          saveTimerRef.current = setTimeout(() => {
            saveTimerRef.current = null;
            void flushProgressRef.current();
          }, SAVE_DELAY_MS);
        }
      }
    }
  }, [flushProgress]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") void flushProgress();
    };
    const handlePageHide = () => void flushProgress();
    const handleOnline = () => { if (!conflictRef.current) void flushProgress(); };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("online", handleOnline);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("online", handleOnline);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [flushProgress]);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = usernameToEmail(username);
    if (!email) {
      setLoginError("Логин должен содержать от 3 до 32 латинских букв или цифр.");
      return;
    }
    setLoginPending(true);
    setLoginError("");
    try {
      const { error } = await getSupabaseClient().auth.signInWithPassword({
        email,
        password,
      });
      if (error) setLoginError("Неверный логин или пароль.");
    } catch {
      setLoginError("Не удалось подключиться к серверу авторизации.");
    } finally {
      setLoginPending(false);
    }
  }

  const signOut = useCallback(async () => {
    if (!await flushProgress(true)) {
      setSyncState(conflictRef.current ? "conflict" : "error");
      return; // Don't sign out while there are uncommitted changes.
    }
    await getSupabaseClient().auth.signOut();
  }, [flushProgress]);

  if(user && writerLease.state==="busy"){
    return <main className="auth-screen branch-recovery-screen"><section className="auth-card branch-recovery-card" role="alert">
      <h1>Игра уже открыта в другой вкладке</h1>
      <p>Чтобы не потерять прогресс этого аккаунта, закрой первую вкладку и повтори вход.</p>
      <button type="button" onClick={writerLease.retry}>Повторить</button>
      {process.env.NEXT_PUBLIC_BLUE_LAUNCHER==="true" ? <ExitGameButton/> : <button type="button" onClick={()=>void getSupabaseClient().auth.signOut()}>Выйти из аккаунта</button>}
    </section></main>;
  }
  if (authLoading || (user && writerLease.state==="checking")) {
    return (
      <main className="auth-screen">
        <div className="auth-loader" aria-label="Загрузка профиля" />
      </main>
    );
  }

  if (user && syncState === "conflict" && account?.userId===user.id) {
    return (
      <main className="auth-screen branch-recovery-screen">
        <section className="auth-card branch-recovery-card" role="alert">
          <p className="auth-kicker">KNOPIK · ЗАЩИТА ДАННЫХ</p>
          <h1>Обнаружены два разных сохранения</h1>
          <p>Есть разные локальные копии либо изменилась облачная версия. Автоматическое сохранение остановлено, чтобы защитить прогресс.</p>
          <p>Закрой другие вкладки игры, скачай важные копии и выбери нужную. Копии не объединяются автоматически.</p>
          {conflictCloud && <p>Облачная версия {conflictCloud.revision}: {sanitizeSave(conflictCloud.save).walletCoins.toLocaleString("ru-RU")} KC, сейф {sanitizeSave(conflictCloud.save).vaultCoins.toLocaleString("ru-RU")}, {sanitizeSave(conflictCloud.save).totalTaps.toLocaleString("ru-RU")} тапов.</p>}
          <BranchChoices entries={conflictCopies} disabled={recoveryPending} restore={entry=>void resolveConflict(entry)} filename={"knopik-"+account.username+"-unsynced"}/>
          {localWriteFailed && <p>Не удалось записать все последние изменения. <button type="button" onClick={downloadLocalPending}>Скачать последнюю копию</button></p>}
          <button type="button" disabled={recoveryPending} onClick={()=>void resolveConflict(null)}>Продолжить с облачной версией</button>
          {recoveryError && <p className="auth-error" role="alert">{recoveryError}</p>}
          <p>Восстановление заменит текущий облачный прогресс только после вашего подтверждения. Предыдущая версия останется в закрытом архиве.</p>
        </section>
      </main>
    );
  }

  if (user && !authLoading && loginError && !account) {
    return (
      <main className="auth-screen">
        <section className="auth-card" role="alert">
          <p className="auth-kicker">KNOPIK · ОБЛАЧНЫЙ ПРОГРЕСС</p>
          <h1>Сохранение не загружено</h1>
          <p>{loginError}</p>
          <button type="button" onClick={() => window.location.reload()}>Повторить загрузку</button>
          {process.env.NEXT_PUBLIC_BLUE_LAUNCHER === "true" ? <ExitGameButton /> : <button type="button" onClick={() => void getSupabaseClient().auth.signOut()}>Выйти из аккаунта</button>}
        </section>
      </main>
    );
  }

  if (!user || !account || account.userId!==user.id || !initialSave) {
    if (process.env.NEXT_PUBLIC_BLUE_LAUNCHER === "true") {
      const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").split("/games/")[0];
      return (
        <main className="auth-screen">
          <section className="auth-card">
            <h1>Вход в Knopik Tap</h1>
            <p>{loginError || "Откройте игру из своего аккаунта в BLUE Launcher."}</p>
            <a href={`${base}/?game=knopik-tap`} target="_top">В BLUE Launcher</a>
          </section>
        </main>
      );
    }
    return (
      <main className="auth-screen">
        <form className="auth-card" onSubmit={submitLogin}>
          <p className="auth-kicker">KNOPIK TAP</p>
          <h1>Вход в игру</h1>
          <p>Войди в профиль — прогресс загрузится из облака.</p>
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
          {loginError && <p className="auth-error" role="alert">{loginError}</p>}
          <button type="submit" disabled={loginPending}>
            {loginPending ? "Входим…" : "Войти"}
          </button>
        </form>
      </main>
    );
  }

  return <>
    {localWriteFailed && syncState!=="saved" && syncState!=="conflict" && <div className="cloud-save-warning branch-storage-warning" role="alert">
      <span>Не удалось записать локальную копию. Скачай прогресс до выхода.</span>
      <button type="button" onClick={downloadLocalPending}>Скачать копию</button>
      <button type="button" onClick={()=>void flushProgress()}>Повторить</button>
    </div>}
    {children({
    account,
    initialSave,
    gameKey: `${account.userId}:${gameRevision}`,
    syncState: localWriteFailed && syncState !== "saved" && syncState !== "conflict" ? "unsaved" : syncState,
    difficulty,
    promoCodes,
    saveProgress,
    retrySave: flushProgress,
    downloadPendingCopy: downloadLocalPending,
    refreshPromoCodes,
    updateDifficulty,
    createPromoCode,
    redeemPromoCode,
    signOut,
  })}
  </>;
}
