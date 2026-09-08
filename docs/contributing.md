# Contributing / Development Guide

## Monorepo layout

```
apps/
  cli/        orbit CLI (commander + @codeorbit/git-engine)
  api/        Express REST API
  worker/     BullMQ CI job consumer
  web/        Next.js frontend
packages/
  git-engine/ the core version-control engine (see docs/git-engine.md)
  shared/     Mongoose models + small cross-workspace utilities
  types/      shared TypeScript interfaces (incl. the remote protocol wire shapes)
  config/     env loading (currently minimal; apps/api has its own env.ts)
  logger/     placeholder for structured logging (not built out)
```

## Commands

```bash
npm install        # once, at the repo root
npm run build       # tsc -b (packages → apps, topologically ordered) + next build
npm test            # vitest run — 65 tests across git-engine/api/worker
npm run lint
npm run format
```

## Adding a new git-engine command

1. Implement the core logic in `packages/git-engine/src/<name>.ts`, export
   it from `packages/git-engine/src/index.ts`.
2. Add unit tests in `packages/git-engine/src/__tests__/engine.test.ts`
   (or a new file) using a temp directory via `mkdtemp` — see existing
   tests for the pattern.
3. Wire a CLI command in `apps/cli/src/commands/<name>.ts`, register it in
   `apps/cli/src/index.ts`.
4. If it needs server-side exposure, add a route in the relevant
   `apps/api/src/routes/*.ts` file, calling the engine function against
   `repoService.engineRepoPaths(repo)`.

## Testing philosophy

Every service/route in the API depends on interfaces
(`repositories/interfaces.ts`), not concrete Mongoose models — tests use
`repositories/memory/*` implementations of those same interfaces, so route
and middleware logic is verified without needing a live database. See
`apps/api/src/__tests__/testApp.ts`.

## Known gaps (see each doc's "Status" section for detail)

- No Docker sandboxing for CI job execution (`docs/ci-cd.md`)
- Mongo/Redis-backed code paths aren't run against live instances in this
  build environment (`docs/database.md`, `docs/ci-cd.md`)
- No email sending (forgot-password / email verification aren't wired up)
- No webhook delivery, notification delivery, or code search — data models
  exist, delivery logic doesn't
- `docker compose up` hasn't been run end-to-end (`docs/deployment.md`)

None of these are hidden — they're flagged here and in the relevant doc so
you know exactly what to verify yourself before treating any of it as
production-ready.
