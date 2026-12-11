# Admin Backup & Migrasi — preflight, not a backup button

This document records the reviewed state of the Admin Panel entry
`/dashboard/admin-panel` → **Backup & Migrasi**. It is deliberately read-only:
the panel reads one aggregate document, shows state, and hands the operator
official commands to copy. It never exports, imports, deletes, resumes a cron,
or changes an environment variable.

## What the slice does

- Server query: `convex/admin/backupPreflight.ts` →
  `getBackupPreflight`, guarded by `requireSuperAdmin`. Non-super-admins and
  unauthenticated callers are rejected server-side; hiding the tab is UX only.
- UI: `frontend/slices/admin-panel/components/BackupPanel.tsx`, lazy-loaded
  inside `AdminPanel.tsx`, rendered only for the super-admin.
- Read cost: one indexed `adminStats` singleton read. No `users`, `files`,
  `cvs`, or any table scan. No row records, file names, emails, or secrets.
- The aggregate card distinguishes **missing** (`computedAt: null`: the cron
  has never written the singleton) from a real zero. It labels a rollup older
  than two hours as **stale** and shows `computedAt` in deterministic UTC.
- The source badge compares `NEXT_PUBLIC_CONVEX_URL` (build config) with
  `CONVEX_CLOUD_ORIGIN`/`CONVEX_CLOUD_URL` (backend config). No hostname is
  hardcoded; if either side is missing the state is **not verified**.
- The historical backup status is **not connected / check dashboard**. The
  panel has no receipt source, and a historical archive can expire, so it does
  not claim `done`.
- The panel warns that aggregate counts are **not** migration validation.

## Live endpoint trace (2026-12-10)

Traced without authentication, without reading rows, and without using any
secret:

| Evidence | Result |
|---|---|
| `https://careerpack.org/` response headers (CSP) | names `accomplished-vole-302.ap-southeast-2.convex.cloud` / `.site` |
| Public HTML build asset | contains the same `accomplished-vole-302` host |
| `GET https://accomplished-vole-302.ap-southeast-2.convex.site/api/health` | HTTP 200, `ok=true`, `db=true`, `auth=true` |
| `GET https://savory-oyster-802.convex.site/api/health` | HTTP 500 `Server Error` |
| Repo pin `.github/workflows/cloudflare-deploy.yml` | `savory-oyster-802.convex.cloud` / `.site` |
| Historical `savory-oyster-802` snapshot (owner-reported, 2026-12-10) | completed with file storage; deployment still paused; archive may expire |

Conclusion: the deployed public build and the repo pin disagree. Do **not**
assume that means a different database or data loss; it means the pin in the
workflow is not evidence of what the live frontend calls. Re-trace before any
cutover.

These dated hostnames and the historical snapshot note are **handoff evidence
only**. The runtime panel derives origins from configuration and never
hardcodes a hostname or a `done` backup status. Without a receipt source it
shows **not connected / check dashboard**, because a historical archive can
expire.

This trace records endpoints only. It does not prove table cardinality, row
counts, or data freshness.

## Why the dashboard count can differ from table metadata

`convex/admin/queries.ts` → `getOverview` reads the denormalized `adminStats`
singleton written hourly by `convex/crons.ts` → `admin-stats-aggregator`. It
does not count `users` live. `computedAt` is the rollup timestamp.

So an admin UI count and a table-metadata count can differ while pointing at
the same deployment. Possible causes:

- the aggregator has not run yet on this deployment (`adminStats` missing);
- the rollup is stale (older than the hourly cadence);
- the table metadata and the rollup were sampled at different times.

The UI now renders `—` when no aggregate exists and labels a stale rollup with
`computedAt`. It never substitutes a fresh-looking `0` for “never counted”.
The exact live row count is intentionally **not** read by this slice; verify it
through Convex metadata/dashboard with owner authorization, not by dumping rows.

## Restore-before-cutover rule

No source environment is changed and no cutover happens until all of these are
true:

1. An export archive exists outside the repo, owner-only, with file storage.
2. The archive passed the repo's integrity checks (table manifest + every JSON
   line parses). `scripts/backup-prod.sh` already does this and prunes only
   after a valid archive exists.
3. A throwaway, isolated Convex deployment is proven empty.
4. The archive imports into that empty deployment **without** `--replace-all`.
5. An export back out of the isolated deployment matches the source archive
   table by table, including storage blobs.
6. The owner reviews the report and explicitly approves the env cutover.

Do not import over production. Do not use `--replace-all` outside a throwaway.
Do not pause/resume production crons as part of a “backup”: the schedule
contains pruning and deletion jobs (demo users, old jobs, append-only tables,
auth revocations), so a Resume can destroy data that a paused period preserved.

## Outside-Convex runner queue (deferred)

The panel shows this plan but executes none of it. A private runner outside
Convex is the only intended executor:

| Step | Status |
|---|---|
| Historical backup: not connected; check dashboard/owner receipt (archive may expire) | manual |
| Verify the live endpoint from build configuration, not a hardcoded hostname | manual |
| Owner approves the backup window and cutover target | owner gate |
| Runner exports the explicit target with file storage | deferred |
| Archive is stored owner-only outside the repo and encrypted if it leaves the host | deferred |
| Throwaway deployment is created and schema is pushed | deferred |
| Import into the empty deployment, export back, compare | deferred |
| Frontend env cutover after owner review | blocked |

Official commands (copied from the repo's existing backup recipe; the panel
shows the same strings). The export target is an explicit placeholder, not a
default to the historical self-hosted env:

```bash
PROD_ENV_FILE=<ENV_FILE> ./scripts/backup-prod.sh
bunx convex dev --once --configure new --team <TEAM> --project <THROWAWAY>
bunx convex import --env-file <ISOLATED_ENV> <ARCHIVE>.zip
bunx convex export --env-file <ISOLATED_ENV> --include-file-storage --path roundtrip.zip
curl -fsS https://<ISOLATED_SITE>/api/health
```

No command is run by the panel, and no shell execution is exposed through
Convex.

## Tests

- `convex/_shared/adminAggregate.test.ts` — missing vs fresh vs stale,
  boundary, real zero, deterministic labels.
- `convex/admin/queries.test.ts` — `hasAggregate`, stale `computedAt`
  preservation, and `getBackupPreflight` role gate (unauthenticated,
  role=admin non-super-admin, super-admin).
- `frontend/slices/admin-panel/lib/backupPreflight.test.ts` — pinned / drift /
  unknown badge state and the missing/stale/fresh labels the UI uses.

There is no JSX or visual test for the report; the state logic it renders is
covered by the pure helpers above. Do not claim a rendered-UI test.

## Out of scope

- Running a backup, import, restore, cutover, or cron Resume.
- Reading or displaying row records, emails, file names, or secrets.
- Changing credentials, billing, deployment state, or production data.
- Replacing the existing `docs/db-backup.md` recipe or `scripts/backup-prod.sh`;
  this slice links to them instead of duplicating them.
