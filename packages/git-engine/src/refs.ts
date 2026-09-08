import { readFile, writeFile, mkdir, readdir, rm, access } from "node:fs/promises";
import path from "node:path";

/**
 * Refs are named, mutable pointers to commit hashes. A branch IS a ref
 * (`refs/heads/<name>`) — it's nothing more than a small text file
 * containing a 40/64-char commit hash that gets rewritten every commit.
 *
 * HEAD is special: it usually holds a *symbolic* reference
 * ("ref: refs/heads/main") rather than a raw hash, which is what makes
 * "the current branch" a concept at all — HEAD follows whichever branch
 * you've checked out, and committing updates that branch's ref, which HEAD
 * transitively points through.
 *
 * "Detached HEAD" (checking out a raw commit instead of a branch) is
 * modeled by HEAD containing a raw hash instead of a "ref: " line.
 */

export interface RefsPaths {
  root: string; // .codeorbit
  headFile: string;
  headsDir: string;
  remotesDir: string;
  tagsDir: string;
}

export function refsPaths(codeorbitDir: string): RefsPaths {
  return {
    root: codeorbitDir,
    headFile: path.join(codeorbitDir, "HEAD"),
    headsDir: path.join(codeorbitDir, "refs", "heads"),
    remotesDir: path.join(codeorbitDir, "refs", "remotes"),
    tagsDir: path.join(codeorbitDir, "refs", "tags"),
  };
}

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function readHead(codeorbitDir: string): Promise<string> {
  const { headFile } = refsPaths(codeorbitDir);
  return (await readFile(headFile, "utf8")).trim();
}

export async function writeHeadSymbolic(codeorbitDir: string, branch: string): Promise<void> {
  const { headFile } = refsPaths(codeorbitDir);
  await writeFile(headFile, `ref: refs/heads/${branch}\n`, "utf8");
}

export async function writeHeadDetached(codeorbitDir: string, commitHash: string): Promise<void> {
  const { headFile } = refsPaths(codeorbitDir);
  await writeFile(headFile, `${commitHash}\n`, "utf8");
}

/** Returns the branch name HEAD points to, or null if HEAD is detached. */
export async function currentBranch(codeorbitDir: string): Promise<string | null> {
  const head = await readHead(codeorbitDir);
  if (head.startsWith("ref: refs/heads/")) {
    return head.slice("ref: refs/heads/".length);
  }
  return null;
}

export async function readBranchRef(codeorbitDir: string, branch: string): Promise<string | null> {
  const { headsDir } = refsPaths(codeorbitDir);
  const file = path.join(headsDir, branch);
  if (!(await exists(file))) return null;
  return (await readFile(file, "utf8")).trim();
}

export async function writeBranchRef(
  codeorbitDir: string,
  branch: string,
  commitHash: string,
): Promise<void> {
  const { headsDir } = refsPaths(codeorbitDir);
  const file = path.join(headsDir, branch);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${commitHash}\n`, "utf8");
}

export async function deleteBranchRef(codeorbitDir: string, branch: string): Promise<void> {
  const { headsDir } = refsPaths(codeorbitDir);
  await rm(path.join(headsDir, branch), { force: true });
}

export async function listBranches(codeorbitDir: string): Promise<string[]> {
  const { headsDir } = refsPaths(codeorbitDir);
  if (!(await exists(headsDir))) return [];
  const names: string[] = [];
  async function walk(dir: string, prefix: string): Promise<void> {
    const items = await readdir(dir, { withFileTypes: true });
    for (const item of items) {
      if (item.isDirectory()) {
        await walk(path.join(dir, item.name), `${prefix}${item.name}/`);
      } else {
        names.push(`${prefix}${item.name}`);
      }
    }
  }
  await walk(headsDir, "");
  return names.sort();
}

/**
 * Resolve HEAD to a concrete commit hash. Returns null for a brand-new
 * repository where the current branch has no commits yet.
 */
export async function resolveHead(codeorbitDir: string): Promise<string | null> {
  const head = await readHead(codeorbitDir);
  if (head.startsWith("ref: refs/heads/")) {
    const branch = head.slice("ref: refs/heads/".length);
    return readBranchRef(codeorbitDir, branch);
  }
  // Detached HEAD: the hash is stored directly.
  return head || null;
}
