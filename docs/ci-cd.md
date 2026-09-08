# CI/CD

## Pipeline config: `.codeorbit.yml`

```yaml
pipeline:
  - name: Install
    run: npm install
  - name: Test
    run: npm test
  - name: Build
    run: npm run build
```

A flat, ordered list of named shell commands — deliberately not a clone of
GitHub Actions' full schema (matrix builds, reusable actions, conditionals).
The goal is demonstrating the CI/CD *concept* end-to-end: push triggers a
run, steps execute in order, output is captured, status is visible.

## Flow

1. `orbit push` (or a merged PR) calls `POST /orbit/refs/:branch`.
2. On success, the API's route handler calls
   `pipelineService.triggerPipeline(repo, commitHash, branch, "push")`,
   which creates a `Pipeline` MongoDB document (`status: "queued"`) and
   enqueues a BullMQ job — **fire-and-forget**: a queueing failure never
   fails the push itself (see `orbit.routes.ts`).
3. `apps/worker` consumes the job:
   a. `materializeCommitSnapshot` reads the commit's tree directly from the
      object store (pure filesystem reads, no mutation of the server's
      repo state) and writes every file into a fresh temp directory.
   b. Looks for `.codeorbit.yml` in that snapshot; if absent, marks the
      pipeline `success` with nothing to run (not every commit needs CI).
   c. Parses it (`parsePipelineConfig` — rejects malformed YAML, missing
      `pipeline` array, or steps missing `name`/`run`, each case unit
      tested).
   d. Runs each step as a child process in the snapshot directory, in
      order, stopping at the first non-zero exit code — standard CI
      semantics (no point building after tests already failed).
   e. Records one `PipelineJob` + associated `PipelineLog` documents per
      step, then updates the `Pipeline`'s final status.
   f. Deletes the temp workspace.

## ⚠️ Known limitation, stated plainly: no sandboxing

The spec calls for running CI commands inside Docker (or another isolated
environment) with CPU/memory/filesystem/network limits, because a pipeline
executes code from a pushed commit — untrusted input by definition, even if
"untrusted" just means "your own code from last week." **This
implementation does not do that.** `runner.ts` runs each step as a plain
`child_process`, with only a wall-clock timeout (enforced by killing the
whole process group — see the comment in `runner.ts` explaining why naive
`child.kill()` alone doesn't actually stop a `shell:true` child's
descendants). A malicious `.codeorbit.yml` could read or write anything the
worker process's OS user can access.

This is acceptable for a personal/local demo where every pushed commit is
your own. It is explicitly **not** safe for a deployment where untrusted
users can push code. The natural upgrade path:

```ts
// Sketch — not implemented, no Docker daemon was available in this
// project's build environment to verify it against.
import Docker from "dockerode";
const docker = new Docker();
const container = await docker.createContainer({
  Image: "node:20-alpine",
  Cmd: ["sh", "-c", step.run],
  HostConfig: {
    Memory: 512 * 1024 * 1024,
    NanoCpus: 1_000_000_000, // 1 CPU
    NetworkMode: "none",
    AutoRemove: true,
  },
  WorkingDir: "/workspace",
  // bind-mount the materialized snapshot directory to /workspace
});
```

`runner.ts`'s `runPipeline`/`runOneStep` functions are the single place
this swap would happen — nothing else in the worker would need to change,
since the rest of the pipeline (snapshot → parse config → run steps →
record results) doesn't care how a step is actually executed.

## Status

Fully implemented and tested (9 tests): YAML parsing edge cases, step
ordering and stop-on-failure, the timeout-kill fix described above (caught
by this project's own test suite — an earlier version hung until the OS
process itself finished, not the configured timeout), and snapshot
materialization from a real commit written by the actual git-engine. The
BullMQ producer/consumer wiring itself was **not** tested against a live
Redis instance (none available in this sandbox); the queue payload shape
and `Worker` handler are written and type-check, following BullMQ's
documented API, but treat that specific wiring as unverified until you run
it against real Redis.
