import type { RepoPaths } from "./repository.js";
import { loadIgnoreMatcher } from "./ignore.js";
import { listWorkingFiles, readWorkingFile, workingFileExists } from "./workingTree.js";
import { readIndex, indexToMap } from "./stagingIndex.js";
import { flattenTree } from "./treeObject.js";
import { readCommit } from "./commitObject.js";
import { resolveHead } from "./refs.js";
import { hashObject } from "./objectStore.js";

export interface StatusResult {
  staged: { added: string[]; modified: string[]; deleted: string[] };
  notStaged: { modified: string[]; deleted: string[] };
  untracked: string[];
  isClean: boolean;
}

/**
 * `orbit status` compares THREE snapshots of the project:
 *
 *   1. HEAD's tree   — what the last commit recorded (committed state)
 *   2. The index     — what's staged for the *next* commit
 *   3. The working directory — what's actually on disk right now
 *
 * "Staged" changes = (2) vs (1). "Not staged" changes = (3) vs (2).
 * A file only shows as "untracked" if it's in (3) but not in (2) at all.
 *
 * We hash working-directory content on the fly (without writing it to the
 * object store — status is read-only) purely to compare it against the
 * index's recorded hash; this is how we distinguish "identical content,
 * different mtime" (clean) from an actual edit.
 */
export async function status(paths: RepoPaths): Promise<StatusResult> {
  const headHash = await resolveHead(paths.codeorbitDir);
  const headTree = headHash
    ? await flattenTree(paths.objectsDir, (await readCommit(paths.objectsDir, headHash)).tree)
    : new Map<string, string>();

  const indexEntries = await readIndex(paths);
  const indexMap = indexToMap(indexEntries);

  const ignore = await loadIgnoreMatcher(paths.workdir);
  const workingFiles = await listWorkingFiles(paths.workdir, ignore);
  const workingSet = new Set(workingFiles);

  const staged = { added: [] as string[], modified: [] as string[], deleted: [] as string[] };
  const notStaged = { modified: [] as string[], deleted: [] as string[] };
  const untracked: string[] = [];

  // --- staged: index vs HEAD tree ---
  for (const [filePath, entry] of indexMap) {
    const headHashForFile = headTree.get(filePath);
    if (headHashForFile === undefined) {
      staged.added.push(filePath);
    } else if (headHashForFile !== entry.hash) {
      staged.modified.push(filePath);
    }
  }
  for (const [filePath] of headTree) {
    if (!indexMap.has(filePath)) {
      staged.deleted.push(filePath);
    }
  }

  // --- not staged: working directory vs index ---
  for (const filePath of workingFiles) {
    const entry = indexMap.get(filePath);
    if (!entry) {
      untracked.push(filePath);
      continue;
    }
    const content = await readWorkingFile(paths.workdir, filePath);
    const currentHash = hashObject("blob", content);
    if (currentHash !== entry.hash) {
      notStaged.modified.push(filePath);
    }
  }
  for (const [filePath] of indexMap) {
    if (!workingSet.has(filePath) && !(await workingFileExists(paths.workdir, filePath))) {
      notStaged.deleted.push(filePath);
    }
  }

  const isClean =
    staged.added.length === 0 &&
    staged.modified.length === 0 &&
    staged.deleted.length === 0 &&
    notStaged.modified.length === 0 &&
    notStaged.deleted.length === 0 &&
    untracked.length === 0;

  return {
    staged: sortAll(staged),
    notStaged: sortAll(notStaged),
    untracked: untracked.sort(),
    isClean,
  };
}

function sortAll<T extends Record<string, string[]>>(obj: T): T {
  for (const key of Object.keys(obj)) obj[key as keyof T].sort();
  return obj;
}
