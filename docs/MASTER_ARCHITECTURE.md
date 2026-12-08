# CodeOrbit Master Architecture

## Target state

CodeOrbit will be composed of a shared control plane and isolated execution planes:

```text
                         Developer clients
                 ┌────────────────┴────────────────┐
                 │ orbit CLI       Next.js dashboard│
                 └────────────────┬────────────────┘
                                  │ HTTPS/REST
                         ┌────────▼────────┐
                         │  Express API    │
                         │ auth/repo/deploy│
                         │ secrets/projects│
                         └────┬────┬───────┘
                              │    │
              ┌───────────────┘    └─────────────────┐
              ▼                                      ▼
       MongoDB metadata                        Redis/BullMQ
       users/repos/deployments                  durable job queues
              │                                      │
              ▼                                      ▼
       Object/storage service          ┌────────────┴────────────┐
       Git objects/artifacts/secrets   │ deployment/CI workers  │
                                      │ isolated containers     │
                                      └──────┬─────────────────┘
                                             │
                              ┌──────────────┴──────────────┐
                              ▼                             ▼
                         Build runtime                 Runtime manager
                         image/artifact                health/routing
                                             ┌──────────────┴────────────┐
                                             │ reverse proxy/DNS/TLS    │
                                             │ custom + orbit.live URLs │
                                             └──────────────────────────┘
```

## Existing architecture

```text
orbit CLI ──REST/custom remote────┐
                                  ▼
Next.js dashboard ───────────── Express API
                                  │
             ┌────────────────────┼────────────────────┐
             ▼                    ▼                    ▼
         MongoDB               Redis/BullMQ        filesystem
      metadata/models          pipeline jobs       Git objects
                                  │
                                  ▼
                            CI worker
                         snapshot + run steps
```

The existing architecture should be preserved:

- `packages/git-engine` remains the shared Git implementation.
- `apps/cli` remains a thin Commander.js command layer.
- `apps/api` remains the control-plane HTTP API.
- `apps/worker` remains the CI job consumer and should later be extended or split into a deployment worker.
- `apps/web` remains the dashboard client.
- `packages/types` contains shared wire contracts.
- `packages/shared` contains shared persistence models.

## Control plane responsibilities

### API

- Authentication and authorization.
- Repository metadata and membership.
- Deployment projects and revisions.
- Environment variable and secret metadata.
- Domain records and verification.
- Deployment and pipeline records.
- Job enqueue/cancel/retry operations.
- Paginated list/detail APIs.
- Consistent validation and errors.
- Health and audit logging.

### MongoDB

Store relational/queryable metadata: users, sessions, repository membership, issues, pull requests, projects, deployments, environments, variables, domains, pipeline runs, metrics summaries, and audit events.

Repository Git objects and deployment artifacts should remain in object-storage services rather than MongoDB documents.

### Redis

Redis/BullMQ should own durable queue coordination. Jobs need explicit:

- idempotency keys;
- retry policies;
- cancellation state;
- timeouts;
- dead-letter handling;
- progress/log references.

## Execution plane

### CI worker

The worker consumes pipeline jobs, materializes exact commit snapshots, parses `.codeorbit.yml`, and records job/log status. Production execution should move commands into disposable containers with CPU/memory limits and no host repository access except mounted read-only snapshots.

### Deployment worker

A separate deploy worker should:

1. Reserve resources and validate configuration.
2. Materialize the exact source commit.
3. Create an isolated build environment.
4. Fetch approved variables.
5. Run install/build commands in a sandbox.
6. Produce an immutable artifact or runtime image.
7. Start the runtime with health checks.
8. Atomically register routing.
9. Store deployment status/logs/artifacts.
10. Clean temporary resources.

## Runtime and routing

A production runtime manager needs:

- container or process isolation;
- health-check probes;
- resource limits;
- network policy;
- unique deployment revisions;
- preview/prod labels;
- atomic traffic switching;
- rollback references;
- reverse-proxy configuration;
- DNS and TLS integration.

## Secrets model

Secret values must be encrypted with authenticated encryption and managed keys. The API may manage metadata and authorization, but it must not stream plaintext secrets to browsers or logs. Only the authorized deployment worker should decrypt build/runtime secrets.

## Deployment state model

A deployment revision should track:

- project and repository;
- source commit;
- branch and trigger;
- build configuration;
- environment;
- status;
- immutable artifact/image reference;
- runtime identifier;
- public URL;
- health result;
- logs;
- timestamps;
- initiator.

## Adapter strategy

Local development may use safe adapters:

- local/container runtime;
- local HTTP reverse proxy;
- generated local preview URLs;
- filesystem artifact storage;
- encrypted local secret files or OS keychain.

Production requires a cloud/container orchestrator, DNS and TLS, a registry, managed Redis/MongoDB, object storage, metrics, and logs.

These adapters must share interfaces and tests; local success must not be reported as production deployment success.
