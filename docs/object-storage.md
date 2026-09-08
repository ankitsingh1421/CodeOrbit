# Object Storage & the Remote Protocol

## On-disk layout

```
.codeorbit/
├── HEAD                  "ref: refs/heads/main" or a raw commit hash
├── config                JSON: { remotes: {...}, user: {...} }
├── index                 JSON array: [{ path, hash, mode, type }, ...]
├── objects/
│   └── <2-char>/<62-char>   one file per object, content-addressed
├── MERGE_HEAD             present only mid-conflict (see git-engine.md)
└── refs/
    ├── heads/<branch>     one file per local branch, contains a commit hash
    ├── remotes/<remote>/<branch>   remote-tracking refs (set by fetch/pull/clone)
    └── tags/               (reserved; annotated tags aren't implemented)
```

## CodeOrbit's custom remote protocol

Real Git's network protocol (`git-upload-pack`/`git-receive-pack`, pkt-line
framing, pack files) is binary and genuinely complex. CodeOrbit implements
the same *ideas* — negotiate what's missing, transfer only that, atomically
update refs — as plain REST + JSON, defined once in `packages/types` and
shared by the CLI's HTTP client and the API's route handlers:

| Endpoint | Purpose |
|---|---|
| `GET /orbit/refs` | List every branch and its current commit hash |
| `POST /orbit/objects/missing` | Client sends candidate hashes; server returns which it doesn't have |
| `POST /orbit/objects` | Client uploads objects (base64), server re-hashes and validates each one |
| `GET /orbit/objects/:hash` | Download a single object by hash |
| `POST /orbit/refs/:branch` | Update a branch ref, with a fast-forward check (`oldHash` must match) |

### Push

Local commit → `collectReachableObjects` walks the whole graph (commit →
tree → nested trees → blobs, and recursively through parent/parent2) →
`findMissingObjects` (client-computed) or the `/objects/missing` endpoint
(server-computed) filters to just what's actually needed → upload → update
ref.

### Fetch / Pull / Clone

The reverse walk, client-side: starting from a commit hash the server
reports, BFS outward — download an object, and only if it's a commit or
tree, parse it (that's the whole reason `parseCommit`/`parseTree` are
exported from the engine) to discover more hashes to fetch. Stop expanding
any branch of the walk as soon as a hash is already present locally —
everything reachable from an object you already have is guaranteed to
already be present too, since objects only ever enter local storage as part
of a complete transfer.

`pull` = fetch + `mergeCommitHash(paths, fetchedHash, "origin/<branch>")` —
the same merge engine used by `orbit merge`, just merging a hash that came
over the network instead of a local branch ref.

### The fast-forward / non-fast-forward guard

`updateRef` compares the client's claimed `oldHash` (what it believed the
branch pointed to before pushing) against the server's actual current ref.
If they don't match, someone else pushed first — the push is rejected with
`409 NON_FAST_FORWARD` (verified in `repos.test.ts`) unless the client
explicitly passes `force: true`. This is a compare-and-swap, functionally
identical to Git's non-fast-forward rejection.

## Status

Fully implemented and tested: `packages/git-engine/src/__tests__` covers
object storage/dedup directly; `apps/api/src/__tests__/repos.test.ts`
exercises the *entire* protocol over real HTTP (refs → missing-objects →
upload → ref update → non-fast-forward rejection) using the actual
git-engine functions on both the "client" and "server" side of the test —
not mocked. The CLI side (`orbit push/pull/fetch/clone`) was additionally
verified by hand against a live running server (register → create repo →
push → clone into a fresh directory → second push → pull from a second
clone), including confirming object deduplication actually happens (a
second push only uploads the objects that changed).
