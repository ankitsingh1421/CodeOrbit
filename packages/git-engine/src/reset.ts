import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import type { RepoPaths } from "./repository.js";
import { readCommit } from "./commitObject.js";
import { flattenTree, FILE_MODE, type IndexEntry } from "./treeObject.js";
import { readBlob } from "./blob.js";
import { resolveHead, currentBranch, writeBranchRef } from "./refs.js";
import { readIndex, writeIndex, removeIndexEntry } from "./stagingIndex.js";

/**
 * `orbit reset` (no args) — unstage everything: reset the index back to
 * match HEAD's tree, leaving the working directory untouched. This is the
 * "I staged too much, back it out" command.
 */
export async function resetMixed(paths: RepoPaths): Promise<void> {
  const headHash = await resolveHead(paths.codeorbitDir);
  if (!headHash) {
    await writeIndex(paths, []);
    return;
  }
  const commitData = await readCommit(paths.objectsDir, headHash);
  const tree = await flattenTree(paths.objectsDir, commitData.tree);
  const entries: IndexEntry[] = [...tree].map(([p, hash]) => ({
    path: p,
    hash,
    mode: FILE_MODE,
    type: "blob",
  }));
  await writeIndex(paths, entries);
}

/**
 * `orbit reset <file>` — unstage a single file (remove it from the index,
 * leaving both HEAD and the working directory untouched). Matches Git's
 * `git reset <file>` semantics.
 */
export async function resetFile(paths: RepoPaths, filePath: string): Promise<void> {
  await removeIndexEntry(paths, filePath);
}

/**
 * `orbit reset --hard [<commit>]` — move the current branch ref (and HEAD)
 * to the given commit (defaults to HEAD, i.e. discard uncommitted work),
 * and forcibly overwrite the index AND working directory to match. This is
 * destructive by design — real Git warns for the same reason.
 */
export async function resetHard(paths: RepoPaths, targetCommit?: string): Promise<string> {
  const headHash = targetCommit ?? (await resolveHead(paths.codeorbitDir));
  if (!headHash) {
    throw new Error("fatal: no commit to reset to");
  }

  const commitData = await readCommit(paths.objectsDir, headHash);
  const tree = await flattenTree(paths.objectsDir, commitData.tree);

  const oldIndex = await readIndex(paths);
  const targetPaths = new Set(tree.keys());
  for (const entry of oldIndex) {
    if (!targetPaths.has(entry.path)) {
      await rm(path.join(paths.workdir, entry.path), { force: true });
    }
  }

  const newEntries: IndexEntry[] = [];
  for (const [filePath, hash] of tree) {
    const content = await readBlob(paths.objectsDir, hash);
    const dest = path.join(paths.workdir, filePath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, content);
    newEntries.push({ path: filePath, hash, mode: FILE_MODE, type: "blob" });
  }
  await writeIndex(paths, newEntries);

  const branch = await currentBranch(paths.codeorbitDir);
  if (branch) {
    await writeBranchRef(paths.codeorbitDir, branch, headHash);
  }

  return headHash;
}
