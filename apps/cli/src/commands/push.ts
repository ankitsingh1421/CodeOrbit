import {
  collectReachableObjects,
  currentBranch,
  resolveHead,
  readObject,
} from "@codeorbit/git-engine";
import { RemoteClient } from "../remote/client.js";
import { resolveRemoteUrl } from "./remote.js";
import { green, cyan, red } from "../utils/colors.js";
import { fail } from "../utils/context.js";

/**
 * `orbit push origin main`
 *
 * Implements the exact flow from the spec:
 *   1. authenticate (handled by RemoteClient via stored credentials)
 *   2. server checks permission (server-side, on every request)
 *   3. send refs (we ask the server what it currently has via getRefs())
 *   4. server determines missing objects (findMissingObjects round-trip)
 *   5. client sends missing objects (uploadObjects, base64 batch)
 *   6. server validates objects (server re-hashes on write — see api)
 *   7. server updates refs (updateRef, with a fast-forward check)
 *   8/9. server triggers webhooks + CI (handled server-side)
 */
export async function pushCommand(remoteName: string, branch: string | undefined, options: { force?: boolean }): Promise<void> {
  const { paths, url } = await resolveRemoteUrl(remoteName);
  const client = new RemoteClient(url);

  const branchToPush = branch ?? (await currentBranch(paths.codeorbitDir));
  if (!branchToPush) {
    fail("fatal: you are in detached HEAD state; specify a branch to push");
  }

  const localHash = await resolveHead(paths.codeorbitDir);
  if (!localHash) {
    fail(`fatal: branch '${branchToPush}' has no commits`);
  }

  console.log(cyan(`Pushing ${branchToPush} to ${url} ...`));

  const refs = await client.getRefs();
  const remoteHash = refs.branches[branchToPush] ?? null;

  const candidateHashes = await collectReachableObjects(paths.objectsDir, localHash);
  const missing = await client.findMissingObjects([...candidateHashes]);

  if (missing.length > 0) {
    console.log(cyan(`Uploading ${missing.length} object(s) ...`));
    const objects = [];
    for (const hash of missing) {
      const obj = await readObject(paths.objectsDir, hash);
      objects.push({ hash, type: obj.type, contentBase64: obj.content.toString("base64") });
    }
    // Batch in chunks so a single request body doesn't grow unbounded.
    const CHUNK = 50;
    let uploaded = 0;
    for (let i = 0; i < objects.length; i += CHUNK) {
      const chunk = objects.slice(i, i + CHUNK);
      const res = await client.uploadObjects(chunk);
      uploaded += res.written;
    }
    console.log(green(`Uploaded ${uploaded} object(s).`));
  } else {
    console.log(cyan("Remote already has all required objects."));
  }

  try {
    const result = await client.updateRef(branchToPush, {
      oldHash: remoteHash,
      newHash: localHash,
      force: options.force,
    });
    console.log(
      green(
        `${result.fastForward ? "" : "(forced) "}${branchToPush} -> ${result.hash.slice(0, 8)}`,
      ),
    );
  } catch (err) {
    console.error(red((err as Error).message));
    console.error(cyan("Hint: fetch/pull first, or use --force if you're sure."));
    process.exitCode = 1;
  }
}
