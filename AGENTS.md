# CareerPack

Career-pack builder: a Next.js frontend on a Convex backend, with per-feature docs under `docs/`.

## The authoritative contract is `CLAUDE.md`

This repo's full agent contract lives in `CLAUDE.md` (222 lines) and `docs/README.md` routes to architecture, backend, auth, development, deployment and 31 per-feature docs. Read `CLAUDE.md` first.

This file exists so that agents that do not read `CLAUDE.md` (Codex, Cursor, and most non-Claude hosts) still find an entry point. Do not duplicate the contract here — if you learn something that belongs in the contract, add it to `CLAUDE.md` so both files stay true.

## Stack

- Next.js (App Router) + React + TypeScript, in `frontend/`
- Convex as the backend: schema, queries, mutations, actions in `convex/`
- Cloudflare Workers build via OpenNext (`build:cloudflare`, `preview:cloudflare`)
- bun 1.4.2, `bun.lock` is the only lockfile

## Commands

| what | command |
|---|---|
| install | `bun install --frozen-lockfile` |
| dev | `bun run dev` |
| build | `bun run build` |
| typecheck | `bun run typecheck` |
| lint | `bun run lint` |
| test | `bun run test` |
| env check | `bun run env:check` |

Run build, typecheck, lint, test and env:check before claiming a change works.

## Env

`.env.example` at the root and `frontend/.env.example` together declare every name the code reads, including the backend keys (`JWT_PRIVATE_KEY`, `CONVEX_SITE_URL`, `CONVEX_OPENAI_BASE_URL`, `CONVEX_OPENAI_API_KEY`, `AI_CRED_SECRET`).
`bun run env:check` fails when the lists diverge.

## Design direction

`DESIGN.md` is the source of truth for visual work.

## Guardrails

- Every interactive element has a real behaviour or it is removed.
- No invented content. No fabricated testimonials, logos, statistics or claims.
- Every data view has three states: loading, empty, error.
- Never delete or overwrite without an explicit instruction from Rahman.
- Secrets never enter the repo. `.env.example` carries names, never values.

## Verify a change

`bun run build && bun run typecheck && bun run lint && bun run test && bun run env:check`

<!-- mso-local-context -->
## Local Integration & Credential Context
Before running GitHub (`git`/`gh`/API) or external provider operations, check local gitignored `mso.md` (or `.mso/mso.md`) in this repository root if present. It specifies the intended MSO integration user and connection for this project. Never commit `mso.md`, `.mso/mso.md`, or raw credentials.
