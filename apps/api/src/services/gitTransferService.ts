import {
  listBranches,
  readBranchRef,
  writeBranchRef,
  writeObject,
  readObject,
  objectExists,
  type RepoPaths,
  type OrbitObjectType,
} from "@codeorbit/git-engine";

export class TransferError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Server-side implementation of CodeOrbit's custom remote protocol (spec
 * section 15 "Remote Object Transfer"). Every function here operates on a
 * repository's server-side .codeorbit storage directly via the SAME
 * git-engine functions the CLI uses locally — there is exactly one
 * implementation of "how objects/refs work," reused by both sides of the
 * network. Only the transport (HTTP JSON here, vs. direct filesystem calls
 * in the CLI) differs.
 */
export function createGitTransferService() {
  async function getRefs(paths: RepoPaths, defaultBranch: string) {
    const names = await listBranches(paths.codeorbitDir);
    const branches: Record<string, string> = {};
    for (const name of names) {
      const hash = await readBranchRef(paths.codeorbitDir, name);
      if (hash) branches[name] = hash;
    }
    return { branches, headBranch: defaultBranch };
  }

  async function findMissing(paths: RepoPaths, hashes: string[]): Promise<string[]> {
    const missing: string[] = [];
    for (const hash of hashes) {
      if (!(await objectExists(paths.objectsDir, hash))) missing.push(hash);
    }
    return missing;
  }

  /**
   * Writes uploaded objects, re-hashing each one server-side rather than
   * trusting the client-supplied hash — this is the "server validates
   * objects" step from the spec. writeObject() computes the hash from the
   * actual bytes it receives, so a client can't claim content is something
   * it isn't; a mismatched claimed-vs-actual hash is simply ignored (the
   * object gets stored under its REAL hash, and any later reference to the
   * client's claimed-but-wrong hash will correctly 404).
   */
  async function writeObjects(
    paths: RepoPaths,
    objects: { hash: string; type: OrbitObjectType; contentBase64: string }[],
  ): Promise<number> {
    let written = 0;
    for (const obj of objects) {
      const content = Buffer.from(obj.contentBase64, "base64");
      await writeObject(paths.objectsDir, obj.type, content);
      written++;
    }
    return written;
  }

  async function readObjectForDownload(paths: RepoPaths, hash: string) {
    try {
      return await readObject(paths.objectsDir, hash);
    } catch {
      throw new TransferError(`Object not found: ${hash}`, "OBJECT_NOT_FOUND", 404);
    }
  }

  /**
   * Updates a branch ref, enforcing the fast-forward check described in
   * the spec ("do not blindly overwrite branches") unless the caller
   * explicitly requests --force. `oldHash` is what the CLIENT believed the
   * branch pointed at before pushing; if that doesn't match what the
   * server actually has, the push is rejected (someone else pushed first —
   * the client needs to fetch/pull and retry, exactly like a real
   * compare-and-swap).
   */
  async function updateRef(
    paths: RepoPaths,
    branch: string,
    oldHash: string | null,
    newHash: string,
    force: boolean,
  ): Promise<{ fastForward: boolean }> {
    const currentHash = await readBranchRef(paths.codeorbitDir, branch);

    if (!force) {
      if (currentHash !== oldHash) {
        throw new TransferError(
          `Update rejected: remote '${branch}' has moved (expected ${oldHash ?? "no commit"}, ` +
            `found ${currentHash ?? "no commit"}). Fetch and merge before pushing again.`,
          "NON_FAST_FORWARD",
          409,
        );
      }
    }

    await writeBranchRef(paths.codeorbitDir, branch, newHash);
    return { fastForward: currentHash === oldHash };
  }

  return { getRefs, findMissing, writeObjects, readObjectForDownload, updateRef };
}

export type GitTransferService = ReturnType<typeof createGitTransferService>;
