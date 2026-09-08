import { writeObject, readObject } from "./objectStore.js";

export interface CommitIdentity {
  name: string;
  email: string;
  /** Unix seconds, so serialized commits are deterministic/diffable. */
  timestamp: number;
}

export interface CommitData {
  tree: string;
  /** null for the very first commit in a repository's history. */
  parent: string | null;
  /** Second parent, present only for merge commits (see merge.ts). Real
   * Git supports N parents for octopus merges; we cap at two, which is all
   * a standard two-branch merge needs and keeps the model simple. */
  parent2?: string | null;
  author: CommitIdentity;
  committer: CommitIdentity;
  message: string;
}

/**
 * Commit objects are the nodes of the version history graph. Each one
 * points at:
 *   - exactly one tree (a full, immutable snapshot of the entire project
 *     at that point in time — NOT a diff)
 *   - zero or one parent commit (zero only for the first commit ever made
 *     on a line of history; a merge commit would have two, which we treat
 *     as a documented simplification — see merge.ts)
 *
 * Because the tree hash is content-derived, two commits with byte-identical
 * project state (even from different branches) point at the exact same
 * tree object — no duplication.
 *
 * Serialized format (deliberately close to real Git's, for recognizability
 * in a viva):
 *
 *   tree <hash>
 *   parent <hash>          (omitted for the root commit)
 *   author <name> <email> <unix-timestamp>
 *   committer <name> <email> <unix-timestamp>
 *
 *   <message>
 */
export function serializeCommit(data: CommitData): Buffer {
  const lines: string[] = [`tree ${data.tree}`];
  if (data.parent) lines.push(`parent ${data.parent}`);
  if (data.parent2) lines.push(`parent ${data.parent2}`);
  lines.push(`author ${data.author.name} <${data.author.email}> ${data.author.timestamp}`);
  lines.push(
    `committer ${data.committer.name} <${data.committer.email}> ${data.committer.timestamp}`,
  );
  lines.push("");
  lines.push(data.message);
  return Buffer.from(lines.join("\n"), "utf8");
}

const IDENTITY_RE = /^(.+) <(.+)> (\d+)$/;

export function parseCommit(content: Buffer): CommitData {
  const text = content.toString("utf8");
  const [headerBlock, ...messageParts] = text.split("\n\n");
  const message = messageParts.join("\n\n");
  const headerLines = headerBlock.split("\n");

  let tree = "";
  const parents: string[] = [];
  let author: CommitIdentity | null = null;
  let committer: CommitIdentity | null = null;

  for (const line of headerLines) {
    if (line.startsWith("tree ")) {
      tree = line.slice("tree ".length);
    } else if (line.startsWith("parent ")) {
      parents.push(line.slice("parent ".length));
    } else if (line.startsWith("author ")) {
      author = parseIdentity(line.slice("author ".length));
    } else if (line.startsWith("committer ")) {
      committer = parseIdentity(line.slice("committer ".length));
    }
  }

  if (!tree || !author || !committer) {
    throw new Error("corrupt commit object: missing tree/author/committer");
  }

  return {
    tree,
    parent: parents[0] ?? null,
    parent2: parents[1] ?? null,
    author,
    committer,
    message,
  };
}

function parseIdentity(raw: string): CommitIdentity {
  const match = IDENTITY_RE.exec(raw);
  if (!match) throw new Error(`corrupt commit identity line: "${raw}"`);
  const [, name, email, ts] = match;
  return { name, email, timestamp: Number(ts) };
}

export async function writeCommit(objectsDir: string, data: CommitData): Promise<string> {
  return writeObject(objectsDir, "commit", serializeCommit(data));
}

export async function readCommit(objectsDir: string, hash: string): Promise<CommitData> {
  const obj = await readObject(objectsDir, hash);
  if (obj.type !== "commit") {
    throw new Error(`object ${hash} is not a commit (found ${obj.type})`);
  }
  return parseCommit(obj.content);
}
