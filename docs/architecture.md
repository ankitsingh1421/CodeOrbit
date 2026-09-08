# Architecture

## What is CodeOrbit?

CodeOrbit is an educational Git + GitHub-like platform: a from-scratch version
control engine (`packages/git-engine`), a CLI (`orbit`), a REST API with
authentication and repository/issue/PR management, a CI/CD worker, and a web
frontend. Nothing shells out to the real `git` binary — every concept
(content-addressed objects, trees, commits, refs, three-way merge, a smart
remote protocol) is implemented from first principles so it can be explained
in a viva, not just used.

## System diagram

```
                     ┌─────────────┐        ┌─────────────┐
                     │  orbit CLI  │        │   Web App   │
                     │ (apps/cli)  │        │ (apps/web)  │
                     └──────┬──────┘        └──────┬──────┘
                            │ HTTP (custom            │ HTTP (REST)
                            │ remote protocol)         │
                            └───────────┬──────────────┘
                                        ▼
                              ┌───────────────────┐
                              │    API Server      │
                              │    (apps/api)       │
                              └─────────┬──────────┘
                     ┌───────────────────┼───────────────────┐
                     ▼                   ▼                   ▼
              ┌────────────┐     ┌─────────────┐     ┌───────────────┐
              │  MongoDB    │     │    Redis     │     │  Object Store  │
              │ (metadata)  │     │  (BullMQ)    │     │  (filesystem)  │
              └────────────┘     └──────┬──────┘     └───────┬───────┘
                                         ▼                    │
                                  ┌─────────────┐             │
                                  │  CI Worker   │◄────────────┘
                                  │ (apps/worker)│  (reads repo snapshot)
                                  └─────────────┘
```

## Why a monorepo, and why `packages/git-engine` is separate

The CLI, the API, and the worker all need to read/write the exact same kind
of data: blobs, trees, commits, refs. If that logic lived inside `apps/cli`,
the API would either shell out to the CLI (fragile, slow) or reimplement it
(duplication, drift). Instead `packages/git-engine` is a pure library with no
assumptions about who's calling it — no HTTP, no CLI argument parsing, no
database. `apps/cli` calls it directly against a local `.codeorbit` directory;
`apps/api` calls the exact same functions against a repository's storage
directory on the server; `apps/worker` calls `flattenTree`/`readBlob` to
materialize a commit snapshot for CI. **One implementation, three callers.**

**Interview line:** *"We separated the git engine into its own package
because the CLI, API, and CI worker all need identical object-storage
semantics — putting that logic in one place instead of three prevents the
classic bug where the CLI and server disagree about how a merge should
behave."*

## Request flow: `orbit push`

1. CLI resolves the local branch's current commit hash.
2. CLI calls `GET /orbit/refs` to see what the server currently has.
3. CLI walks the full object graph reachable from its commit
   (`collectReachableObjects`) and asks the server which of those hashes
   are missing (`POST /orbit/objects/missing`).
4. CLI uploads only the missing objects, base64-encoded, in batches
   (`POST /orbit/objects`).
5. CLI asks the server to move the branch ref forward
   (`POST /orbit/refs/:branch`), passing the hash it believed the branch
   was at (`oldHash`) — the server rejects the update if that doesn't match
   its actual current ref (a non-fast-forward push), exactly like Git's
   compare-and-swap ref update.
6. On success, the server enqueues a CI pipeline job onto Redis/BullMQ.

This mirrors real Git's "smart HTTP" protocol's *intent* (negotiate, then
transfer only what's missing, then atomically update refs) using plain
REST + JSON instead of Git's binary pkt-line/pack-file framing — easier to
read in a debugger, same core idea.

## Data storage split

- **MongoDB**: everything relational/queryable — users, repository metadata,
  permissions, issues, PRs, pipeline run records, notifications.
- **Filesystem (object store)**: the actual Git objects (blobs, trees,
  commits), content-addressed by SHA-256 under
  `storage/repos/<owner>/<repo>/.codeorbit/objects/`. **Never** in MongoDB —
  storing large binary blobs in a document database defeats content
  addressing's whole point (dedup by hash) and bloats the database.
- **Redis**: the BullMQ job queue connecting API (producer) and worker
  (consumer) for CI pipeline runs.

## What's fully implemented and tested vs. scaffolded

This matters for an honest viva answer to "did you actually build all of
this?" — see each doc's own "Status" section, but the short version:

| Area | Status |
|---|---|
| Git engine (hash/blob/tree/commit/index/status/log/branch/checkout/diff/merge/reset) | ✅ Fully implemented, 32 unit tests |
| CLI (all commands incl. remote push/pull/fetch/clone/login) | ✅ Fully implemented, verified against a live server manually |
| API (auth/repos/orbit protocol/issues/PRs/pipelines) | ✅ Fully implemented, 33 integration tests (in-memory stores standing in for MongoDB — see docs/database.md) |
| Worker (`.codeorbit.yml` parsing, snapshot, step execution) | ✅ Fully implemented, 9 tests. Runs steps as plain child processes, **not** Docker-sandboxed — see docs/ci-cd.md for why |
| Web frontend (auth, repo browsing, issues, PRs, actions) | ✅ Fully implemented, builds cleanly, manually verified against a live API |
| Webhook delivery, email sending, code search, notifications delivery | ⚠️ Data models exist; delivery/sending logic is not implemented |
| Docker Compose | ⚠️ Written, not run against a live Docker daemon in this environment (none available) — see docs/deployment.md |
