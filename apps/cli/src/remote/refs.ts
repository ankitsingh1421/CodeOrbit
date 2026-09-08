import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import type { RepoPaths } from "@codeorbit/git-engine";

/** Remote-tracking refs live at refs/remotes/<remote>/<branch> — separate
 * from refs/heads (local branches) so `orbit fetch` can record "what the
 * remote has" without ever touching a local branch pointer. `orbit pull`
 * is then just "fetch, then merge refs/remotes/<remote>/<branch> into the
 * current branch." */
export async function writeRemoteRef(
  paths: RepoPaths,
  remoteName: string,
  branch: string,
  hash: string,
): Promise<void> {
  const file = path.join(paths.codeorbitDir, "refs", "remotes", remoteName, branch);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${hash}\n`, "utf8");
}

export async function readRemoteRef(
  paths: RepoPaths,
  remoteName: string,
  branch: string,
): Promise<string | null> {
  const file = path.join(paths.codeorbitDir, "refs", "remotes", remoteName, branch);
  try {
    return (await readFile(file, "utf8")).trim();
  } catch {
    return null;
  }
}
