import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { IgnoreMatcher } from "./ignore.js";

/** Recursively lists every non-ignored file in the working directory as
 * POSIX-style paths relative to the repo root. Used by `orbit add .` and
 * `orbit status` to know what's actually on disk. */
export async function listWorkingFiles(
  repoRoot: string,
  ignore: IgnoreMatcher,
  dir: string = repoRoot,
): Promise<string[]> {
  const results: string[] = [];
  const items = await readdir(dir, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dir, item.name);
    const relPath = path.relative(repoRoot, fullPath).split(path.sep).join("/");

    if (ignore.matches(relPath)) continue;

    if (item.isDirectory()) {
      results.push(...(await listWorkingFiles(repoRoot, ignore, fullPath)));
    } else if (item.isFile()) {
      results.push(relPath);
    }
    // symlinks/sockets/etc intentionally skipped for this educational engine
  }

  return results;
}

export async function readWorkingFile(repoRoot: string, relPath: string): Promise<Buffer> {
  return readFile(path.join(repoRoot, relPath));
}

export async function workingFileExists(repoRoot: string, relPath: string): Promise<boolean> {
  try {
    await stat(path.join(repoRoot, relPath));
    return true;
  } catch {
    return false;
  }
}
