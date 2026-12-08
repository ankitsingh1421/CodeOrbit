import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { RepoPaths } from "./repository.js";
import { readCommit } from "./commitObject.js";
import { flattenTree, FILE_MODE, type IndexEntry } from "./treeObject.js";
import { readBlob } from "./blob.js";
import { currentBranch, readBranchRef, writeBranchRef, resolveHead } from "./refs.js";
import { writeIndex } from "./stagingIndex.js";
import { writeMergeHead } from "./mergeState.js";
import { commit as createCommitObject } from "./commitLogic.js";

export type MergeResultKind = "up-to-date" | "fast-forward" | "merged" | "conflict";

export interface MergeResult {
  kind: MergeResultKind;
  commitHash?: string;
  conflicts?: string[];
}

/** Walk parent + parent2 pointers to collect every reachable ancestor
 * (including the starting commit itself). Used to find a merge base. */
async function collectAncestors(paths: RepoPaths, start: string): Promise<Set<string>> {
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const hash = queue.shift()!;
    if (seen.has(hash)) continue;
    seen.add(hash);
    const data = await readCommit(paths.objectsDir, hash);
    if (data.parent) queue.push(data.parent);
    if (data.parent2) queue.push(data.parent2);
  }
  return seen;
}
/** Finds a common ancestor of two commits via BFS from `b` outward,
 * checking membership in `a`'s full ancestor set. Not guaranteed to be the
 * unique *lowest* common ancestor in pathological histories with multiple
 * merge commits, but correct and sufficient for the linear/simple-merge
 * histories this engine's `orbit merge` produces. */
export async function findMergeBase(paths: RepoPaths, a: string, b: string): Promise<string | null> {
  const ancestorsOfA = await collectAncestors(paths, a);
  const queue = [b];
  const seen = new Set<string>();
  while (queue.length) {
    const hash = queue.shift()!;
    if (seen.has(hash)) continue;
    seen.add(hash);
    if (ancestorsOfA.has(hash)) return hash;
    const data = await readCommit(paths.objectsDir, hash);
    if (data.parent) queue.push(data.parent);
    if (data.parent2) queue.push(data.parent2);
  }
  return null;
}

const CONFLICT_START = "<<<<<<< HEAD";
const CONFLICT_MID = "=======";
const CONFLICT_END = ">>>>>>>";

/**
 * `orbit merge <branch>`
 *
 * 1. **Up to date**: target is already an ancestor of HEAD -> no-op.
 * 2. **Fast-forward**: HEAD is an ancestor of target -> no real "merge" is
 *    needed, we just move the current branch's ref forward to target's
 *    commit and sync the working tree. This is why fast-forwards produce
 *    no merge commit — the history was already linear.
 * 3. **Three-way merge**: find the common ancestor (merge base), then for
 *    every path across base/ours/theirs, apply the standard three-way
 *    merge rule: if only one side changed it from the base, take that
 *    side; if both sides changed it identically, no conflict; if both
 *    changed it *differently*, conflict — write `<<<<<<< HEAD / ======= /
 *    >>>>>>> branch` markers into the working file and let the user
 *    resolve by hand.
 */
export async function merge(paths: RepoPaths, branchName: string): Promise<MergeResult> {
  const targetHash = await readBranchRef(paths.codeorbitDir, branchName);
  if (!targetHash) {
    throw new Error(`fatal: branch '${branchName}' not found`);
  }
  return mergeCommitHash(paths, targetHash, branchName);
}

/**
 * Core three-way-merge implementation, parameterized on a raw target
 * commit hash + a display label for conflict markers, instead of a local
 * branch name. `merge()` above is a thin wrapper around this for the CLI's
 * `orbit merge <branch>`; `orbit pull` (see remote/pull.ts) calls this
 * directly with a commit hash just fetched from the remote, labeled
 * "origin/<branch>", since that commit doesn't have — and doesn't need — a
 * local branch ref of its own.
 */
export async function mergeCommitHash(
  paths: RepoPaths,
  targetHash: string,
  label: string,
): Promise<MergeResult> {
  const currentHash = await resolveHead(paths.codeorbitDir);
  if (!currentHash) {
    throw new Error("fatal: cannot merge — no commits on the current branch yet");
  }
  const activeBranch = await currentBranch(paths.codeorbitDir);
  if (!activeBranch) {
    throw new Error("fatal: cannot merge while in detached HEAD state");
  }

  if (currentHash === targetHash) {
    return { kind: "up-to-date" };
  }

  const targetAncestors = await collectAncestors(paths, targetHash);
  if (targetAncestors.has(currentHash)) {
    // HEAD is behind target with a straight line between them -> fast-forward.
    await writeBranchRef(paths.codeorbitDir, activeBranch, targetHash);
    const { checkout } = await import("./checkout.js");
    await checkout(paths, activeBranch, { force: true });
    return { kind: "fast-forward", commitHash: targetHash };
  }

  const currentAncestors = await collectAncestors(paths, currentHash);
  if (currentAncestors.has(targetHash)) {
    return { kind: "up-to-date" };
  }

  const baseHash = await findMergeBase(paths, currentHash, targetHash);
  if (!baseHash) {
    throw new Error("fatal: no common ancestor found — cannot merge unrelated histories");
  }

  const [baseCommit, oursCommit, theirsCommit] = await Promise.all([
    readCommit(paths.objectsDir, baseHash),
    readCommit(paths.objectsDir, currentHash),
    readCommit(paths.objectsDir, targetHash),
  ]);

  const [baseTree, oursTree, theirsTree] = await Promise.all([
    flattenTree(paths.objectsDir, baseCommit.tree),
    flattenTree(paths.objectsDir, oursCommit.tree),
    flattenTree(paths.objectsDir, theirsCommit.tree),
  ]);

  const allPaths = new Set([...baseTree.keys(), ...oursTree.keys(), ...theirsTree.keys()]);
  const conflicts: string[] = [];
  const resolvedIndex: IndexEntry[] = [];

  for (const filePath of allPaths) {
    const baseFileHash = baseTree.get(filePath);
    const oursFileHash = oursTree.get(filePath);
    const theirsFileHash = theirsTree.get(filePath);

    if (oursFileHash === theirsFileHash) {
      // Identical on both sides (including both-deleted, both-unchanged).
      if (oursFileHash) {
        resolvedIndex.push({ path: filePath, hash: oursFileHash, mode: FILE_MODE, type: "blob" });
      }
      continue;
    }

    if (theirsFileHash === baseFileHash) {
      // Unchanged on their side -> take ours (added, modified, or deleted).
      if (oursFileHash) {
        resolvedIndex.push({ path: filePath, hash: oursFileHash, mode: FILE_MODE, type: "blob" });
      }
      continue;
    }

    if (oursFileHash === baseFileHash) {
      // Unchanged on our side -> take theirs.
      if (theirsFileHash) {
        resolvedIndex.push({ path: filePath, hash: theirsFileHash, mode: FILE_MODE, type: "blob" });
      }
      continue;
    }

    // Both sides changed it differently (or one deleted while the other
    // modified) -> conflict. Write conflict markers into the working file.
    conflicts.push(filePath);
    const oursContent = oursFileHash ? await readBlob(paths.objectsDir, oursFileHash) : Buffer.from("");
    const theirsContent = theirsFileHash
      ? await readBlob(paths.objectsDir, theirsFileHash)
      : Buffer.from("");

    const merged = Buffer.concat([
      Buffer.from(`${CONFLICT_START}\n`),
      oursContent,
      oursContent.length && !oursContent.toString("utf8").endsWith("\n")
        ? Buffer.from("\n")
        : Buffer.alloc(0),
      Buffer.from(`${CONFLICT_MID}\n`),
      theirsContent,
      theirsContent.length && !theirsContent.toString("utf8").endsWith("\n")
        ? Buffer.from("\n")
        : Buffer.alloc(0),
      Buffer.from(`${CONFLICT_END} ${label}\n`),
    ]);

    const dest = path.join(paths.workdir, filePath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, merged);
    // Conflicted files are intentionally left OUT of the index — they must
    // be `orbit add`-ed after the user resolves them by hand.
  }

  if (conflicts.length > 0) {
    await writeMergeHead(paths, targetHash);
    // Still write the non-conflicting resolved files + index entries so
    // `orbit status` reflects a partially-merged working tree.
    for (const entry of resolvedIndex) {
      const content = await readBlob(paths.objectsDir, entry.hash);
      const dest = path.join(paths.workdir, entry.path);
      await mkdir(path.dirname(dest), { recursive: true });
      await writeFile(dest, content);
    }
    await writeIndex(paths, resolvedIndex);
    return { kind: "conflict", conflicts: conflicts.sort() };
  }

  // No conflicts: write the resolved files, stage them, record MERGE_HEAD,
  // then delegate to commitLogic.commit() — it detects MERGE_HEAD, attaches
  // it as the second parent, and (importantly) skips its usual "identical
  // to parent's tree -> nothing to commit" guard while a merge is pending,
  // since a merge commit is legitimate even if it reproduces an existing tree.
  for (const entry of resolvedIndex) {
    const content = await readBlob(paths.objectsDir, entry.hash);
    const dest = path.join(paths.workdir, entry.path);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, content);
  }
  await writeIndex(paths, resolvedIndex);
  await writeMergeHead(paths, targetHash);

  const commitHash = await createCommitObject(paths, {
    message: `Merge ${label} into ${activeBranch}`,
    author: { name: "orbit", email: "orbit@codeorbit.local" },
  });

  return { kind: "merged", commitHash };
}
