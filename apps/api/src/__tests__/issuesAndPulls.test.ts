import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { buildTestApp } from "./testApp.js";

let app: Express;
let cleanup: () => Promise<void>;

async function registerAndLogin(username: string) {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ username, email: `${username}@example.com`, password: "hunter22" });
  return { accessToken: res.body.accessToken as string };
}

async function pushRepoState(
  owner: string,
  repo: string,
  auth: { Authorization: string },
): Promise<{ localDir: string }> {
  const { mkdtemp } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const { initRepository } = await import("@codeorbit/git-engine");

  const localDir = await mkdtemp(path.join(tmpdir(), "orbit-issuepr-"));
  await initRepository(localDir);
  void owner;
  void repo;
  void auth;
  return { localDir };
}

async function pushCurrentBranch(
  owner: string,
  repo: string,
  auth: { Authorization: string },
  localDir: string,
  branch: string,
) {
  const path = await import("node:path");
  const { repoPaths, collectReachableObjects, readObject, resolveHead } = await import(
    "@codeorbit/git-engine"
  );
  const localPaths = repoPaths(localDir);
  const commitHash = await resolveHead(localPaths.codeorbitDir);
  if (!commitHash) throw new Error("no commit to push");

  const base = `/api/repos/${owner}/${repo}/orbit`;
  const refsRes = await request(app).get(base + "/refs").set(auth);
  const oldHash = refsRes.body.branches[branch] ?? null;

  const candidates = await collectReachableObjects(localPaths.objectsDir, commitHash);
  const missingRes = await request(app)
    .post(base + "/objects/missing")
    .set(auth)
    .send({ hashes: [...candidates] });
  const objects = [];
  for (const hash of missingRes.body.missing) {
    const obj = await readObject(localPaths.objectsDir, hash);
    objects.push({ hash, type: obj.type, contentBase64: obj.content.toString("base64") });
  }
  if (objects.length) {
    await request(app).post(base + "/objects").set(auth).send({ objects });
  }
  await request(app).post(base + `/refs/${branch}`).set(auth).send({ oldHash, newHash: commitHash });
  void path;
  return commitHash;
}

beforeEach(async () => {
  const ctx = await buildTestApp();
  app = ctx.app;
  cleanup = ctx.cleanup;
});

afterEach(async () => {
  await cleanup();
});

describe("issues", () => {
  it("creates, lists, and closes an issue", async () => {
    const { accessToken } = await registerAndLogin("alice");
    const auth = { Authorization: `Bearer ${accessToken}` };
    await request(app).post("/api/repos").set(auth).send({ name: "proj" });

    const createRes = await request(app)
      .post("/api/repos/alice/proj/issues")
      .set(auth)
      .send({ title: "Bug: login broken", body: "Steps to reproduce..." });
    expect(createRes.status).toBe(201);
    expect(createRes.body.number).toBe(1);
    expect(createRes.body.state).toBe("open");

    const listRes = await request(app).get("/api/repos/alice/proj/issues").set(auth);
    expect(listRes.body).toHaveLength(1);

    const closeRes = await request(app).post("/api/repos/alice/proj/issues/1/close").set(auth);
    expect(closeRes.body.state).toBe("closed");
  });

  it("requires login to create an issue even on a public repo", async () => {
    const { accessToken } = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "proj" });

    const res = await request(app).post("/api/repos/alice/proj/issues").send({ title: "x" });
    expect(res.status).toBe(401);
  });
});

describe("pull requests", () => {
  it("creates a PR and merges it via the git engine (fast-forward)", async () => {
    const { accessToken } = await registerAndLogin("alice");
    const auth = { Authorization: `Bearer ${accessToken}` };
    await request(app).post("/api/repos").set(auth).send({ name: "proj" });

    const { writeFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const { add, commit, checkout, repoPaths } = await import("@codeorbit/git-engine");

    const { localDir } = await pushRepoState("alice", "proj", auth);
    const localPaths = repoPaths(localDir);

    await writeFile(path.join(localDir, "README.md"), "# proj");
    await add(localPaths, ["."]);
    await commit(localPaths, { message: "init", author: { name: "alice", email: "a@x.com" }, now: () => 1000 });
    await pushCurrentBranch("alice", "proj", auth, localDir, "main");

    await checkout(localPaths, "feature", { createNew: true });
    await writeFile(path.join(localDir, "feature.txt"), "new feature");
    await add(localPaths, ["."]);
    await commit(localPaths, {
      message: "add feature",
      author: { name: "alice", email: "a@x.com" },
      now: () => 2000,
    });
    await pushCurrentBranch("alice", "proj", auth, localDir, "feature");

    const prRes = await request(app)
      .post("/api/repos/alice/proj/pulls")
      .set(auth)
      .send({ title: "Add feature", sourceBranch: "feature", targetBranch: "main" });
    expect(prRes.status).toBe(201);
    expect(prRes.body.state).toBe("open");

    const mergeRes = await request(app).post("/api/repos/alice/proj/pulls/1/merge").set(auth);
    expect(mergeRes.status).toBe(200);
    expect(mergeRes.body.state).toBe("merged");
    expect(mergeRes.body.mergeCommitHash).toBeTruthy();

    const branchesRes = await request(app).get("/api/repos/alice/proj/branches").set(auth);
    const main = branchesRes.body.find((b: { name: string }) => b.name === "main");
    expect(main.hash).toBe(mergeRes.body.mergeCommitHash);
  });

  it("refuses to re-merge a PR that's already merged", async () => {
    const { accessToken } = await registerAndLogin("alice");
    const auth = { Authorization: `Bearer ${accessToken}` };
    await request(app).post("/api/repos").set(auth).send({ name: "proj" });

    const { writeFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const { add, commit, checkout, repoPaths } = await import("@codeorbit/git-engine");

    const { localDir } = await pushRepoState("alice", "proj", auth);
    const localPaths = repoPaths(localDir);

    await writeFile(path.join(localDir, "README.md"), "# proj");
    await add(localPaths, ["."]);
    await commit(localPaths, { message: "init", author: { name: "alice", email: "a@x.com" }, now: () => 1000 });
    await pushCurrentBranch("alice", "proj", auth, localDir, "main");

    await checkout(localPaths, "feature", { createNew: true });
    await writeFile(path.join(localDir, "f.txt"), "x");
    await add(localPaths, ["."]);
    await commit(localPaths, { message: "f", author: { name: "alice", email: "a@x.com" }, now: () => 2000 });
    await pushCurrentBranch("alice", "proj", auth, localDir, "feature");

    await request(app)
      .post("/api/repos/alice/proj/pulls")
      .set(auth)
      .send({ title: "PR", sourceBranch: "feature", targetBranch: "main" });
    await request(app).post("/api/repos/alice/proj/pulls/1/merge").set(auth);

    const secondMerge = await request(app).post("/api/repos/alice/proj/pulls/1/merge").set(auth);
    expect(secondMerge.status).toBe(400);
    expect(secondMerge.body.error.code).toBe("PR_NOT_OPEN");
  });
});
