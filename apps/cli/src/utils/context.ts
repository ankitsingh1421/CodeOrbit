import { discoverRepository, type RepoPaths } from "@codeorbit/git-engine";
import { red } from "./colors.js";

/** Every command that operates on an existing repository shares this
 * "find .codeorbit or die with a fatal: message" step. */
export async function requireRepository(): Promise<RepoPaths> {
  try {
    return await discoverRepository(process.cwd());
  } catch (err) {
    console.error(red((err as Error).message));
    process.exit(1);
  }
}

/** Reads the committer identity from orbit's own config (set via a future
 * `orbit config`), falling back to environment variables, then a generic
 * default — mirrors Git's author-resolution fallback chain. */
export function resolveIdentity(): { name: string; email: string } {
  return {
    name: process.env.ORBIT_AUTHOR_NAME || process.env.USER || "orbit-user",
    email: process.env.ORBIT_AUTHOR_EMAIL || "orbit-user@codeorbit.local",
  };
}

export function fail(message: string): never {
  console.error(red(message));
  process.exit(1);
}
