import type { RepoPaths } from "./repository.js";
import { diffLines, type DiffOp } from "./diff.js";
import { readIndex, indexToMap } from "./stagingIndex.js";
import { flattenTree } from "./treeObject.js";
import { readCommit } from "./commitObject.js";
import { readBlob } from "./blob.js";
import { resolveHead, readBranchRef } from "./refs.js";
import { readWorkingFile, workingFileExists } from "./workingTree.js";

export interface FileDiff {
  path: string;
  ops: DiffOp[];
}

async function blobText(objectsDir: string, hash: string | undefined): Promise<string> {
  if (!hash) return "";
  return (await readBlob(objectsDir, hash)).toString("utf8");
}

/** `orbit diff` — working directory vs the staging index (unstaged changes). */
export async function diffWorkingVsIndex(paths: RepoPaths): Promise<FileDiff[]> {
  const indexMap = indexToMap(await readIndex(paths));
  const results: FileDiff[] = [];

  for (const [filePath, entry] of indexMap) {
    const oldText = await blobText(paths.objectsDir, entry.hash);
    const existsOnDisk = await workingFileExists(paths.workdir, filePath);
    const newText = existsOnDisk ? (await readWorkingFile(paths.workdir, filePath)).toString("utf8") : "";
    if (oldText === newText) continue;
    results.push({ path: filePath, ops: diffLines(oldText, newText) });
  }

  return results;
}

/** `orbit diff --staged` — staging index vs HEAD's tree (staged changes
 * that will land in the next commit). */
export async function diffStagedVsHead(paths: RepoPaths): Promise<FileDiff[]> {
  const headHash = await resolveHead(paths.codeorbitDir);
  const headTree = headHash
    ? await flattenTree(paths.objectsDir, (await readCommit(paths.objectsDir, headHash)).tree)
    : new Map<string, string>();
  const indexMap = indexToMap(await readIndex(paths));

  const results: FileDiff[] = [];
  const allPaths = new Set([...headTree.keys(), ...indexMap.keys()]);

  for (const filePath of allPaths) {
    const oldHash = headTree.get(filePath);
    const newHash = indexMap.get(filePath)?.hash;
    if (oldHash === newHash) continue;
    const oldText = await blobText(paths.objectsDir, oldHash);
    const newText = await blobText(paths.objectsDir, newHash);
    results.push({ path: filePath, ops: diffLines(oldText, newText) });
  }

  return results;
}

/** `orbit diff <ref>` — HEAD's tree vs an arbitrary commit or branch's
 * tree. Accepts either a branch name or a raw commit hash. */
export async function diffAgainstCommit(paths: RepoPaths, ref: string): Promise<FileDiff[]> {
  const headHash = await resolveHead(paths.codeorbitDir);
  if (!headHash) throw new Error("fatal: no commits yet");

  const branchHash = await readBranchRef(paths.codeorbitDir, ref);
  const otherHash = branchHash ?? ref;

  const [headCommit, otherCommit] = await Promise.all([
    readCommit(paths.objectsDir, headHash),
    readCommit(paths.objectsDir, otherHash),
  ]);
  const [headTree, otherTree] = await Promise.all([
    flattenTree(paths.objectsDir, headCommit.tree),
    flattenTree(paths.objectsDir, otherCommit.tree),
  ]);

  const results: FileDiff[] = [];
  const allPaths = new Set([...headTree.keys(), ...otherTree.keys()]);
  for (const filePath of allPaths) {
    const oldHash = otherTree.get(filePath); // "old" = the ref we're comparing against
    const newHash = headTree.get(filePath); // "new" = HEAD
    if (oldHash === newHash) continue;
    const oldText = await blobText(paths.objectsDir, oldHash);
    const newText = await blobText(paths.objectsDir, newHash);
    results.push({ path: filePath, ops: diffLines(oldText, newText) });
  }
  return results;
}
