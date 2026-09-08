import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { buildTestApp } from "./testApp.js";

let app: Express;
let cleanup: () => Promise<void>;

beforeEach(async () => {
  const ctx = await buildTestApp();
  app = ctx.app;
  cleanup = ctx.cleanup;
});

afterEach(async () => {
  await cleanup();
});

describe("POST /api/auth/register", () => {
  it("registers a new user and returns tokens", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "hunter22" });

    expect(res.status).toBe(201);
    expect(res.body.user.username).toBe("alice");
    expect(res.body.user.passwordHash).toBeUndefined(); // never leak the hash
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
  });

  it("rejects a duplicate username", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "hunter22" });

    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "different@example.com", password: "hunter22" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("USERNAME_TAKEN");
  });

  it("rejects a weak password", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "bob", email: "bob@example.com", password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("WEAK_PASSWORD");
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "hunter22" });
  });

  it("logs in with correct credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ login: "alice", password: "hunter22" });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
  });

  it("logs in via email too", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ login: "alice@example.com", password: "hunter22" });
    expect(res.status).toBe(200);
  });

  it("rejects wrong password", async () => {
    const res = await request(app).post("/api/auth/login").send({ login: "alice", password: "wrong-password" });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });
});

describe("GET /api/auth/me", () => {
  it("requires a valid access token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns the authenticated user with a valid token", async () => {
    const register = await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "hunter22" });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${register.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.username).toBe("alice");
  });
});

describe("POST /api/auth/refresh", () => {
  it("issues a new token pair and rotates the refresh token", async () => {
    const register = await request(app)
      .post("/api/auth/register")
      .send({ username: "alice", email: "alice@example.com", password: "hunter22" });

    const refreshRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: register.body.refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
    expect(refreshRes.body.refreshToken).not.toBe(register.body.refreshToken);

    // Old refresh token should now be rejected (rotation).
    const reuseRes = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: register.body.refreshToken });
    expect(reuseRes.status).toBe(401);
  });
});
