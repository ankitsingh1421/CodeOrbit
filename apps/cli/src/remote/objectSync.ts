import {
  writeObject,
  readObject,
  objectExists,
  parseCommit,
  parseTree,
  type RepoPaths,
} from "@codeorbit/git-engine";
import { RemoteClient } from "./client.js";

/**
 * BFS-fetch every object reachable from `startCommitHash` that the local
 * store doesn't already have, downloading commit -> tree -> blob/subtree
 * as each is discovered. This is the client-side half of "pull": the
 * server-side half (push) uses collectReachableObjects + findMissingObjects
 * from the engine directly, since the server has full local FS access to
 * its own bare storage.
 *
 * We stop expanding any branch of the walk as soon as we hit an object
 * that already exists locally — everything reachable from an object we
 * already fully have is guaranteed to already be present too, because
 * objects are only ever written to our store as part of a complete push.
 */
export async function fetchReachableObjects(
  paths: RepoPaths,
  client: RemoteClient,
  startCommitHash: string,
): Promise<number> {
  const queue = [startCommitHash];
  const seen = new Set<string>();
  let downloaded = 0;

  while (queue.length) {
    const hash = queue.shift()!;
    if (seen.has(hash)) continue;
    seen.add(hash);

    if (await objectExists(paths.objectsDir, hash)) {
      continue; // already have it (and transitively everything below it)
    }

    const remoteObj = await client.downloadObject(hash);
    const content = Buffer.from(remoteObj.contentBase64, "base64");
    await writeObject(paths.objectsDir, remoteObj.type, content);
    downloaded++;

    if (remoteObj.type === "commit") {
      const commitData = parseCommit(content);
      queue.push(commitData.tree);
      if (commitData.parent) queue.push(commitData.parent);
      if (commitData.parent2) queue.push(commitData.parent2);
    } else if (remoteObj.type === "tree") {
      for (const entry of parseTree(content)) {
        queue.push(entry.hash);
      }
    }
    // blob: no further references to walk
  }

  return downloaded;
}

// re-exported for callers that already have a local object and just want
// to inspect it without a second import line
export { readObject };
