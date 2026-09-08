import { readFile, writeFile } from "node:fs/promises";
import type { RepoPaths } from "./repository.js";
import type { IndexEntry } from "./treeObject.js";

/**
 * The staging index/area — the "middle layer" between the working
 * directory and a commit. `orbit add` copies content into the object store
 * and records `{path, hash, mode, type}` here; `orbit commit` then builds a
 * tree from exactly what's recorded here (not from whatever happens to be
 * on disk at that moment). This split is *why* you can edit a file after
 * staging it and `orbit status` correctly reports "staged" vs "not staged"
 * changes as two different things.
 *
 * We store the index as JSON rather than Git's packed binary format — same
 * concept (path -> blob hash mapping), far easier to inspect and explain.
 */
export async function readIndex(paths: RepoPaths): Promise<IndexEntry[]> {
  const raw = await readFile(paths.indexFile, "utf8");
  return JSON.parse(raw) as IndexEntry[];
}

export async function writeIndex(paths: RepoPaths, entries: IndexEntry[]): Promise<void> {
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path));
  await writeFile(paths.indexFile, JSON.stringify(sorted, null, 2) + "\n", "utf8");
}

export async function upsertIndexEntry(paths: RepoPaths, entry: IndexEntry): Promise<void> {
  const entries = await readIndex(paths);
  const idx = entries.findIndex((e) => e.path === entry.path);
  if (idx >= 0) entries[idx] = entry;
  else entries.push(entry);
  await writeIndex(paths, entries);
}

export async function removeIndexEntry(paths: RepoPaths, filePath: string): Promise<void> {
  const entries = await readIndex(paths);
  await writeIndex(
    paths,
    entries.filter((e) => e.path !== filePath),
  );
}

export function indexToMap(entries: IndexEntry[]): Map<string, IndexEntry> {
  return new Map(entries.map((e) => [e.path, e]));
}
