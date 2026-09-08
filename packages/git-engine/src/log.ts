import type { RepoPaths } from "./repository.js";
import { readCommit, type CommitData } from "./commitObject.js";
import { resolveHead } from "./refs.js";

export interface LogEntry {
  hash: string;
  data: CommitData;
}

/**
 * `orbit log` — walks the parent pointers starting at HEAD's commit,
 * newest first, until it reaches a commit with no parent (the repository's
 * root commit). This is a straightforward linked-list traversal because
 * each commit stores exactly one parent hash (see commitObject.ts) in this
 * simplified engine (merge commits are handled as a documented
 * simplification — see merge.ts).
 */
export async function log(paths: RepoPaths, startHash?: string): Promise<LogEntry[]> {
  let hash: string | null | undefined = startHash ?? (await resolveHead(paths.codeorbitDir));
  const entries: LogEntry[] = [];

  while (hash) {
    const data = await readCommit(paths.objectsDir, hash);
    entries.push({ hash, data });
    hash = data.parent ?? undefined;
  }

  return entries;
}
