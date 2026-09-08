import { RemoteClient } from "../remote/client.js";
import { fetchReachableObjects } from "../remote/objectSync.js";
import { writeRemoteRef } from "../remote/refs.js";
import { resolveRemoteUrl } from "./remote.js";
import { green, cyan } from "../utils/colors.js";

/**
 * `orbit fetch origin` — downloads new objects and updates the
 * remote-tracking refs (`refs/remotes/<remote>/<branch>`) WITHOUT touching
 * the current branch or working directory. This is the "download only"
 * half of pull — exactly like real Git, fetch is always safe to run.
 */
export async function fetchCommand(remoteName: string): Promise<void> {
  const { paths, url } = await resolveRemoteUrl(remoteName);
  const client = new RemoteClient(url);

  console.log(cyan(`Fetching from ${url} ...`));
  const refs = await client.getRefs();

  let totalDownloaded = 0;
  for (const [branch, hash] of Object.entries(refs.branches)) {
    totalDownloaded += await fetchReachableObjects(paths, client, hash);
    await writeRemoteRef(paths, remoteName, branch, hash);
  }

  console.log(
    green(
      `Fetched ${totalDownloaded} new object(s). Updated remote-tracking refs for ${Object.keys(refs.branches).length} branch(es).`,
    ),
  );
}
