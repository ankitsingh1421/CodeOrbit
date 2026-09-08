import path from "node:path";
import { stat as fsStat } from "node:fs/promises";
import type { RepoPaths } from "./repository.js";
import { loadIgnoreMatcher } from "./ignore.js";
import { listWorkingFiles, readWorkingFile, workingFileExists } from "./workingTree.js";
import { writeBlob } from "./blob.js";
import { upsertIndexEntry } from "./stagingIndex.js";
import { FILE_MODE } from "./treeObject.js";

/**
 * `orbit add <path>` / `orbit add .`
 *
 * For each target file: read its bytes, hash+store them as a blob (this is
 * the "content -> SHA-256 -> blob object" pipeline from the spec), and
 * record `{path, hash, mode, type}` in the staging index. Staging is where
 * the working directory's current state gets "frozen" for the next commit.
 */
export async function add(paths: RepoPaths, targets: string[]): Promise<string[]> {
  const ignore = await loadIgnoreMatcher(paths.workdir);
  const files = new Set<string>();

  for (const target of targets) {
    if (target === ".") {
      for (const f of await listWorkingFiles(paths.workdir, ignore)) files.add(f);
      continue;
    }

    const absTarget = path.resolve(paths.workdir, target);
    const relTarget = path.relative(paths.workdir, absTarget).split(path.sep).join("/");

    if (!(await workingFileExists(paths.workdir, relTarget))) {
      throw new Error(`fatal: pathspec '${target}' did not match any files`);
    }

    const stats = await fsStat(absTarget);
    if (stats.isDirectory()) {
      for (const f of await listWorkingFiles(paths.workdir, ignore, absTarget)) files.add(f);
    } else {
      if (ignore.matches(relTarget)) {
        throw new Error(`fatal: '${target}' is ignored (see .orbitignore)`);
      }
      files.add(relTarget);
    }
  }

  const staged: string[] = [];
  for (const relPath of files) {
    const content = await readWorkingFile(paths.workdir, relPath);
    const hash = await writeBlob(paths.objectsDir, content);
    await upsertIndexEntry(paths, { path: relPath, hash, mode: FILE_MODE, type: "blob" });
    staged.push(relPath);
  }

  return staged.sort();
}
