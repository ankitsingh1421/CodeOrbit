import { mkdir, readFile, writeFile, access, rename } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import path from "node:path";
import { sha256 } from "./hash.js";
import type { OrbitObject, OrbitObjectType } from "./objectTypes.js";

/**
 * Content-addressed object storage.
 *
 * Every object is serialized as:
 *
 *   "<type> <byteLength>\0<content>"
 *
 * (This mirrors real Git's loose-object framing, which is why the header
 * matters: it lets us detect the object's type and validate its length
 * without a separate metadata file, and it means a blob containing the
 * exact same bytes as a tree still hashes differently.)
 *
 * The hash of that whole buffer becomes the object ID, and the object is
 * written to:
 *
 *   objects/<first 2 hex chars>/<remaining 62 hex chars>
 *
 * Splitting into a 2-char directory prefix (256 buckets) keeps any single
 * directory from accumulating too many files as the repo grows — a classic
 * filesystem-scalability trick real Git also uses.
 *
 * Objects are content-addressed and therefore immutable: writing the same
 * content twice is a no-op (we check existence before writing), which is
 * how deduplication "for free" happens — two files with identical content,
 * or two commits with identical trees, share one object on disk.
 */

export function frameObject(type: OrbitObjectType, content: Buffer): Buffer {
  const header = Buffer.from(`${type} ${content.length}\0`, "utf8");
  return Buffer.concat([header, content]);
}

export function hashObject(type: OrbitObjectType, content: Buffer): string {
  return sha256(frameObject(type, content));
}

function objectPath(objectsDir: string, hash: string): string {
  if (hash.length < 3) {
    throw new Error(`invalid object hash: ${hash}`);
  }
  return path.join(objectsDir, hash.slice(0, 2), hash.slice(2));
}

async function exists(p: string): Promise<boolean> {
  try {
    await access(p, fsConstants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Write an object to the store if it doesn't already exist. Returns its
 * hash either way. This is the single write path used by blob/tree/commit
 * creation — none of those layers touch the filesystem directly.
 */
export async function writeObject(
  objectsDir: string,
  type: OrbitObjectType,
  content: Buffer,
): Promise<string> {
  const framed = frameObject(type, content);
  const hash = sha256(framed);
  const dest = objectPath(objectsDir, hash);

  if (await exists(dest)) {
    // Deduplication: identical content already stored under this hash.
    return hash;
  }

  await mkdir(path.dirname(dest), { recursive: true });
  // Write to a temp file first, then rename, so a crash mid-write can never
  // leave a corrupt object behind (renames are atomic on the same volume).
  const tmp = `${dest}.tmp-${process.pid}-${Date.now()}`;
  await writeFile(tmp, framed);
  await rename(tmp, dest);
  return hash;
}

export async function readObject(objectsDir: string, hash: string): Promise<OrbitObject> {
  const p = objectPath(objectsDir, hash);
  let raw: Buffer;
  try {
    raw = await readFile(p);
  } catch {
    throw new Error(`object not found: ${hash}`);
  }

  const nullIdx = raw.indexOf(0);
  if (nullIdx === -1) {
    throw new Error(`corrupt object (missing header terminator): ${hash}`);
  }
  const header = raw.subarray(0, nullIdx).toString("utf8");
  const [type, lengthStr] = header.split(" ");
  const content = raw.subarray(nullIdx + 1);

  if (content.length !== Number(lengthStr)) {
    throw new Error(`corrupt object (length mismatch): ${hash}`);
  }
  if (type !== "blob" && type !== "tree" && type !== "commit" && type !== "tag") {
    throw new Error(`corrupt object (unknown type "${type}"): ${hash}`);
  }

  return { type, content };
}

export async function objectExists(objectsDir: string, hash: string): Promise<boolean> {
  return exists(objectPath(objectsDir, hash));
}
