# The Git Engine

`packages/git-engine` implements version control from scratch: hashing,
content-addressed object storage, blobs, trees, commits, refs/branches, the
staging index, status, diff, checkout, merge, and reset. This doc explains
each concept the way you'd explain it in a viva.

## Object storage (`objectStore.ts`)

Every object is framed as `"<type> <byteLength>\0<content>"`, then hashed
with SHA-256; the hash IS the object's address, stored at
`objects/<hash[0:2]>/<hash[2:]>`. Framing with a type+length header (not just
hashing raw content) means a blob and a tree containing byte-identical data
still get different hashes — the object's *meaning* is part of what's hashed.

**Why SHA-256, not SHA-1 (which real Git historically used)?** SHA-1 has
known collision attacks (the 2017 SHAttered attack). SHA-256 has no known
practical collisions. Content-addressing's security property (two different
contents never share an address) depends entirely on the hash function
actually being collision-resistant.

**Deduplication is a side effect, not a feature we built separately**:
`writeObject` checks if the target path already exists before writing.
Two files with identical content — even in totally different commits or
branches — hash identically and are stored exactly once.

## Blob (`blob.ts`)

A blob is raw file content, nothing else. **The filename is never inside the
blob** — it lives in the Tree entry that points at the blob. This is why
renaming a file with unchanged content doesn't create a new blob object: the
bytes didn't change, so the hash didn't change.

## Tree (`treeObject.ts`)

A tree represents a directory: a sorted list of
`"<mode> <type> <hash>\t<name>"` lines. Sorting by name is what makes two
directories with identical contents hash identically — order-independence is
required for content-addressing to actually dedupe directories, not just
files.

`buildTreeFromIndex` recursively converts the *flat* staging index (a list
of full paths) into a nested tree structure, writing the deepest
subdirectories first (their hashes must exist before a parent tree can
reference them), and returns the root tree hash.

## Commit (`commitObject.ts`)

A commit is a snapshot pointer, not a diff: `tree <hash>`, zero-to-two
`parent <hash>` lines (two only for merge commits), author/committer
identity + Unix timestamp, then the message. Because the tree hash is
content-derived, two commits with identical project state — even from
different branches — point at the exact same tree object.

## The Index / Staging Area (`stagingIndex.ts`)

The index is the layer between "working directory" and "next commit":
`orbit add` copies content into the object store and records
`{path, hash, mode, type}` here. `orbit commit` builds its tree from
**exactly what's in the index**, not from whatever's currently on disk —
this is why editing a file *after* staging it correctly shows up as a
"staged" change and a separate "not staged" change in `orbit status`.

## Status (`status.ts`)

Compares three snapshots: HEAD's tree (committed), the index (staged), and
the working directory (actual disk). "Staged" = index vs. HEAD. "Not staged"
= working directory vs. index. A file is "untracked" only if it's on disk
but not in the index at all.

## Refs, branches, HEAD (`refs.ts`, `branch.ts`)

A branch is nothing more than a small file at `refs/heads/<name>` containing
a commit hash — that's the entire "a branch is just a movable pointer"
concept made concrete. `HEAD` usually contains `ref: refs/heads/<branch>`
(a *symbolic* reference), which is what makes "current branch" a thing:
committing writes a new hash into the branch's ref file, and HEAD
transitively follows it. Checking out a raw commit hash instead of a branch
puts a raw hash directly in HEAD — "detached HEAD."

## Diff (`diff.ts`)

Line-level diff via the classic Longest Common Subsequence dynamic-programming
algorithm: an `(n+1) x (m+1)` table of LCS lengths, walked backwards to emit
equal/add/remove operations. O(n·m) time/space — the textbook algorithm,
chosen over Git's real (faster, harder to explain from scratch) Myers diff
specifically because it needs to be derivable on a whiteboard in an
interview.

## Merge (`merge.ts`)

1. **Up to date**: target is already an ancestor of HEAD.
2. **Fast-forward**: HEAD is an ancestor of target — no real merge needed,
   just move the branch ref forward. This is why fast-forwards don't create
   a merge commit: history was already a straight line.
3. **Three-way merge**: find a common ancestor ("merge base") by walking
   both commits' full ancestor sets (following both `parent` and `parent2`
   for prior merge commits) and taking the first hash reachable from both.
   Then for every file path across base/ours/theirs:
   - unchanged on one side → take the other side's version
   - changed identically on both → no conflict
   - changed *differently* on both → **conflict**: write
     `<<<<<<< HEAD / ======= / >>>>>>> branch` markers into the working file

A successful (non-conflicting) merge creates a real two-parent commit —
`commitObject.ts` supports a second `parent` line specifically for this.
`log` still walks only the first-parent chain (a documented simplification;
real Git's default `log` without `--graph` behaves the same way).

**Known simplification, stated plainly**: this engine finds *a* common
ancestor via a bounded BFS, not necessarily the unique lowest common
ancestor in a repository with many overlapping merges. For the linear/
simple-branch histories this project's `orbit merge` produces, it's always
correct; a production-grade engine would implement full virtual-merge-base
computation for pathological histories.

## Checkout (`checkout.ts`) and Reset (`reset.ts`)

`checkout` refuses to discard uncommitted changes unless `--force` is
passed, then deletes files the target tree doesn't have, writes every file
the target tree does have, and rewrites the index to match exactly —
checkout always leaves you in a clean, `HEAD == index == working tree` state.
`reset --hard` does the same but also force-moves the branch ref backward,
discarding commits.

## A known, honestly-documented rough edge

Mid-conflict, `orbit status` shows a conflicted file as both "staged
deleted" and "untracked" rather than a proper "unmerged" state. Real Git's
index has three-way conflict stages (ours/theirs/base) per path; this
engine's simplified JSON index doesn't model that. It doesn't break the
actual resolve → `orbit add` → `orbit commit` flow (verified in
`merge.test.ts` — completing a resolved merge correctly produces a
two-parent commit), it's just a cosmetic status-display gap.
