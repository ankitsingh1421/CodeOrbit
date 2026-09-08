import { writeObject, readObject } from "./objectStore.js";

export const FILE_MODE = "100644";
export const DIR_MODE = "40000";

export interface TreeEntry {
  mode: typeof FILE_MODE | typeof DIR_MODE;
  type: "blob" | "tree";
  hash: string;
  name: string;
}

export interface IndexEntry {
  path: string; // POSIX-style relative path, e.g. "src/commands/add.ts"
  hash: string;
  mode: typeof FILE_MODE;
  type: "blob";
}

/**
 * Tree objects represent a directory: an ordered list of
 * "<mode> <type> <hash> <name>" lines, one per entry, sorted by name so
 * that two directories with the same contents always serialize to the same
 * bytes -> same hash (this is what lets an unchanged subdirectory reuse its
 * existing tree object across commits instead of being rewritten).
 *
 * A tree can contain both blob entries (files) and nested tree entries
 * (subdirectories) — that's how the flat staging index becomes a real
 * directory hierarchy at commit time.
 */
export function serializeTree(entries: TreeEntry[]): Buffer {
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));
  const lines = sorted.map((e) => `${e.mode} ${e.type} ${e.hash}\t${e.name}`);
  return Buffer.from(lines.join("\n") + (lines.length ? "\n" : ""), "utf8");
}

export function parseTree(content: Buffer): TreeEntry[] {
  const text = content.toString("utf8");
  if (text.length === 0) return [];
  return text
    .split("\n")
    .filter((l) => l.length > 0)
    .map((line) => {
      const [meta, name] = line.split("\t");
      const [mode, type, hash] = meta.split(" ");
      if (type !== "blob" && type !== "tree") {
        throw new Error(`corrupt tree entry (bad type "${type}")`);
      }
      if (mode !== FILE_MODE && mode !== DIR_MODE) {
        throw new Error(`corrupt tree entry (bad mode "${mode}")`);
      }
      return { mode, type, hash, name } as TreeEntry;
    });
}

export async function writeTree(objectsDir: string, entries: TreeEntry[]): Promise<string> {
  return writeObject(objectsDir, "tree", serializeTree(entries));
}

export async function readTree(objectsDir: string, hash: string): Promise<TreeEntry[]> {
  const obj = await readObject(objectsDir, hash);
  if (obj.type !== "tree") {
    throw new Error(`object ${hash} is not a tree (found ${obj.type})`);
  }
  return parseTree(obj.content);
}

/**
 * In-memory node used while building the tree hierarchy from the flat
 * staging index before anything is written to disk.
 */
interface DirNode {
  files: Map<string, { hash: string }>;
  dirs: Map<string, DirNode>;
}

function buildDirTree(entries: IndexEntry[]): DirNode {
  const root: DirNode = { files: new Map(), dirs: new Map() };
  for (const entry of entries) {
    const parts = entry.path.split("/").filter(Boolean);
    let node = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const dir = parts[i];
      let child = node.dirs.get(dir);
      if (!child) {
        child = { files: new Map(), dirs: new Map() };
        node.dirs.set(dir, child);
      }
      node = child;
    }
    node.files.set(parts[parts.length - 1], { hash: entry.hash });
  }
  return root;
}

/**
 * Recursively write a DirNode as tree objects, deepest directories first
 * (children must be written — and their hashes known — before the parent
 * tree entry referencing them can be created). Returns the root tree hash.
 *
 * This is the recursive tree-creation-from-the-index step described in the
 * spec: Working Directory -> Index -> Tree -> Commit.
 */
async function writeDirNode(objectsDir: string, node: DirNode): Promise<string> {
  const entries: TreeEntry[] = [];

  for (const [name, file] of node.files) {
    entries.push({ mode: FILE_MODE, type: "blob", hash: file.hash, name });
  }
  for (const [name, child] of node.dirs) {
    const childHash = await writeDirNode(objectsDir, child);
    entries.push({ mode: DIR_MODE, type: "tree", hash: childHash, name });
  }

  return writeTree(objectsDir, entries);
}

export async function buildTreeFromIndex(
  objectsDir: string,
  entries: IndexEntry[],
): Promise<string> {
  const root = buildDirTree(entries);
  return writeDirNode(objectsDir, root);
}

/** Flatten a tree back into path -> blob hash pairs, recursively. Used by
 * status/diff/checkout to compare "what HEAD says the working tree should
 * look like" against the actual index or filesystem. */
export async function flattenTree(
  objectsDir: string,
  treeHash: string,
  prefix = "",
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const entries = await readTree(objectsDir, treeHash);
  for (const entry of entries) {
    const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.type === "blob") {
      result.set(fullPath, entry.hash);
    } else {
      const sub = await flattenTree(objectsDir, entry.hash, fullPath);
      for (const [k, v] of sub) result.set(k, v);
    }
  }
  return result;
}
