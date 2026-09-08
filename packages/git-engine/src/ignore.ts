import { readFile, access } from "node:fs/promises";
import path from "node:path";

/** Directories/files ignored unconditionally — CodeOrbit's own metadata
 * directory, a real .git if one happens to exist, and the usual dependency
 * / build-output noise nobody wants tracked. */
export const DEFAULT_IGNORES = [".codeorbit", ".git", "node_modules", "dist"];

/**
 * Converts a simple .gitignore-style glob pattern into a RegExp. Supports
 * the subset that covers the vast majority of real-world ignore files:
 *   - `*`  matches any run of characters except "/"
 *   - `**` matches any run of characters including "/"
 *   - `?`  matches a single character
 *   - a trailing `/` anchors the pattern to directories
 *
 * This is intentionally a small, readable implementation (not a full
 * gitignore spec clone) so it stays easy to explain and reason about.
 */
function globToRegExp(pattern: string): RegExp {
  let p = pattern.trim();
  if (p === "" || p.startsWith("#")) return /(?!)/; // never matches anything
  const anchoredToRoot = p.startsWith("/");
  if (anchoredToRoot) p = p.slice(1);
  const dirOnly = p.endsWith("/");
  if (dirOnly) p = p.slice(0, -1);

  let regex = "";
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === "*" && p[i + 1] === "*") {
      regex += ".*";
      i++;
    } else if (c === "*") {
      regex += "[^/]*";
    } else if (c === "?") {
      regex += "[^/]";
    } else if (".+^${}()|[]\\".includes(c)) {
      regex += `\\${c}`;
    } else {
      regex += c;
    }
  }

  const prefix = anchoredToRoot ? "^" : "^(.*/)?";
  const suffix = dirOnly ? "(/.*)?$" : "(/.*)?$";
  return new RegExp(`${prefix}${regex}${suffix}`);
}

export class IgnoreMatcher {
  private patterns: RegExp[];

  constructor(patterns: string[]) {
    this.patterns = patterns.map(globToRegExp);
  }

  matches(relPath: string): boolean {
    const normalized = relPath.split(path.sep).join("/");
    return this.patterns.some((re) => re.test(normalized));
  }
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

export async function loadIgnoreMatcher(repoRoot: string): Promise<IgnoreMatcher> {
  const patterns = [...DEFAULT_IGNORES];
  const ignoreFile = path.join(repoRoot, ".orbitignore");
  if (await fileExists(ignoreFile)) {
    const content = await readFile(ignoreFile, "utf8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) patterns.push(trimmed);
    }
  }
  return new IgnoreMatcher(patterns);
}
