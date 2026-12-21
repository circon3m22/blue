import { sanitizeSave, type SaveData } from "./game-logic.ts";

// A receipt is recorded before the request can leave this device. It is not
// permission to overwrite a cloud record: the whole submitted snapshot, source
// and immediately following revision must all match the authoritative record.
export const MAX_SAVE_ATTEMPTS = 4;
export type SaveAttempt = { accountId: string; sourceId: string; submitted: SaveData };

export type UnsyncedSave = {
  save: SaveData;
  baseRevision: number;
  savedAt: number;
  attempts?: readonly SaveAttempt[];
};

export type CloudSaveDecision = "cloud" | "recover-local" | "conflict";

export function savesMatch(left: unknown, right: unknown): boolean {
  return JSON.stringify(sanitizeSave(left)) === JSON.stringify(sanitizeSave(right));
}

/** Never silently upload a local state based on a stale cloud revision. */
export function chooseCloudSave(
  currentCloud: unknown,
  currentRevision: number,
  pending: UnsyncedSave | null,
): CloudSaveDecision {
  if (!pending || savesMatch(pending.save, currentCloud)) return "cloud";
  return pending.baseRevision === currentRevision ? "recover-local" : "conflict";
}

/** An RPC can return the current row after a conflict; the returned row isn't necessarily ours. */
export function isCommittedSave(
  remote: { revision: number; source_id: string | null; save: unknown },
  expectedRevision: number,
  sourceId: string,
  submittedSave: unknown,
): boolean {
  return Number(remote.revision) === expectedRevision + 1 &&
    remote.source_id === sourceId &&
    savesMatch(remote.save, submittedSave);
}

export function matchesPendingSnapshot(
  stored: UnsyncedSave | null,
  expectedRevision: number,
  expectedSave: unknown,
): stored is UnsyncedSave {
  return stored?.baseRevision === expectedRevision && savesMatch(stored.save, expectedSave);
}

export function rememberSaveAttempt(attempts: readonly SaveAttempt[], next: SaveAttempt): readonly SaveAttempt[] {
  if (attempts.some(attempt => attempt.accountId === next.accountId && attempt.sourceId === next.sourceId &&
    savesMatch(attempt.submitted, next.submitted))) return attempts;
  // Retain the earliest upload: it could have committed even if several
  // later replies were also lost. Limit how much we store in one pending row.
  return attempts.length < MAX_SAVE_ATTEMPTS ? [...attempts, next] : [
    attempts[0], ...attempts.slice(-(MAX_SAVE_ATTEMPTS - 2)), next,
  ];
}

function matchesExactJson(expected: unknown, actual: unknown): boolean {
  if (expected === actual) return true;
  if (!expected || !actual || typeof expected !== "object" || typeof actual !== "object" ||
      Array.isArray(expected) || Array.isArray(actual)) return false;
  const keys = Object.keys(expected);
  if (keys.length !== Object.keys(actual).length) return false;
  const left = expected as Record<string, unknown>, right = actual as Record<string, unknown>;
  return keys.every(key => Object.hasOwn(right, key) && matchesExactJson(left[key], right[key]));
}

export function rebaseOwnAcknowledgement(
  remote: { user_id: string; revision: number; source_id: string | null; save: unknown },
  pending: UnsyncedSave,
): UnsyncedSave {
  if (!pending.attempts?.some(attempt => (
    attempt.accountId === remote.user_id &&
      isCommittedSave(remote, pending.baseRevision, attempt.sourceId, attempt.submitted) &&
      matchesExactJson(attempt.submitted, remote.save)
  ))) return pending;
  return { save: pending.save, baseRevision: Number(remote.revision), savedAt: pending.savedAt };
}
