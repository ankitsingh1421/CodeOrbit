import { mkdir, writeFile, access, readFile } from "node:fs/promises";
import path from "node:path";
import { writeHeadSymbolic } from "./refs.js";

export const CODEORBIT_DIR_NAME = ".codeorbit";
export const DEFAULT_BRANCH = "main";

export interface RepoPaths {
  workdir: string; // the project root the user is working in
  codeorbitDir: string; // <workdir>/.codeorbit
  objectsDir: string;
  indexFile: string;
  configFile: string;
}

export function repoPaths(workdir: string): RepoPaths {
  const codeorbitDir = path.join(workdir, CODEORBIT_DIR_NAME);
  return {
    workdir,
    codeorbitDir,
    objectsDir: path.join(codeorbitDir, "objects"),
    indexFile: path.join(codeorbitDir, "index"),
    configFile: path.join(codeorbitDir, "config"),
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

/**
 * `orbit init` — creates the .codeorbit directory skeleton described in the
 * spec: HEAD, config, index, objects/, refs/{heads,tags,remotes}. Fails
 * loudly (rather than silently no-op'ing) if a repository already exists
 * here, matching real Git's "fatal:" style errors.
 */
export async function initRepository(workdir: string): Promise<RepoPaths> {
  const paths = repoPaths(workdir);
  if (await exists(paths.codeorbitDir)) {
    throw new Error(`fatal: '${CODEORBIT_DIR_NAME}' already exists in ${workdir}`);
  }

  await mkdir(paths.objectsDir, { recursive: true });
  await mkdir(path.join(paths.codeorbitDir, "refs", "heads"), { recursive: true });
  await mkdir(path.join(paths.codeorbitDir, "refs", "tags"), { recursive: true });
  await mkdir(path.join(paths.codeorbitDir, "refs", "remotes"), { recursive: true });

  await writeHeadSymbolic(paths.codeorbitDir, DEFAULT_BRANCH);
  await writeFile(paths.indexFile, "[]\n", "utf8");
  await writeFile(
    paths.configFile,
    JSON.stringify({ remotes: {}, user: { name: "", email: "" } }, null, 2) + "\n",
    "utf8",
  );

  return paths;
}

/**
 * `orbit`'s equivalent of "walk up from cwd looking for .git" — finds the
 * nearest ancestor directory containing a .codeorbit folder, the same way
 * real Git lets you run commands from any subdirectory of the repo.
 */
export async function discoverRepository(startDir: string): Promise<RepoPaths> {
  let dir = path.resolve(startDir);
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const candidate = path.join(dir, CODEORBIT_DIR_NAME);
    if (await exists(candidate)) {
      return repoPaths(dir);
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(
        `fatal: not a ${CODEORBIT_DIR_NAME.slice(1)} repository (or any of the parent directories)`,
      );
    }
    dir = parent;
  }
}

export interface OrbitConfig {
  remotes: Record<string, { url: string }>;
  user: { name: string; email: string };
}

export async function readConfig(paths: RepoPaths): Promise<OrbitConfig> {
  const raw = await readFile(paths.configFile, "utf8");
  return JSON.parse(raw) as OrbitConfig;
}

export async function writeConfig(paths: RepoPaths, config: OrbitConfig): Promise<void> {
  await writeFile(paths.configFile, JSON.stringify(config, null, 2) + "\n", "utf8");
}
