import type { RepoPaths } from "./repository.js";
import { readIndex } from "./stagingIndex.js";
import { buildTreeFromIndex } from "./treeObject.js";
import { writeCommit, readCommit, type CommitIdentity } from "./commitObject.js";
import { currentBranch, resolveHead, writeBranchRef, writeHeadDetached } from "./refs.js";
import { readMergeHead, clearMergeHead } from "./mergeState.js";

export interface CommitOptions {
  message: string;
  author: Omit<CommitIdentity, "timestamp">;
  /** Injectable for deterministic tests; defaults to "now". */
  now?: () => number;
}

/**
 * `orbit commit -m "message"`
 *
 * Flow (exactly the pipeline described in the spec):
 *
 *   Index -> buildTreeFromIndex -> Tree hash
 *   Tree hash + current HEAD commit (as parent) -> Commit object
 *   Commit hash -> written to the current branch's ref
 *   HEAD (symbolic) already points at that branch, so it "moves" too
 *
 * Refuses to create an empty commit (tree identical to parent's tree) —
 * mirrors Git's "nothing to commit" behavior and is a good interview point
 * about why content-addressing makes that check a single hash comparison.
 */
export async function commit(paths: RepoPaths, options: CommitOptions): Promise<string> {
  const entries = await readIndex(paths);
  if (entries.length === 0) {
    throw new Error("fatal: nothing to commit (staging index is empty)");
  }

  const treeHash = await buildTreeFromIndex(paths.objectsDir, entries);
  const parentHash = await resolveHead(paths.codeorbitDir);
  const mergeParentHash = await readMergeHead(paths);

  if (parentHash && !mergeParentHash) {
    const parentCommit = await readCommit(paths.objectsDir, parentHash);
    if (parentCommit.tree === treeHash) {
      throw new Error("nothing to commit, working tree clean");
    }
  }

  const now = options.now ? options.now() : Math.floor(Date.now() / 1000);
  const identity: CommitIdentity = { ...options.author, timestamp: now };

  const commitHash = await writeCommit(paths.objectsDir, {
    tree: treeHash,
    parent: parentHash,
    parent2: mergeParentHash,
    author: identity,
    committer: identity,
    message: options.message,
  });

  const branch = await currentBranch(paths.codeorbitDir);
  if (branch) {
    await writeBranchRef(paths.codeorbitDir, branch, commitHash);
  } else {
    // Detached HEAD: move HEAD itself instead of a branch ref.
    await writeHeadDetached(paths.codeorbitDir, commitHash);
  }

  if (mergeParentHash) {
    await clearMergeHead(paths);
  }

  return commitHash;
}
