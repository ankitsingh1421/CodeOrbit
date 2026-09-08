import { readCommit } from "./commitObject.js";
import { readTree } from "./treeObject.js";
import { objectExists } from "./objectStore.js";

/**
 * Walks everything reachable from a commit — the commit itself, its whole
 * tree hierarchy, every blob referenced, and (recursively) every ancestor
 * commit and *their* trees/blobs — and returns the full set of object
 * hashes involved.
 *
 * This is the basis for CodeOrbit's smart-protocol-style push/pull: instead
 * of transferring a whole repository every time, the client and server
 * each compute "what does history starting at commit X require?" and only
 * the objects the OTHER side doesn't already have get sent.
 */
export async function collectReachableObjects(
  objectsDir: string,
  startCommitHash: string,
): Promise<Set<string>> {
  const seen = new Set<string>();
  const commitQueue = [startCommitHash];
  const seenCommits = new Set<string>();

  while (commitQueue.length) {
    const commitHash = commitQueue.shift()!;
    if (seenCommits.has(commitHash)) continue;
    seenCommits.add(commitHash);
    seen.add(commitHash);

    const commitData = await readCommit(objectsDir, commitHash);
    seen.add(commitData.tree);
    await collectTreeObjects(objectsDir, commitData.tree, seen);

    if (commitData.parent) commitQueue.push(commitData.parent);
    if (commitData.parent2) commitQueue.push(commitData.parent2);
  }

  return seen;
}

async function collectTreeObjects(
  objectsDir: string,
  treeHash: string,
  seen: Set<string>,
): Promise<void> {
  const entries = await readTree(objectsDir, treeHash);
  for (const entry of entries) {
    seen.add(entry.hash);
    if (entry.type === "tree") {
      await collectTreeObjects(objectsDir, entry.hash, seen);
    }
  }
}

/** Given a set of candidate hashes, returns only the ones NOT already
 * present in the local object store — i.e. what actually needs to be sent
 * over the wire. This is "avoid sending duplicate objects" from the spec. */
export async function findMissingObjects(
  objectsDir: string,
  candidateHashes: Iterable<string>,
): Promise<string[]> {
  const missing: string[] = [];
  for (const hash of candidateHashes) {
    if (!(await objectExists(objectsDir, hash))) {
      missing.push(hash);
    }
  }
  return missing;
}
