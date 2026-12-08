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
files. The worker image includes the Docker CLI and the worker mounts
`/var/run/docker.sock` so it can build and run deployment containers.
On Docker Desktop, `CODEORBIT_RUNTIME_HOST=host.docker.internal` lets the
worker perform health checks and lets the API proxy reach the host-published
runtime port. When the CLI is connected to a local API, `orbit deployments
open` prints a `localhost` URL for that port.

**Security warning**: access to the Docker socket effectively grants
control over the host Docker daemon. Only deploy trusted repositories with
this local Compose setup. Do not expose this worker to untrusted users or
repositories; production deployments should use a separately isolated
runtime.

Rebuild the worker after changing the worker Dockerfile or Compose socket
mount:

```bash
docker compose up -d --build worker
```

Then confirm `docker compose exec worker docker info` succeeds. Deployment
revisions can be checked with `orbit deployments list` and
`orbit deployments logs <deployment-id>`.

### Deploying a nested React app

From the CodeOrbit repository root, push the current commit and specify the
React app's directory:

```bash
orbit push origin <branch>
orbit deploy react-testing --root-directory react-testing --branch main --environment preview
orbit deployments list
orbit deployments logs <deployment-id>
```

The root directory is the build context, so only that app's files (including
its `package.json` and lockfile) are built. Vite React apps use `npm run build`
and serve the generated `dist` directory with nginx on port `3000`. Use `--branch` when the current
local branch has a different name from the remote branch containing the commit.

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
