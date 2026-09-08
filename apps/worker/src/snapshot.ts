import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { repoPaths, readCommit, flattenTree, readBlob } from "@codeorbit/git-engine";

/**
 * Materializes a repository's exact state at `commitHash` into a fresh
 * directory — the "checkout repository snapshot" step from the CI worker
 * spec. This reads directly from the server's object store (readBlob is a
 * pure filesystem read, no mutation), so many pipeline jobs for the same
 * repo can materialize their own independent snapshots concurrently
 * without racing on shared refs/HEAD state the way a real `checkout()`
 * would.
 */
export async function materializeCommitSnapshot(
  repoStoragePath: string,
  commitHash: string,
  destinationDir: string,
): Promise<void> {
  const paths = repoPaths(repoStoragePath);
  const commit = await readCommit(paths.objectsDir, commitHash);
  const files = await flattenTree(paths.objectsDir, commit.tree);

  await mkdir(destinationDir, { recursive: true });
  for (const [relPath, hash] of files) {
    const content = await readBlob(paths.objectsDir, hash);
    const dest = path.join(destinationDir, relPath);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, content);
  }
}
