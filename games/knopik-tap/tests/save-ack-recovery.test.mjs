import assert from "node:assert/strict";
import test from "node:test";
import {
  chooseCloudSave, matchesPendingSnapshot, MAX_SAVE_ATTEMPTS, rebaseOwnAcknowledgement, rememberSaveAttempt,
} from "../app/save-sync-protocol.ts";

import { createDefaultSave } from "../app/game-logic.ts";

const accountId = "synthetic-player-A";
const sameTab = "prior-native-tab";
const submitted = { ...createDefaultSave(), totalTaps: 57, bestStreak: 10, questIndex: 0 };
const queued = { ...submitted, totalTaps: 60, bestStreak: 13 };
const attempt = { accountId, sourceId: sameTab, submitted };
const pending = { save: queued, baseRevision: 31, savedAt: 13, attempts: [attempt] };
const row = { user_id: accountId, source_id: sameTab, revision: 32, save: submitted };

test("only the exact own lost acknowledgement rebases the newer pending save", () => {
  const recovered = rebaseOwnAcknowledgement(row, pending);
  assert.deepEqual(recovered, { save: queued, baseRevision: 32, savedAt: 13 });
  assert.equal(chooseCloudSave(row.save, row.revision, recovered), "recover-local");
  assert.equal(rebaseOwnAcknowledgement({ ...row, revision: 33 }, recovered), recovered);
});

test("a real competing tab is not accepted even with exactly the same payload", () => {
  const another = { ...row, source_id: "another-tab" };
  assert.equal(rebaseOwnAcknowledgement(another, pending), pending);
  assert.equal(chooseCloudSave(another.save, another.revision, pending), "conflict");
});

test("the full snapshot must match, even for the same source and next revision", () => {
  const unexpected = { ...row, save: { ...submitted, bestStreak: 11 } };
  assert.equal(rebaseOwnAcknowledgement(unexpected, pending), pending);
  assert.equal(chooseCloudSave(unexpected.save, unexpected.revision, pending), "conflict");
});

test("further advances, copied receipts from another account, and legacy queues stay protected", () => {
  assert.equal(rebaseOwnAcknowledgement({ ...row, revision: 33 }, pending), pending);
  assert.equal(rebaseOwnAcknowledgement({ ...row, user_id: "other-player" }, pending), pending);
  const old = { save: queued, baseRevision: 31, savedAt: 13 };
  assert.equal(rebaseOwnAcknowledgement(row, old), old);
  assert.equal(chooseCloudSave(row.save, row.revision, old), "conflict");
});

test("receipts are deduplicated and bounded without forgetting the first uncertain upload", () => {
  let receipts = rememberSaveAttempt([], attempt);
  assert.equal(rememberSaveAttempt(receipts, { ...attempt }), receipts);
  for (let taps = 58; taps <= 80; taps++) {
    receipts = rememberSaveAttempt(receipts, { ...attempt, submitted: { ...submitted, totalTaps: taps } });
  }
  assert.equal(receipts.length, MAX_SAVE_ATTEMPTS);
  assert.equal(receipts[0], attempt);
  assert.equal(receipts.at(-1).submitted.totalTaps, 80);
  assert.equal(rebaseOwnAcknowledgement(row, { ...pending, attempts: receipts }).baseRevision, 32);
});

test("an older acknowledgement cannot clear or rebase a newer pending snapshot", () => {
  assert.equal(matchesPendingSnapshot(pending, 31, queued), true);
  assert.equal(matchesPendingSnapshot(pending, 31, submitted), false);
  assert.equal(matchesPendingSnapshot(pending, 30, queued), false);
  assert.equal(matchesPendingSnapshot({ ...pending, baseRevision: 32 }, 31, queued), false);
  assert.equal(matchesPendingSnapshot(null, 31, queued), false);
});

test("an omitted default-valued field or added field is not an exact submitted snapshot", () => {
  const { foodCount, ...missing } = submitted;
  assert.equal(foodCount, 0);
  assert.equal(rebaseOwnAcknowledgement({ ...row, save: missing }, pending), pending);
  assert.equal(rebaseOwnAcknowledgement({ ...row, save: { ...submitted, extra: true } }, pending), pending);
  const reordered = Object.fromEntries(Object.entries(submitted).reverse());
  assert.equal(rebaseOwnAcknowledgement({ ...row, save: reordered }, pending).baseRevision, 32);
});
