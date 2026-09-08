import { readFile, writeFile, rm, access } from "node:fs/promises";
import path from "node:path";
import type { RepoPaths } from "./repository.js";

/** While a merge has unresolved conflicts, MERGE_HEAD records the *other*
 * commit being merged in, so that once the user resolves conflicts and
 * runs `orbit add . && orbit commit`, commitLogic can create a proper
 * two-parent merge commit instead of an ordinary one. This mirrors real
 * Git's MERGE_HEAD file. */
function mergeHeadPath(paths: RepoPaths): string {
  return path.join(paths.codeorbitDir, "MERGE_HEAD");
}

export async function writeMergeHead(paths: RepoPaths, commitHash: string): Promise<void> {
  await writeFile(mergeHeadPath(paths), `${commitHash}\n`, "utf8");
}

export async function readMergeHead(paths: RepoPaths): Promise<string | null> {
  try {
    return (await readFile(mergeHeadPath(paths), "utf8")).trim();
  } catch {
    return null;
  }
}

export async function clearMergeHead(paths: RepoPaths): Promise<void> {
  await rm(mergeHeadPath(paths), { force: true });
}

export async function isMerging(paths: RepoPaths): Promise<boolean> {
  try {
    await access(mergeHeadPath(paths));
    return true;
  } catch {
    return false;
  }
}
