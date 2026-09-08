import path from "node:path";
import {
  initRepository,
  writeBranchRef,
  writeHeadSymbolic,
  readConfig,
  writeConfig,
  checkout,
} from "@codeorbit/git-engine";
import { RemoteClient } from "../remote/client.js";
import { fetchReachableObjects } from "../remote/objectSync.js";
import { writeRemoteRef } from "../remote/refs.js";
import { green, cyan } from "../utils/colors.js";
import { fail } from "../utils/context.js";

/**
 * `orbit clone <url> [dir]`
 *
 * Flow (spec section 35):
 *   1. authenticate if needed (RemoteClient reads stored credentials)
 *   2. create local repository (orbit init under the hood)
 *   3. download refs (getRefs)
 *   4. download required objects (BFS from each branch tip)
 *   5. create working tree (checkout the default branch)
 *   6. create index (checkout rebuilds it to match the tree)
 *   7. set HEAD (writeHeadSymbolic)
 *   8. ready for development
 */
export async function cloneCommand(url: string, targetDirArg: string | undefined): Promise<void> {
  const inferredName = url.replace(/\/+$/, "").split("/").pop() || "repository";
  const targetDir = path.resolve(process.cwd(), targetDirArg ?? inferredName);

  console.log(cyan(`Cloning into '${path.basename(targetDir)}' ...`));

  const { mkdir } = await import("node:fs/promises");
  await mkdir(targetDir, { recursive: true });

  const paths = await initRepository(targetDir);
  const config = await readConfig(paths);
  config.remotes.origin = { url };
  await writeConfig(paths, config);

  const client = new RemoteClient(url);
  const refs = await client.getRefs();

  if (Object.keys(refs.branches).length === 0) {
    console.log(green("Cloned an empty repository."));
    return;
  }

  let totalDownloaded = 0;
  for (const [branch, hash] of Object.entries(refs.branches)) {
    totalDownloaded += await fetchReachableObjects(paths, client, hash);
    await writeBranchRef(paths.codeorbitDir, branch, hash);
    await writeRemoteRef(paths, "origin", branch, hash);
  }
  console.log(cyan(`Downloaded ${totalDownloaded} object(s).`));

  const headBranch = refs.headBranch in refs.branches ? refs.headBranch : Object.keys(refs.branches)[0];
  await writeHeadSymbolic(paths.codeorbitDir, headBranch);
  await checkout(paths, headBranch, { force: true });

  console.log(green(`Done. Checked out '${headBranch}' in ${targetDir}`));
}

// Surfaced for tests / callers that want a fail-fast guard before starting
// a long clone against an unreachable remote.
export async function assertReachable(url: string): Promise<void> {
  try {
    await new RemoteClient(url).getRefs();
  } catch (err) {
    fail(`fatal: could not reach remote '${url}': ${(err as Error).message}`);
  }
}
