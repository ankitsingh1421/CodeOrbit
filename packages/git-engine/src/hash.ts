import { createHash } from "node:crypto";

/**
 * SHA-256 hashing — the foundation of CodeOrbit's content-addressed object
 * storage. Every object (blob, tree, commit, tag) is identified by the
 * SHA-256 hash of its *serialized* bytes, not by a filename. This means:
 *
 *   - Two files with identical content produce the same hash -> stored once
 *   - Any change to content produces a completely different hash
 *   - The hash IS the object's address (`objects/<hash[0:2]>/<hash[2:]>`)
 *
 * Interview line: "We use SHA-256 (like modern Git) instead of SHA-1 to
 * avoid the collision weaknesses SHA-1 has shown. The hash is computed over
 * a Git-style header (`<type> <byteLength>\0`) plus the raw content, so
 * objects of different types with identical bytes still get different
 * hashes."
 */
export function sha256(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}
