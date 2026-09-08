import { mkdir, writeFile, unlink, rmdir } from "node:fs/promises";
import path from "node:path";
import type { RepoPaths } from "./repository.js";
import { readCommit } from "./commitObject.js";
import { flattenTree, FILE_MODE } from "./treeObject.js";
import { readBlob } from "./blob.js";
import {
  readBranchRef,
  writeHeadSymbolic,
  writeHeadDetached,
  resolveHead,
} from "./refs.js";
import { readIndex, writeIndex } from "./stagingIndex.js";
import { status } from "./status.js";
import { createBranch } from "./branch.js";
import type { IndexEntry } from "./treeObject.js";

export interface CheckoutOptions {
  createNew?: boolean;
  force?: boolean;
}

/**
 * `orbit checkout <branch>` / `orbit checkout -b <new-branch>`
 *
 * 1. Resolve the target (branch ref, or a raw commit hash for detached
 *    HEAD) to a tree.
 * 2. Refuse to clobber uncommitted work, unless --force is passed — real
 *    Git's safety net for "you're about to lose changes."
 * 3. Delete currently-tracked files that don't exist in the target tree,
 *    write every file the target tree lists, and overwrite the index so it
 *    matches the target tree exactly (checkout always leaves you in a
 *    "staged == HEAD == working tree" clean state).
 * 4. Move HEAD: symbolic ref if checking out a branch, detached hash
 *    otherwise.
 */
export async function checkout(
  paths: RepoPaths,
  target: string,
  options: CheckoutOptions = {},
): Promise<string> {
  if (options.createNew) {
    await createBranch(paths, target);
  }

  if (!options.force) {
    const current = await status(paths);
    if (!current.isClean) {
      throw new Error(
        "fatal: your local changes would be overwritten by checkout.\n" +
          "       commit, stash, or use --force to discard them.",
      );
    }
  }

  const branchHash = await readBranchRef(paths.codeorbitDir, target);
  const targetCommitHash = branchHash ?? target; // fall back to treating it as a raw commit hash
  const isBranch = branchHash !== null;

  const commitData = await readCommit(paths.objectsDir, targetCommitHash);
  const targetFiles = await flattenTree(paths.objectsDir, commitData.tree);

  const oldIndex = await readIndex(paths);
  const oldPaths = new Set(oldIndex.map((e) => e.path));

  // Remove tracked files that no longer exist in the target tree.
  for (const oldPath of oldPaths) {
    if (!targetFiles.has(oldPath)) {
      await unlink(path.join(paths.workdir, oldPath)).catch(() => undefined);
    }
  }

  // Write every file from the target tree and rebuild the index to match.
  const newIndex: IndexEntry[] = [];
  for (const [filePath, hash] of targetFiles) {
    const content = await readBlob(paths.objectsDir, hash);
    const dest = path.join(paths.workdir, filePath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, content);
    newIndex.push({ path: filePath, hash, mode: FILE_MODE, type: "blob" });
  }
  await writeIndex(paths, newIndex);

  await cleanEmptyDirs(paths.workdir, paths.workdir);

  if (isBranch) {
    await writeHeadSymbolic(paths.codeorbitDir, target);
  } else {
    await writeHeadDetached(paths.codeorbitDir, targetCommitHash);
  }

  return targetCommitHash;
}

/** Best-effort cleanup of directories left empty after removing files
 * during checkout — cosmetic only, never touches .codeorbit. */
async function cleanEmptyDirs(root: string, dir: string): Promise<void> {
  if (path.basename(dir) === ".codeorbit") return;
  const { readdir } = await import("node:fs/promises");
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      await cleanEmptyDirs(root, path.join(dir, entry.name));
    }
  }
  if (dir !== root) {
    try {
      const remaining = await readdir(dir);
      if (remaining.length === 0) await rmdir(dir);
    } catch {
      // ignore
    }
  }
}

export async function currentCommitHash(paths: RepoPaths): Promise<string | null> {
  return resolveHead(paths.codeorbitDir);
}
