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
  expect(res.status).toBe(201);
  return { accessToken: res.body.accessToken as string };
}

async function createRepository(accessToken: string, name = "my-project") {
  const res = await request(app)
    .post("/api/repos")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({ name, description: "deployment test", visibility: "public" });
  expect(res.status).toBe(201);
  return res.body as { owner: string; name: string };
}

beforeEach(async () => {
  const ctx = await buildTestApp();
  app = ctx.app;
  cleanup = ctx.cleanup;
});

afterEach(async () => {
  await cleanup();
});

describe("repository deployments", () => {
  it("creates a queued deployment project and deployment revision", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);

    const res = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "nextjs",
          rootDirectory: "frontend",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm run start",
          outputDirectory: ".next",
          nodeVersion: "22",
          environment: "production",
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.project.name).toBe("my-project");
    expect(res.body.project.framework).toBe("nextjs");
    expect(res.body.project.config.rootDirectory).toBe("frontend");
    expect(res.body.deployment.status).toBe("queued");
    expect(res.body.deployment.environment).toBe("production");
    expect(res.body.deployment.commitHash).toHaveLength(64);
  });

  it("rejects invalid deployment configuration", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);

    const res = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "",
        commitHash: "not-a-hash",
        branch: "",
        environment: "production",
        config: {
          framework: "unknown",
          installCommand: "",
          buildCommand: "",
          startCommand: "",
          outputDirectory: "",
          nodeVersion: "",
          environment: "production",
        },
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects deployment creation by a repository outsider", async () => {
    const alice = await registerAndLogin("alice");
    const bob = await registerAndLogin("bob");
    await createRepository(alice.accessToken);

    const res = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${bob.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });

    expect(res.status).toBe(404);
  });

  it("lists only deployments belonging to the repository", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);

    const created = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });
    expect(created.status).toBe(201);

    const listed = await request(app)
      .get("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`);

    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
    expect(listed.body[0].status).toBe("queued");
  });

  it("stores encrypted environment variables without returning plaintext", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);
    await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });

    const set = await request(app)
      .put("/api/repos/alice/my-project/deployments/projects/my-project/env/production/DATABASE_URL")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ value: "postgres://secret.example/db" });
    expect(set.status).toBe(200);
    expect(JSON.stringify(set.body)).not.toContain("postgres://");

    const list = await request(app)
      .get("/api/repos/alice/my-project/deployments/projects/my-project/env/production")
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(list.status).toBe(200);
    expect(list.body).toEqual([{ key: "DATABASE_URL", updated: true }]);
  });

  it("returns deployment logs and artifacts only to the repository owner", async () => {
    const alice = await registerAndLogin("alice");
    const bob = await registerAndLogin("bob");
    await createRepository(alice.accessToken);
    const created = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });

    const logs = await request(app)
      .get(`/api/repos/alice/my-project/deployments/${created.body.deployment.id}/logs`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body).toEqual([]);

    const forbidden = await request(app)
      .get(`/api/repos/alice/my-project/deployments/${created.body.deployment.id}/logs`)
      .set("Authorization", `Bearer ${bob.accessToken}`);
    expect(forbidden.status).toBe(404);
  });

  it("rolls back to an immutable deployment revision", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);
    const created = await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });
    const rollback = await request(app)
      .post(`/api/repos/alice/my-project/deployments/${created.body.deployment.id}/rollback`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(rollback.status).toBe(201);
    expect(rollback.body.deployment.commitHash).toBe(created.body.deployment.commitHash);
    expect(rollback.body.deployment.status).toBe("queued");
  });

  it("adds and removes a custom domain without claiming routing success", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);
    await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });
    const added = await request(app)
      .post("/api/repos/alice/my-project/deployments/projects/my-project/domains")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ domain: "example.com" });
    expect(added.status).toBe(201);
    expect(added.body.verified).toBe(false);
    expect(added.body.verificationToken).toContain("codeorbit-verification=");

    const removed = await request(app)
      .delete(`/api/repos/alice/my-project/deployments/projects/my-project/domains/${added.body.id}`)
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(removed.status).toBe(204);
  });

  it("creates a PostgreSQL database record without exposing encrypted credentials", async () => {
    const alice = await registerAndLogin("alice");
    await createRepository(alice.accessToken);
    await request(app)
      .post("/api/repos/alice/my-project/deployments")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({
        projectName: "my-project",
        commitHash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
        branch: "main",
        environment: "production",
        config: {
          framework: "node",
          installCommand: "npm install",
          buildCommand: "npm run build",
          startCommand: "npm start",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "production",
        },
      });

    const created = await request(app)
      .post("/api/repos/alice/my-project/databases/my-project")
      .set("Authorization", `Bearer ${alice.accessToken}`)
      .send({ name: "app-db", environment: "production" });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("app-db");
    expect(created.body.engine).toBe("postgres");
    expect(created.body).not.toHaveProperty("ciphertext");
    expect(created.body).not.toHaveProperty("password");

    const listed = await request(app)
      .get("/api/repos/alice/my-project/databases")
      .set("Authorization", `Bearer ${alice.accessToken}`);
    expect(listed.status).toBe(200);
    expect(listed.body).toHaveLength(1);
  });
});
