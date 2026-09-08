# Deployment

## Local development (no Docker)

```bash
# Terminal 1: MongoDB + Redis (recommended)
docker compose up -d mongodb redis

# Terminal 2: API
cp .env.example .env   # fill in JWT secrets
npm run build
npm run dev:api

# Terminal 3: Worker
npm run dev:worker

# Terminal 4: Web
npm run dev:web

# CLI (from anywhere, once linked)
npm link --workspace=apps/cli
orbit --help
```

## Docker Compose

```bash
docker compose up --build
```

Brings up MongoDB, Redis, the API (`:4000`), the worker, and the web app
(`:3000`) together, with a shared named volume (`repo-storage`) mounted at
the same path (`/data/storage`) in both the `api` and `worker` containers —
this matters because the `Repository.storagePath` field recorded in MongoDB
is an absolute path; both containers need it to resolve to the same actual
files.

**Honest status**: this compose file and its three Dockerfiles
(`docker/api.Dockerfile`, `docker/worker.Dockerfile`,
`docker/web.Dockerfile`) were written and reviewed carefully — multi-stage
builds, correct npm-workspaces install order (root `package.json` +
`package-lock.json` copied before individual workspace source, matching how
npm workspaces resolves dependencies), production-only dependency installs
in the runtime stage — but **could not be run against a live Docker daemon**
in the sandboxed environment this project was built in (no `docker` binary
available, and the network egress allowlist doesn't include Docker Hub
anyway). Run `docker compose up --build` yourself; if a path or dependency
issue surfaces, it's most likely one of:

- A workspace's `package.json` referencing a devDependency the runtime
  stage's `npm install --omit=dev` doesn't pull in but the code actually
  needs at runtime (only ever a risk if a `dependencies` entry was
  accidentally listed under `devDependencies`).
- The Next.js standalone output mode isn't enabled
  (`output: "standalone"` in `next.config.mjs`) — the web Dockerfile
  currently copies the full `.next` build + `node_modules`, which works but
  produces a larger image than Next's standalone mode would. Worth
  switching if image size matters to you.

## Environment variables

See `.env.example` at the repo root — every variable is documented inline
with which phase/component actually reads it.

## What's NOT handled here

- TLS/HTTPS termination (put this behind a reverse proxy — nginx, Caddy, or
  a cloud load balancer — in any real deployment)
- Horizontal scaling of the object storage filesystem (a single-machine
  volume; a production system would swap `packages/git-engine`'s object
  store for an S3-compatible backend — the storage-abstraction seam for
  this is `objectStore.ts`'s `writeObject`/`readObject`, which are the only
  two functions that would need alternate implementations)
- Database backups/migrations tooling
