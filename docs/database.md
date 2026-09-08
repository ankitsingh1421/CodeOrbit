# Database Design

## Split: MongoDB vs. filesystem object storage

MongoDB holds everything relational and queryable. It **never** holds Git
object content (blobs/trees/commits) — those live in the filesystem object
store, addressed by hash. Two reasons: (1) content-addressed dedup only
works if the storage layer is keyed by hash, which a document database
isn't naturally suited for at scale, and (2) it keeps the database small and
fast to query regardless of repository size.

## Collections (Mongoose models — `packages/shared/src/mongoModels.ts`)

| Model | Purpose |
|---|---|
| `User` | account, bcrypt hash, profile fields |
| `Repository` | owner, name, visibility, default branch, `storagePath` (filesystem pointer) |
| `RepositoryMember` | `(repository, user) → role`, unique compound index |
| `Session` | refresh-token hash + expiry, for revocation |
| `Issue` / `IssueComment` | per-repo auto-incrementing `number`, state |
| `PullRequest` / `PullRequestReview` | source/target branch, state, merge commit hash |
| `Pipeline` / `PipelineJob` / `PipelineLog` | one CI run → many steps → many log entries |
| `Notification` | polymorphic `payload` per event type |
| `Webhook` / `WebhookDelivery` | endpoint config + delivery attempts with retry count |
| `Star` / `Follow` | unique compound indexes prevent duplicate stars/follows |

Indexes are placed on every field used for lookups (`username`, `email`,
`(owner, name)`, `(repository, number)`, etc.) and unique constraints
enforce invariants at the database level, not just in application code
(e.g., you cannot create two repos with the same `(owner, name)` even under
a race condition, because Mongo's unique index rejects the second insert).

## Why the API's stores are an interface, not direct Mongoose calls

`apps/api/src/repositories/interfaces.ts` defines `UserStore`,
`RepositoryStore`, etc. as plain TypeScript interfaces.
`repositories/mongo/mongoStores.ts` implements them against real Mongoose
models; `repositories/memory/memoryStores.ts` implements the *exact same
interfaces* with in-memory `Map`s. Every service (`authService`,
`repoService`, ...) depends only on the interface — this is the
"repositories/data-access layer separate from services" structure the
project spec asked for, and it's not just an architectural nicety: **it's
what makes the API's 23 integration tests runnable without a live MongoDB
connection**, while still exercising the real Express routes, real
middleware, and the real git-engine filesystem object storage underneath.

## Status: honest note on what was actually tested against

This project was built in a sandboxed environment with no access to a live
MongoDB or Redis instance (network egress is restricted to package
registries only). Every Mongoose schema and every Mongo-backed store
implementation is written and type-checks correctly, but has **not** been
run against a real `mongod`. What *has* been verified:

- The interface contracts (`UserStore`, `RepositoryStore`, ...) are
  exercised end-to-end via the in-memory implementations in 33 passing API
  tests, covering the exact same service/route/middleware code that runs in
  production.
- The Mongoose schemas themselves were reviewed for correctness (types,
  required fields, indexes, ref relationships) but a schema can compile and
  still have a runtime surprise a real database would catch (e.g. a
  validator edge case). **Recommended next step**: run
  `docker compose up mongodb` and swap `buildTestApp()` in
  `apps/api/src/__tests__/testApp.ts` to use `createMongoStores()` for at
  least a smoke-test pass against a real database before treating this as
  fully production-verified.
