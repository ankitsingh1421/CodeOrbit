import { mergeCommitHash, currentBranch } from "@codeorbit/git-engine";
import { RemoteClient } from "../remote/client.js";
import { fetchReachableObjects } from "../remote/objectSync.js";
import { writeRemoteRef } from "../remote/refs.js";
import { resolveRemoteUrl } from "./remote.js";
import { green, red, yellow, cyan } from "../utils/colors.js";
import { fail } from "../utils/context.js";

/**
 * `orbit pull origin main` = fetch + merge (the spec explicitly allows
 * "use fetch + merge for the college project" instead of a separate
 * rebase-capable pull).
 */
export async function pullCommand(remoteName: string, branch: string | undefined): Promise<void> {
  const { paths, url } = await resolveRemoteUrl(remoteName);
  const client = new RemoteClient(url);

  const targetBranch = branch ?? (await currentBranch(paths.codeorbitDir));
  if (!targetBranch) {
    fail("fatal: you are in detached HEAD state; specify a branch to pull");
  }

  console.log(cyan(`Pulling ${targetBranch} from ${url} ...`));
  const refs = await client.getRefs();
  const remoteHash = refs.branches[targetBranch];
  if (!remoteHash) {
    fail(`fatal: remote branch '${targetBranch}' not found`);
  }

  const downloaded = await fetchReachableObjects(paths, client, remoteHash);
  await writeRemoteRef(paths, remoteName, targetBranch, remoteHash);
  console.log(cyan(`Fetched ${downloaded} new object(s).`));

  const result = await mergeCommitHash(paths, remoteHash, `${remoteName}/${targetBranch}`);
  switch (result.kind) {
    case "up-to-date":
      console.log(green("Already up to date."));
      break;
    case "fast-forward":
      console.log(green(`Fast-forward to ${result.commitHash?.slice(0, 8)}`));
      break;
    case "merged":
      console.log(green(`Merge made: ${result.commitHash?.slice(0, 8)}`));
      break;
    case "conflict":
      console.log(red("Automatic merge failed; fix conflicts and then commit the result."));
      for (const f of result.conflicts ?? []) console.log(yellow(`\tboth modified:   ${f}`));
      process.exitCode = 1;
      break;
  }
}
