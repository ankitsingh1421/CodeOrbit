# CodeOrbit

An educational **Git + GitHub-like version control and collaboration
platform**, built from scratch: its own Git-inspired version control engine
(no shelling out to the real `git` binary), a CLI (`orbit`), a REST API with
auth/repos/issues/PRs, a CI/CD worker, and a web frontend — designed to be
explainable from first principles in a viva/interview, not just "made to
work."

**This is a complete, working system** — 65 automated tests passing across
the engine/API/worker, plus manual end-to-end verification of the full
`orbit login → create repo → push → clone → pull` flow against a live
running server, and the web app rendering real pushed data. See
[docs/architecture.md](./docs/architecture.md) for a full breakdown of
what's tested vs. scaffolded — some pieces (Docker CI sandboxing, live
MongoDB/Redis, webhook/notification delivery) are implemented but honestly
flagged as unverified against real infrastructure this build environment
didn't have access to. Nothing here pretends to be more finished than it is.

## Why build this instead of just using Git?

The goal isn't reinventing Git for production use — it's implementing the
*concepts* (content-addressed storage, blobs/trees/commits, refs, a real
three-way merge, a smart-protocol-style remote transfer) from first
principles, so every layer can be explained: what data structure backs it,
what algorithm it uses, why it's designed that way. See
[docs/git-engine.md](./docs/git-engine.md) for the full walkthrough with
interview-ready explanations of each piece.

## Quick start

```bash
npm install
npm run build       # packages → apps (topological), then the Next.js build
npm test            # 65 tests: git-engine (32) + API (24) + worker (9)
```

### Try the CLI locally (no server needed)

```bash
npm link --workspace=apps/cli
cd /tmp && mkdir demo && cd demo
orbit init
echo "# Demo" > README.md
orbit add .
orbit commit -m "Initial commit"
orbit log
orbit checkout -b feature/x
echo "new" > feature.txt && orbit add . && orbit commit -m "add feature"
orbit checkout main
orbit merge feature/x
```

### Run the full stack

```bash
# Recommended: run MongoDB and Redis in Docker, then start the three apps.
cp .env.example .env
npm run dev:infra

# Use three terminals:
npm run dev:api        # API: http://localhost:4000
npm run dev:worker     # CI worker
npm run dev:web        # UI: http://localhost:3000

# Push a repo to it
curl -X POST http://localhost:4000/api/auth/register -H "Content-Type: application/json" \
  -d '{"username":"you","email":"you@example.com","password":"hunter2222"}'
orbit login --server http://localhost:4000
curl -X POST http://localhost:4000/api/repos -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" -d '{"name":"demo","visibility":"public"}'
orbit remote add origin http://localhost:4000/api/repos/you/demo
orbit push origin main
```

Or `docker compose up --build` for the whole stack at once (see
[docs/deployment.md](./docs/deployment.md) for the honest status of that
path).

The browser and CLI are two clients of the same API; logging in in the
browser does not (and cannot) write credentials into your terminal. Log the
CLI into the same account once with `orbit login --server
http://localhost:4000`. After that, `orbit push` updates the shared repository
and the web repository page refreshes automatically.

### Deployments

The CLI can deploy a project from the current CodeOrbit repository, including
an app nested in a monorepo:

```bash
orbit deploy react-testing --root-directory react-testing --branch main --environment preview
```

`orbit deploy` detects Next.js, React, Node.js, static, Docker, or unknown
projects from the selected root directory. A repository can also set the
root directory and deployment settings in `.orbit/deploy.json`:

```json
{
  "rootDirectory": "react-testing",
  "framework": "react",
  "installCommand": "npm ci",
  "buildCommand": "npm run build",
  "startCommand": "",
  "outputDirectory": "dist",
  "nodeVersion": "22",
  "environment": "preview"
}
```

Push the commit before deploying so the worker can read it from the server's
repository object store. The Docker Compose worker builds and starts the
runtime container; see [docs/deployment.md](./docs/deployment.md) for its
Docker-socket security requirements.

## Monorepo layout

```
apps/
  cli/        orbit CLI — init/add/status/commit/log/branch/checkout/diff/
              merge/reset/remote/clone/push/pull/fetch/login/logout/whoami
  api/        Express REST API — auth, repos, issues, PRs, the remote
              protocol, pipeline triggers
  worker/     BullMQ consumer that runs .codeorbit.yml CI pipelines
  web/        Next.js frontend — auth, dashboard, repo browser, issues,
              PRs, CI run history
packages/
  git-engine/ the core version-control engine (hashing, objects, index,
              refs, merge, diff) — reused by cli/api/worker, zero duplication
  shared/     Mongoose models (shared between api and worker)
  types/      shared TypeScript interfaces, incl. the remote protocol's
              wire shapes
storage/      local filesystem object/repo storage (dev)
docs/         architecture, git-engine internals, API reference, auth,
              database, CI/CD, deployment — each with an honest "Status"
              section on what's tested vs. not
docker/       Dockerfiles for api/worker/web
```

## Documentation

- [Architecture](./docs/architecture.md) — system diagram, request flow, why the monorepo is structured this way
- [Git Engine](./docs/git-engine.md) — every core VCS concept explained, interview-style
- [Object Storage & Remote Protocol](./docs/object-storage.md) — how push/pull/clone/fetch actually work over HTTP
- [API Reference](./docs/api.md)
- [Authentication](./docs/authentication.md)
- [Database Design](./docs/database.md)
- [CI/CD](./docs/ci-cd.md) — including an honest writeup of the "no Docker sandboxing" limitation
- [Deployment](./docs/deployment.md)
- [Railway Hosting](./docs/deployment-railway.md) — public web/API deployment and its current worker limitations
- [Contributing](./docs/contributing.md)

## License

MIT — educational project.
