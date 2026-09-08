# API Reference

Base URL: `http://localhost:4000` (configurable via `API_PORT`). All
responses are JSON. Errors follow:

```json
{ "success": false, "error": { "code": "REPOSITORY_NOT_FOUND", "message": "Repository not found." } }
```

## Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | `{username, email, password}` → user + tokens |
| POST | `/api/auth/login` | — | `{login, password}` (login = username or email) |
| POST | `/api/auth/refresh` | — | `{refreshToken}` → new rotated token pair |
| POST | `/api/auth/logout` | Bearer | `{refreshToken}` → revokes that session |
| GET | `/api/auth/me` | Bearer | Current user identity |
| POST | `/api/auth/change-password` | Bearer | `{currentPassword, newPassword}` |

## Repositories

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/repos` | Bearer | Create a repo (`{name, description?, visibility?}`) |
| GET | `/api/repos/:owner` | optional | List an owner's visible repos |
| GET | `/api/repos/:owner/:repo` | optional | Repo metadata |
| DELETE | `/api/repos/:owner/:repo` | Bearer, owner role | Delete a repo (removes storage too) |
| GET | `/api/repos/:owner/:repo/branches` | optional | `[{name, hash}]` |
| GET | `/api/repos/:owner/:repo/commits?branch=` | optional | Commit history for a branch |
| GET | `/api/repos/:owner/:repo/tree/:branch?path=` | optional | Directory listing |
| GET | `/api/repos/:owner/:repo/blob/:branch/*` | optional | File content |

"optional" auth = public repos are readable anonymously; private repos
404 for anyone without at least `read` role.

## Remote protocol (`orbit push`/`pull`/`fetch`/`clone`)

See [object-storage.md](./object-storage.md) for the full explanation.
Mounted at `/api/repos/:owner/:repo/orbit/*`:

| Method | Path | Required role |
|---|---|---|
| GET | `/orbit/refs` | read |
| POST | `/orbit/objects/missing` | write |
| POST | `/orbit/objects` | write |
| GET | `/orbit/objects/:hash` | read |
| POST | `/orbit/refs/:branch` | write |

## Issues

| Method | Path | Auth |
|---|---|---|
| GET | `/api/repos/:owner/:repo/issues` | optional |
| POST | `/api/repos/:owner/:repo/issues` | Bearer |
| GET | `/api/repos/:owner/:repo/issues/:number` | optional |
| POST | `/api/repos/:owner/:repo/issues/:number/close` | Bearer |
| POST | `/api/repos/:owner/:repo/issues/:number/reopen` | Bearer |

## Pull Requests

| Method | Path | Auth |
|---|---|---|
| GET | `/api/repos/:owner/:repo/pulls` | optional |
| POST | `/api/repos/:owner/:repo/pulls` | Bearer — `{title, body?, sourceBranch, targetBranch}` |
| GET | `/api/repos/:owner/:repo/pulls/:number` | optional |
| POST | `/api/repos/:owner/:repo/pulls/:number/merge` | Bearer |
| POST | `/api/repos/:owner/:repo/pulls/:number/close` | Bearer |

Merging runs the actual git-engine `merge()` server-side; a conflicting
merge returns `409 MERGE_CONFLICT` and the PR stays open (resolve locally,
push, retry).

## Pipelines

| Method | Path | Auth |
|---|---|---|
| GET | `/api/repos/:owner/:repo/actions` | optional |

## Interactive docs

An OpenAPI/Swagger spec is not generated in this build (out of scope given
the time budget for this pass) — this table is the source of truth. Adding
`swagger-jsdoc` + `swagger-ui-express` on top of the existing Zod validation
schemas in each route file would be a natural next step; the request/response
shapes are already fully typed in `packages/types` and each route module.
