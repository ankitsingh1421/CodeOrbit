# Hosting CodeOrbit on Railway

This setup makes the CodeOrbit web app and API publicly reachable on Railway.
It does not deploy the worker: the current worker requires both a Docker
daemon and the API's local repository storage, neither of which this Railway
setup provides across services.

As a result, repository browsing and API-backed web features are available,
but CI pipelines, project deployments, and managed-database jobs will remain
queued until the worker is moved to a compatible runtime and repository
storage is shared with it. For the full Docker-based worker, use the local
Docker Compose setup in [deployment.md](./deployment.md).

## What you need

- A Railway account connected to this GitHub repository.
- A MongoDB deployment, such as MongoDB Atlas.
- A Redis service reachable by both the API and (later) the worker.
- A Railway volume mounted on the API service at `/data/storage`.

The API stores CodeOrbit repository objects on that volume. MongoDB alone does
not persist those files.

## Create the API service

Create a Railway service from this repository. Leave the root directory at
the repository root so the Docker build can access the npm workspace files,
then set its Dockerfile path to `docker/api.Dockerfile`.

Add these service variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Your MongoDB connection URI |
| `REDIS_URL` | Your Redis connection URI |
| `JWT_ACCESS_SECRET` | A unique, randomly generated secret |
| `JWT_REFRESH_SECRET` | A different unique, randomly generated secret |
| `SECRET_ENCRYPTION_KEY` | Base64 encoding of 32 random bytes |
| `CODEORBIT_STORAGE_ROOT` | `/data/storage` |
| `CORS_ORIGIN` | `https://${{web.RAILWAY_PUBLIC_DOMAIN}}` after creating the web service |

Generate secrets locally with `openssl rand -base64 32`; do not commit them to
the repository. If Redis is another Railway service named `Redis`, set
`REDIS_URL` to `${{Redis.REDIS_URL}}` (use the actual service name and its
connection variable).

Attach a Railway volume to this API service with mount path
`/data/storage`. Generate an API public domain and deploy the service. The API
health endpoint is `/health`.

## Create the web service

Add another service from the same repository, again using the repository root
as its root directory. Set its Dockerfile path to `docker/web.Dockerfile`.
Set this service variable before building:

```text
NEXT_PUBLIC_API_BASE_URL=https://${{api.RAILWAY_PUBLIC_DOMAIN}}
```

Replace `api` with the exact Railway API service name. This value is embedded
in the Next.js build, so changing it requires a web redeploy. Generate a
public domain for the web service and deploy it. Its domain should use the
container port selected by Railway from `PORT`.

Once the web domain exists, set the API's `CORS_ORIGIN` to
`https://${{web.RAILWAY_PUBLIC_DOMAIN}}` and redeploy the API. Replace `web`
with the exact service name.

## Current limitations

- Do not add the Docker Compose worker to Railway as-is. It needs access to a
  Docker daemon, and the API and worker currently share a filesystem volume.
- With no worker, queued CI, project deployment, and managed-database jobs
  will not run.
- This is a single API volume for repository data, not a replicated or backed
  up object store. Configure backups separately before storing important data.
- Docker Hub can store images, but it does not run this application or provide
  its public URL; Railway runs the containers and provides the domains.
