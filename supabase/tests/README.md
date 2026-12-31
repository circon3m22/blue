# GO2 cloud progress SQL (synthetic)

The cloud migration is additive. It does not import unowned browser data or create an AURA balance. The client must hydrate the signed-in account before play and import a legacy save only after explicit user choice, with CAS revision 0. Subsequent writes use the latest acknowledged **server** revision and a new UUID; retry an interrupted request with its original expected revision, UUID and payload. On a conflict, preserve the local draft and resolve against the server copy; never overwrite it automatically. All three progression branches are stored as untrusted user data (not verified achievements or currency).

Run locally:

```sh
cd supabase/tests
npm ci
npm run test:go2
```

Tests use an isolated in-memory PostgreSQL engine and synthetic accounts/roles. No Supabase connection or real records are used. They test the RPC entry points, default-deny grants and RLS, cloud-only save/load, CAS, receipt replay, account separation, format and size validation, and absence of wallet access or credits. This is not a live PostgREST integration or concurrent network test.

RPCs:
- `blue_go2_load()`: revision 0 and save null for an unused account.
- `blue_go2_save(p_expected_revision bigint,p_request_id uuid,p_save jsonb)`: status applied/conflict, revision, save, updated_at, fresh.

The server uses the authenticated UID only. Maximum canonical UTF-8 envelope is 4 MiB; branches are campaign/replay/creative, at most 512 keys each, all bounded GO2 progress strings, excluding local writer/backup metadata. Receipts store only a SHA-256 digest and metadata, not copies of saves. The newest 2048 applied revision receipts per account remain exact on retry; older retries conflict by CAS and cannot overwrite a newer save. The indexed receipt pruning never deletes progression. Production request-rate limits should be reviewed before exposing this API to broad traffic.

## Campaign doubloons → shared AURA (GO1-style trust)

Run the isolated tests with:

```sh
npm run test:go2:exchange
```

This migration follows the agreed GO1-style economy: campaign progress is
submitted by the client, not server-simulated. A player with a modified browser
can forge cloud doubloon earnings; **the migration does not provide economic
anti-cheat or trusted proof of gameplay.** It does prevent ordinary stale
saves, duplicate request delivery, concurrent-device conflicting revisions,
negative/fractional balances, overspending and mismatched account access from
creating extra exchange credit. A true anti-fraud system requires server-owned
reward validation. No generic reward/grant endpoint is introduced.

The client pauses play and drains its cloud CAS queue before calling:
- `get_go2_exchange_status()`: canonical campaign `doubloons`, shared
  `aura`, `rate:10`, server `revision`, `mode`, `valid`.
- `exchange_go2_doubloons(p_units integer,p_request_id uuid,p_expected_revision bigint)`:
  one atomic transaction with a fixed 10× cost. Response includes
  `status` (applied/conflict/insufficient/limit/not_campaign/invalid_save),
  current canonical `save,revision,updated_at,doubloons,aura,mode,valid`,
  `rate,delta,spent,exchange_id,fresh,applied_revision`.

The debit acts on the current campaign journal, not creative or chapter
replays. Every existing island campaign slot snapshot carries the same
remaining campaign balance after exchange; winter snapshots have no journal,
and malformed un-loadable snapshots are not deleted. The client must
preserve the current campaign wallet when loading a historical slot and
adopt the server-mutated envelope without submitting a stale draft.
The existing CAS revision and save receipt are changed in the same
transaction as the debit, AURA credit and durable wallet operation receipt.
Retry the same request UUID and expected revision if the acknowledgement
is lost. A duplicate response reports the original debit effect and
`applied_revision` but returns the current cloud head and balances; never
overwrite newer play or credit again from a historical acknowledgement.
Save receipt pruning does not prune the shared AURA operation receipt.

Synthetic tests include overdraw, fabricated/malformed client save handling
within the stated trust model, old snapshot restore, request reuse across
old BLUE actions, account isolation, two competing callers with the same
expected revision, late replay after receipt pruning, and transaction rollback
when writing the exchange receipt fails. PGlite serializes its local calls;
independent real network-concurrency and physical-device integration are
separate from these tests.
