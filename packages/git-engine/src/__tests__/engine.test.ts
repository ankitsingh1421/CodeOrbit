import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { initRepository, discoverRepository } from "../repository.js";
import { add } from "../add.js";
import { status } from "../status.js";
import { commit } from "../commitLogic.js";
import { log } from "../log.js";
import { createBranch, listBranchesWithHead } from "../branch.js";
import { checkout } from "../checkout.js";
import { merge } from "../merge.js";
import { diffWorkingVsIndex, diffStagedVsHead } from "../diffRepo.js";
import { resetMixed, resetHard } from "../reset.js";
import { sha256 } from "../hash.js";
import { hashObject } from "../objectStore.js";
import { writeBlob, readBlob } from "../blob.js";
import { buildTreeFromIndex, flattenTree } from "../treeObject.js";

let workdir: string;

beforeEach(async () => {
  workdir = await mkdtemp(path.join(tmpdir(), "orbit-test-"));
});

afterEach(async () => {
  await rm(workdir, { recursive: true, force: true });
});

const AUTHOR = { name: "Test User", email: "test@codeorbit.local" };

describe("hashing", () => {
  it("produces stable SHA-256 hex digests", () => {
    expect(sha256("hello")).toBe(
      "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    );
  });

  it("hashObject changes when type changes, even for identical bytes", () => {
    const content = Buffer.from("same bytes");
    const asBlob = hashObject("blob", content);
    const asTree = hashObject("tree", content);
    expect(asBlob).not.toBe(asTree);
  });
});

describe("orbit init", () => {
  it("creates the .codeorbit skeleton", async () => {
    const paths = await initRepository(workdir);
    const { access } = await import("node:fs/promises");
    await expect(access(paths.objectsDir)).resolves.toBeUndefined();
    await expect(access(path.join(paths.codeorbitDir, "refs", "heads"))).resolves.toBeUndefined();
    await expect(access(paths.indexFile)).resolves.toBeUndefined();
  });

  it("refuses to init twice", async () => {
    await initRepository(workdir);
    await expect(initRepository(workdir)).rejects.toThrow(/already exists/);
  });
});

describe("discoverRepository", () => {
  it("finds .codeorbit from a nested subdirectory", async () => {
    await initRepository(workdir);
    const nested = path.join(workdir, "a", "b", "c");
    await mkdir(nested, { recursive: true });
    const found = await discoverRepository(nested);
    expect(found.workdir).toBe(workdir);
  });

  it("throws fatal error outside a repository", async () => {
    await expect(discoverRepository(workdir)).rejects.toThrow(/not a codeorbit repository/);
  });
});

describe("blob storage + deduplication", () => {
  it("storing identical content twice reuses the same object", async () => {
    const paths = await initRepository(workdir);
    const hash1 = await writeBlob(paths.objectsDir, Buffer.from("duplicate content"));
    const hash2 = await writeBlob(paths.objectsDir, Buffer.from("duplicate content"));
    expect(hash1).toBe(hash2);
    expect((await readBlob(paths.objectsDir, hash1)).toString()).toBe("duplicate content");
  });

  it("does not store the filename inside the blob", async () => {
    const paths = await initRepository(workdir);
    const hashA = await writeBlob(paths.objectsDir, Buffer.from("hello world"));
    const hashB = await writeBlob(paths.objectsDir, Buffer.from("hello world"));
    // Same content, would-be different filenames -> identical hash.
    expect(hashA).toBe(hashB);
  });
});

describe("orbit add + status", () => {
  it("reports untracked files before adding", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "hello");
    const s = await status(paths);
    expect(s.untracked).toEqual(["a.txt"]);
    expect(s.isClean).toBe(false);
  });

  it("moves a file from untracked to staged after add", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "hello");
    await add(paths, ["a.txt"]);
    const s = await status(paths);
    expect(s.untracked).toEqual([]);
    expect(s.staged.added).toEqual(["a.txt"]);
  });

  it("orbit add . stages everything except ignored paths", async () => {
    const paths = await initRepository(workdir);
    await mkdir(path.join(workdir, "node_modules"), { recursive: true });
    await writeFile(path.join(workdir, "node_modules", "junk.js"), "ignored");
    await writeFile(path.join(workdir, "src.ts"), "code");
    await mkdir(path.join(workdir, "nested"), { recursive: true });
    await writeFile(path.join(workdir, "nested", "file.ts"), "nested code");

    const staged = await add(paths, ["."]);
    expect(staged.sort()).toEqual(["nested/file.ts", "src.ts"]);
  });

  it("detects a staged modification separately from an unstaged one", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "initial", author: AUTHOR, now: () => 1000 });

    // Modify + stage
    await writeFile(path.join(workdir, "a.txt"), "v2");
    await add(paths, ["a.txt"]);
    let s = await status(paths);
    expect(s.staged.modified).toEqual(["a.txt"]);
    expect(s.notStaged.modified).toEqual([]);

    // Modify again WITHOUT staging -> now also unstaged-modified
    await writeFile(path.join(workdir, "a.txt"), "v3");
    s = await status(paths);
    expect(s.staged.modified).toEqual(["a.txt"]); // still staged (v1 -> v2)
    expect(s.notStaged.modified).toEqual(["a.txt"]); // index(v2) vs disk(v3)
  });
});

describe("tree building", () => {
  it("builds a nested tree matching the index structure", async () => {
    const paths = await initRepository(workdir);
    await mkdir(path.join(workdir, "src", "commands"), { recursive: true });
    await writeFile(path.join(workdir, "src", "commands", "add.ts"), "add code");
    await writeFile(path.join(workdir, "README.md"), "readme");
    await add(paths, ["."]);

    const { readIndex } = await import("../stagingIndex.js");
    const entries = await readIndex(paths);
    const treeHash = await buildTreeFromIndex(paths.objectsDir, entries);
    const flat = await flattenTree(paths.objectsDir, treeHash);

    expect([...flat.keys()].sort()).toEqual(["README.md", "src/commands/add.ts"]);
  });

  it("two directories with identical contents produce the same tree hash", async () => {
    const paths = await initRepository(workdir);
    const h1 = await buildTreeFromIndex(paths.objectsDir, [
      { path: "a.txt", hash: await writeBlob(paths.objectsDir, Buffer.from("x")), mode: "100644", type: "blob" },
    ]);
    const h2 = await buildTreeFromIndex(paths.objectsDir, [
      { path: "a.txt", hash: await writeBlob(paths.objectsDir, Buffer.from("x")), mode: "100644", type: "blob" },
    ]);
    expect(h1).toBe(h2);
  });
});

describe("orbit commit + log", () => {
  it("creates a root commit with no parent", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "hello");
    await add(paths, ["a.txt"]);
    const hash = await commit(paths, { message: "Initial commit", author: AUTHOR, now: () => 1000 });

    const entries = await log(paths);
    expect(entries).toHaveLength(1);
    expect(entries[0].hash).toBe(hash);
    expect(entries[0].data.parent).toBeNull();
    expect(entries[0].data.message).toBe("Initial commit");
  });

  it("chains commits via parent pointers, newest first in log", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    const c1 = await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    await writeFile(path.join(workdir, "a.txt"), "v2");
    await add(paths, ["a.txt"]);
    const c2 = await commit(paths, { message: "c2", author: AUTHOR, now: () => 2000 });

    const entries = await log(paths);
    expect(entries.map((e) => e.hash)).toEqual([c2, c1]);
    expect(entries[0].data.parent).toBe(c1);
  });

  it("refuses an empty commit (nothing changed since parent)", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    // Re-add identical content, nothing actually changed
    await add(paths, ["a.txt"]);
    await expect(
      commit(paths, { message: "c2", author: AUTHOR, now: () => 2000 }),
    ).rejects.toThrow(/nothing to commit/);
  });

  it("status reports clean working tree after commit", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });
    const s = await status(paths);
    expect(s.isClean).toBe(true);
  });
});

describe("branches + checkout", () => {
  async function initWithOneCommit() {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });
    return paths;
  }

  it("creates a branch pointing at the current commit", async () => {
    const paths = await initWithOneCommit();
    await createBranch(paths, "feature/login");
    const branches = await listBranchesWithHead(paths);
    const names = branches.map((b) => b.name);
    expect(names).toContain("main");
    expect(names).toContain("feature/login");
  });

  it("refuses to create a branch that already exists", async () => {
    const paths = await initWithOneCommit();
    await createBranch(paths, "feature/x");
    await expect(createBranch(paths, "feature/x")).rejects.toThrow(/already exists/);
  });

  it("checkout switches the working directory content", async () => {
    const paths = await initWithOneCommit();
    await createBranch(paths, "feature/x");
    await checkout(paths, "feature/x");
    await writeFile(path.join(workdir, "feature.txt"), "feature work");
    await add(paths, ["feature.txt"]);
    await commit(paths, { message: "feature commit", author: AUTHOR, now: () => 2000 });

    await checkout(paths, "main");
    const { access } = await import("node:fs/promises");
    await expect(access(path.join(workdir, "feature.txt"))).rejects.toThrow();

    await checkout(paths, "feature/x");
    await expect(access(path.join(workdir, "feature.txt"))).resolves.toBeUndefined();
  });

  it("checkout -b creates and switches in one step", async () => {
    const paths = await initWithOneCommit();
    await checkout(paths, "feature/dashboard", { createNew: true });
    const { currentBranch } = await import("../refs.js");
    expect(await currentBranch(paths.codeorbitDir)).toBe("feature/dashboard");
  });

  it("refuses checkout with uncommitted changes unless forced", async () => {
    const paths = await initWithOneCommit();
    await createBranch(paths, "other");
    await writeFile(path.join(workdir, "a.txt"), "dirty change");
    await expect(checkout(paths, "other")).rejects.toThrow(/would be overwritten/);
  });
});

describe("diff", () => {
  it("diffLines detects additions and removals via LCS", async () => {
    const { diffLines } = await import("../diff.js");
    const ops = diffLines("a\nb\nc", "a\nx\nc");
    expect(ops).toEqual([
      { type: "equal", line: "a" },
      { type: "remove", line: "b" },
      { type: "add", line: "x" },
      { type: "equal", line: "c" },
    ]);
  });

  it("diffWorkingVsIndex shows unstaged edits", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "line1\nline2");
    await add(paths, ["a.txt"]);
    await writeFile(path.join(workdir, "a.txt"), "line1\nline2-changed");
    const diffs = await diffWorkingVsIndex(paths);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].path).toBe("a.txt");
  });

  it("diffStagedVsHead shows staged edits relative to HEAD", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    await writeFile(path.join(workdir, "a.txt"), "v2");
    await add(paths, ["a.txt"]);
    const diffs = await diffStagedVsHead(paths);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].path).toBe("a.txt");
  });
});

describe("merge", () => {
  it("fast-forwards when there's no divergence", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    await checkout(paths, "feature", { createNew: true });
    await writeFile(path.join(workdir, "b.txt"), "feature file");
    await add(paths, ["b.txt"]);
    await commit(paths, { message: "feature commit", author: AUTHOR, now: () => 2000 });

    await checkout(paths, "main");
    const result = await merge(paths, "feature");
    expect(result.kind).toBe("fast-forward");

    const { access } = await import("node:fs/promises");
    await expect(access(path.join(workdir, "b.txt"))).resolves.toBeUndefined();
  });

  it("performs a clean three-way merge when changes don't overlap", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "base.txt"), "base");
    await add(paths, ["base.txt"]);
    await commit(paths, { message: "base commit", author: AUTHOR, now: () => 1000 });

    await checkout(paths, "feature", { createNew: true });
    await writeFile(path.join(workdir, "feature.txt"), "feature content");
    await add(paths, ["feature.txt"]);
    await commit(paths, { message: "feature commit", author: AUTHOR, now: () => 2000 });

    await checkout(paths, "main");
    await writeFile(path.join(workdir, "main.txt"), "main content");
    await add(paths, ["main.txt"]);
    await commit(paths, { message: "main commit", author: AUTHOR, now: () => 3000 });

    const result = await merge(paths, "feature");
    expect(result.kind).toBe("merged");

    const { access } = await import("node:fs/promises");
    await expect(access(path.join(workdir, "feature.txt"))).resolves.toBeUndefined();
    await expect(access(path.join(workdir, "main.txt"))).resolves.toBeUndefined();

    const entries = await log(paths);
    expect(entries[0].data.parent2).toBeTruthy();
  });

  it("detects a real conflict when both sides edit the same file differently", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "shared.txt"), "base content");
    await add(paths, ["shared.txt"]);
    await commit(paths, { message: "base", author: AUTHOR, now: () => 1000 });

    await checkout(paths, "feature", { createNew: true });
    await writeFile(path.join(workdir, "shared.txt"), "feature version");
    await add(paths, ["shared.txt"]);
    await commit(paths, { message: "feature edit", author: AUTHOR, now: () => 2000 });

    await checkout(paths, "main");
    await writeFile(path.join(workdir, "shared.txt"), "main version");
    await add(paths, ["shared.txt"]);
    await commit(paths, { message: "main edit", author: AUTHOR, now: () => 3000 });

    const result = await merge(paths, "feature");
    expect(result.kind).toBe("conflict");
    expect(result.conflicts).toEqual(["shared.txt"]);

    const { readFile } = await import("node:fs/promises");
    const content = await readFile(path.join(workdir, "shared.txt"), "utf8");
    expect(content).toContain("<<<<<<< HEAD");
    expect(content).toContain("main version");
    expect(content).toContain("=======");
    expect(content).toContain("feature version");
    expect(content).toContain(">>>>>>> feature");
  });

  it("completing a resolved merge produces a two-parent commit", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "shared.txt"), "base content");
    await add(paths, ["shared.txt"]);
    await commit(paths, { message: "base", author: AUTHOR, now: () => 1000 });

    await checkout(paths, "feature", { createNew: true });
    await writeFile(path.join(workdir, "shared.txt"), "feature version");
    await add(paths, ["shared.txt"]);
    const featureCommit = await commit(paths, {
      message: "feature edit",
      author: AUTHOR,
      now: () => 2000,
    });

    await checkout(paths, "main");
    await writeFile(path.join(workdir, "shared.txt"), "main version");
    await add(paths, ["shared.txt"]);
    const mainCommit = await commit(paths, { message: "main edit", author: AUTHOR, now: () => 3000 });

    const mergeResult = await merge(paths, "feature");
    expect(mergeResult.kind).toBe("conflict");

    // Resolve by hand.
    await writeFile(path.join(workdir, "shared.txt"), "resolved version");
    await add(paths, ["shared.txt"]);
    const resolvedHash = await commit(paths, {
      message: "Resolve merge conflict",
      author: AUTHOR,
      now: () => 4000,
    });

    const entries = await log(paths);
    const resolvedEntry = entries.find((e) => e.hash === resolvedHash)!;
    expect(resolvedEntry.data.parent).toBe(mainCommit);
    expect(resolvedEntry.data.parent2).toBe(featureCommit);
  });
});

describe("reset", () => {
  it("resetMixed unstages everything back to HEAD", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    await writeFile(path.join(workdir, "b.txt"), "new file");
    await add(paths, ["b.txt"]);
    let s = await status(paths);
    expect(s.staged.added).toEqual(["b.txt"]);

    await resetMixed(paths);
    s = await status(paths);
    expect(s.staged.added).toEqual([]);
    expect(s.untracked).toEqual(["b.txt"]);
  });

  it("resetHard discards uncommitted changes and restores HEAD's files", async () => {
    const paths = await initRepository(workdir);
    await writeFile(path.join(workdir, "a.txt"), "v1");
    await add(paths, ["a.txt"]);
    await commit(paths, { message: "c1", author: AUTHOR, now: () => 1000 });

    await writeFile(path.join(workdir, "a.txt"), "corrupted");
    await resetHard(paths);

    const { readFile } = await import("node:fs/promises");
    const content = await readFile(path.join(workdir, "a.txt"), "utf8");
    expect(content).toBe("v1");
  });
});
