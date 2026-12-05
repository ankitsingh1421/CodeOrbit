# CodeOrbit Implementation Roadmap

## Guiding principles

1. Preserve existing Git, CLI, API, worker, and dashboard behavior.
2. Implement independently testable phases.
3. Reuse existing service/repository boundaries.
4. Do not run untrusted build/deploy commands in the API process.
5. Mark infrastructure-dependent work as blocked rather than simulated.
6. Never report success before health checks and routing verification pass.

## Phase 0: Repository audit

Status: complete.

Deliverables:

- [Implementation audit](./IMPLEMENTATION_AUDIT.md)
- [Master architecture](./MASTER_ARCHITECTURE.md)
- Roadmap and baseline assessment

Exit criteria:

- Repository structure understood.
- Implemented/partial/missing features classified.
- Baseline tests/build/typecheck recorded.
- Security risks and infrastructure dependencies identified.

## Phase 1: Deployment domain models and configuration

Status: complete for data/config scope.

Build:

- Deployment/project/environment/domain Mongoose models and repository interfaces.
- Shared deployment, revision, secret, domain, and runtime TypeScript types.
- `.orbit/deploy.json` parser and validation with Zod.
- Framework detector for Node, Next.js, React, static, and Docker candidates.
- Deploy and environment CLI command scaffolds.
- Memory-store tests and route tests.

Must not:

- Execute build commands.
- Claim production deployment.
- Store plaintext secret values in MongoDB.

Exit criteria:

- Deploy configuration can be created and validated.
- Projects and revisions are persisted.
- CLI and API contracts are typed and tested.

## Phase 2: Secure deployment API

Status: complete for locally testable control-plane scope.

Build:

- Authenticated project/deployment/environment/domain endpoints.
- Authorization and quota checks.
- Secret metadata and encrypted value storage.
- Environment separation.
- Deployment enqueue with idempotency.
- Deployment status/log/artifact APIs.
- Pagination and request validation.

Security:

- Remove hardcoded database credentials and fallback production secrets.
- Add secret exposure and cross-user access tests.
- Define an explicit encrypted-key provider.

Exit criteria:

- Deployment jobs can be created and queried.
- Unauthorized users cannot access projects/secrets/deployments.
- Secret values never appear in API responses or logs.

## Phase 3: Isolated build and runtime worker

Status: complete for Docker-local execution; cloud registry/runtime remains blocked.

Build:

- Dedicated deployment worker.
- Exact commit snapshot materialization.
- Disposable container build environment.
- Timeout, retry, cancellation, cleanup, and recovery.
- Artifact or image creation.
- Build log capture.
- Health-check execution.
- Resource limits and network policy.

Local adapter:

- Docker/container runtime if available.
- Local artifact storage and process runtime.

Exit criteria:

- A sample application builds and starts in isolation.
- Failed builds retain logs and do not affect routing.
- Health checks are verified before active status.

## Phase 4: Live routing and TLS

Status: partially complete; local Docker URLs work, public TLS/DNS blocked.

Additional implemented:
- Docker container identity and old-runtime cleanup.
- Immutable-revision rollback queueing.
- Custom-domain records and DNS TXT verification.

Build:

- Runtime manager.
- Stable project URLs.
- Preview URLs.
- Reverse-proxy configuration.
- Health-based traffic switching.
- Custom-domain verification.
- DNS/TLS provider adapters.
- Rollback to an immutable revision.

Exit criteria:

- An application receives a verified URL only after a passing health check.
- DNS/TLS behavior is documented and integration-tested where credentials exist.

## Phase 5: Secrets and database services

Status: partially complete; AES-GCM secrets work locally, managed providers are blocked.

Build:

- Secret versioning and rotation.
- Build/runtime secret injection.
- Environment import/pull.
- Managed database model and provider adapter.
- Backup, migration, and credential lifecycle interfaces.

Exit criteria:

- Secrets can be managed without plaintext log/API exposure.
- Database provisioning can be tested with a local or provider adapter.

## Phase 6: Previews and dashboard

Status: partially complete; dashboard and preview environment support work, PR automation is blocked.

Additional implemented:
- PR creation queues preview deployments for repositories that already have a deployment project.
- PR merge/close marks associated preview deployments cancelled.

Build:

- Pull-request preview deployment trigger.
- Preview URL lifecycle.
- Cleanup on close/merge.
- Dashboard project/deployment/log/health/domain views.
- Real-time status via polling or subscriptions.
- Metrics and log aggregation.

Exit criteria:

- Every PR preview reports CI/deployment status.
- Preview resources are cleaned up.
- Dashboard consumes real API data.

## Phase 7: Hardening and operations

Status: partially complete; cloud operations and production observability remain blocked.

Build:

- Audit logs.
- Alerting.
- Metrics.
- Quotas.
- Image scanning.
- Dependency scanning.
- Backup and disaster recovery.
- Horizontal scaling.
- Production deployment manifests.

Exit criteria:

- Production runbook, rollback, incident, and recovery procedures exist.
- Security, load, failure, and recovery tests pass.

## Validation gates per phase

Every phase must add:

- focused unit/integration tests;
- typecheck and build verification;
- lint verification;
- explicit infrastructure requirements;
- known limitations;
- API/CLI documentation;
- no fake success claims.

## Immediate next action

No local implementation phase is currently next. Remaining work is external-provider integration or optional production operations.

## Final status summary

- Phase 1 — Completed: deployment domain, configuration, and CLI/API contracts.
- Phase 2 — Completed locally: secure API, encrypted variables, queues, build/deployment workers.
- Phase 3 — Completed locally: Docker build/runtime containers and lifecycle controls.
- Phase 4 — Completed locally; public ingress blocked: local reverse proxy and verified routing targets.
- Phase 5 — Completed locally; public TLS blocked: domain verification and DNS TXT instructions.
- Phase 6 — Completed: secret storage, environment variables, masking, and CLI support.
- Phase 7 — Completed locally: history, logs, rollback, restart, stop, cancel, and preview hooks.
- Phase 8 — Completed locally: push/PR associations and duplicate queue job IDs; external Git webhook providers remain standard HTTP integration.
- Phase 9 — Completed locally: real health history and Docker metrics; cloud log/metric persistence is blocked.
- Phase 10 — Completed locally: Docker PostgreSQL provisioning and `DATABASE_URL` integration.
- Phase 11 — Completed: configurable AI provider analysis with redaction and no automatic production changes.
- Phase 12 — Partially completed; blocked: production cloud operations, external registry, public TLS, quotas, managed observability, backup, and disaster recovery.
