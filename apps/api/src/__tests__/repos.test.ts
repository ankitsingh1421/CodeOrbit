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
  return { accessToken: res.body.accessToken as string, userId: res.body.user.id as string };
}

beforeEach(async () => {
  const ctx = await buildTestApp();
  app = ctx.app;
  cleanup = ctx.cleanup;
});

afterEach(async () => {
  await cleanup();
});

describe("POST /api/repos", () => {
  it("creates a repository owned by the authenticated user", async () => {
    const { accessToken } = await registerAndLogin("alice");
    const res = await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "hello-world", description: "demo repo", visibility: "public" });

    expect(res.status).toBe(201);
    expect(res.body.owner).toBe("alice");
    expect(res.body.name).toBe("hello-world");
    expect(res.body.defaultBranch).toBe("main");
  });

  it("rejects an unauthenticated create", async () => {
    const res = await request(app).post("/api/repos").send({ name: "no-auth" });
    expect(res.status).toBe(401);
  });

  it("rejects a duplicate repo name for the same owner", async () => {
    const { accessToken } = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "dup" });
    const res = await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "dup" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("REPO_EXISTS");
  });
});

describe("GET /api/repos/:owner (list)", () => {
  it("lists public repos and hides private ones from strangers", async () => {
    const alice = await registerAndLogin("alice");
    const bob = await registerAndLogin("bob");

    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "public-one", visibility: "public" });
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "private-one", visibility: "private" });

    const strangerView = await request(app)
      .get("/api/repos/alice")
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(strangerView.status).toBe(200);
    expect(strangerView.body.map((r: { name: string }) => r.name)).toEqual(["public-one"]);

    const ownerView = await request(app)
      .get("/api/repos/alice")
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(ownerView.body.map((r: { name: string }) => r.name).sort()).toEqual([
      "private-one",
      "public-one",
    ]);
  });
});

describe("private repository access control", () => {
  it("404s a private repo for a stranger, but 200s for the owner", async () => {
    const alice = await registerAndLogin("alice");
    const bob = await registerAndLogin("bob");

    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "secret", visibility: "private" });

    const strangerRes = await request(app)
      .get("/api/repos/alice/secret")
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(strangerRes.status).toBe(404);

    const ownerRes = await request(app)
      .get("/api/repos/alice/secret")
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(ownerRes.status).toBe(200);
  });

  it("allows anonymous read access to a public repo", async () => {
    const alice = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "open-repo", visibility: "public" });

    const res = await request(app).get("/api/repos/alice/open-repo");
    expect(res.status).toBe(200);
  });
});

/**
 * Full remote-protocol round trip: register -> create repo -> push objects
 * built with the SAME git-engine functions the CLI uses -> verify refs and
 * commit history are visible over the read endpoints. This is effectively
 * the server-side half of the `orbit push` flow, verified over real HTTP
 * with supertest (no live MongoDB needed — see testApp.ts).
 */
describe("orbit remote protocol (push equivalent)", () => {
  it("accepts pushed objects, updates refs, and rejects a non-fast-forward push", async () => {
    const { accessToken } = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "proj", visibility: "public" });

    const auth = { Authorization: `Bearer ${accessToken}` };
    const base = "/api/repos/alice/proj/orbit";

    // 1. Client asks for current refs (empty repo).
    const refsRes = await request(app).get(base + "/refs").set(auth);
    expect(refsRes.status).toBe(200);
    expect(refsRes.body.branches).toEqual({});

    // 2. Build a commit locally using the real git-engine (this IS what
    // `orbit push` does before talking to the network).
    const { mkdtemp, writeFile } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const {
      initRepository,
      add,
      commit,
      collectReachableObjects,
      readObject,
      resolveHead,
    } = await import("@codeorbit/git-engine");

    const localDir = await mkdtemp(path.join(tmpdir(), "orbit-push-client-"));
    const localPaths = await initRepository(localDir);
    await writeFile(path.join(localDir, "README.md"), "# Proj");
    await add(localPaths, ["."]);
    const commitHash = await commit(localPaths, {
      message: "Initial commit",
      author: { name: "Alice", email: "alice@example.com" },
      now: () => 1000,
    });
    const localHead = await resolveHead(localPaths.codeorbitDir);
    expect(localHead).toBe(commitHash);

    // 3. Determine + upload missing objects (mirrors CLI push.ts exactly).
    const candidates = await collectReachableObjects(localPaths.objectsDir, commitHash);
    const missingRes = await request(app)
      .post(base + "/objects/missing")
      .set(auth)
      .send({ hashes: [...candidates] });
    expect(missingRes.status).toBe(200);
    expect(missingRes.body.missing.length).toBe(candidates.size); // server had nothing yet

    const objects = [];
    for (const hash of missingRes.body.missing) {
      const obj = await readObject(localPaths.objectsDir, hash);
      objects.push({ hash, type: obj.type, contentBase64: obj.content.toString("base64") });
    }
    const uploadRes = await request(app).post(base + "/objects").set(auth).send({ objects });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.written).toBe(objects.length);

    // 4. Update the ref (first push: oldHash must be null).
    const updateRes = await request(app)
      .post(base + "/refs/main")
      .set(auth)
      .send({ oldHash: null, newHash: commitHash });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.hash).toBe(commitHash);
    expect(updateRes.body.fastForward).toBe(true);

    // 5. Refs endpoint now reflects the push.
    const refsAfter = await request(app).get(base + "/refs").set(auth);
    expect(refsAfter.body.branches.main).toBe(commitHash);

    // 6. Commit history is visible via the browsing endpoint.
    const commitsRes = await request(app).get("/api/repos/alice/proj/commits").set(auth);
    expect(commitsRes.status).toBe(200);
    expect(commitsRes.body).toHaveLength(1);
    expect(commitsRes.body[0].message).toBe("Initial commit");

    // 7. A stale push (wrong oldHash) is rejected — non-fast-forward guard.
    const staleRes = await request(app)
      .post(base + "/refs/main")
      .set(auth)
      .send({ oldHash: null, newHash: "deadbeef".repeat(8) });
    expect(staleRes.status).toBe(409);
    expect(staleRes.body.error.code).toBe("NON_FAST_FORWARD");
  });

  it("rejects push object uploads from a user without write access", async () => {
    const alice = await registerAndLogin("alice");
    const bob = await registerAndLogin("bob");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "proj", visibility: "public" });

    const res = await request(app)
      .post("/api/repos/alice/proj/orbit/objects/missing")
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({ hashes: [] });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("allows anonymous reads of refs/objects for a public repo (clone/fetch/pull)", async () => {
    const { accessToken } = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "open", visibility: "public" });

    const res = await request(app).get("/api/repos/alice/open/orbit/refs");
    expect(res.status).toBe(200);
  });
});

describe("file browsing", () => {
  it("serves branches, tree, and blob content for a pushed repo", async () => {
    const { accessToken } = await registerAndLogin("alice");
    await request(app)
      .post("/api/repos")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({ name: "browse", visibility: "public" });

    const auth = { Authorization: `Bearer ${accessToken}` };
    const base = "/api/repos/alice/browse/orbit";

    const { mkdtemp, writeFile, mkdir } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { initRepository, add, commit, collectReachableObjects, readObject } = await import(
      "@codeorbit/git-engine"
    );

    const localDir = await mkdtemp(path.join(tmpdir(), "orbit-browse-client-"));
    const localPaths = await initRepository(localDir);
    await mkdir(path.join(localDir, "src"), { recursive: true });
    await writeFile(path.join(localDir, "src", "index.js"), "console.log('hi')");
    await writeFile(path.join(localDir, "README.md"), "# Browse Test");
    await add(localPaths, ["."]);
    const commitHash = await commit(localPaths, {
      message: "add files",
      author: { name: "Alice", email: "alice@example.com" },
      now: () => 1000,
    });

    const candidates = await collectReachableObjects(localPaths.objectsDir, commitHash);
    const objects = [];
    for (const hash of candidates) {
      const obj = await readObject(localPaths.objectsDir, hash);
      objects.push({ hash, type: obj.type, contentBase64: obj.content.toString("base64") });
    }
    await request(app).post(base + "/objects").set(auth).send({ objects });
    await request(app).post(base + "/refs/main").set(auth).send({ oldHash: null, newHash: commitHash });

    const branchesRes = await request(app).get("/api/repos/alice/browse/branches").set(auth);
    expect(branchesRes.body).toEqual([{ name: "main", hash: commitHash }]);

    const treeRes = await request(app).get("/api/repos/alice/browse/tree/main").set(auth);
    expect(treeRes.status).toBe(200);
    const names = treeRes.body.entries.map((e: { name: string }) => e.name).sort();
    expect(names).toEqual(["README.md", "src"]);

    const blobRes = await request(app).get("/api/repos/alice/browse/blob/main/README.md").set(auth);
    expect(blobRes.status).toBe(200);
    expect(blobRes.body.content).toBe("# Browse Test");

    const nestedBlobRes = await request(app)
      .get("/api/repos/alice/browse/blob/main/src/index.js")
      .set(auth);
    expect(nestedBlobRes.status).toBe(200);
    expect(nestedBlobRes.body.content).toBe("console.log('hi')");
  });
});
