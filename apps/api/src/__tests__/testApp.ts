import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Express } from "express";
import { createApp } from "../app.js";
import { createMemoryStores } from "../repositories/memory/memoryStores.js";
import type { Env } from "../config/env.js";

/**
 * Builds a fully wired Express app for tests: in-memory data stores (no
 * MongoDB) + a real temp directory on disk for git-engine's filesystem
 * object storage (no mocking there — repo creation, push, pull etc. all
 * exercise the actual git-engine code, just pointed at a throwaway temp
 * directory instead of the production storage root).
 */
export async function buildTestApp(): Promise<{ app: Express; storageRoot: string; cleanup: () => Promise<void> }> {
  const storageRoot = await mkdtemp(path.join(tmpdir(), "codeorbit-api-test-"));
  const env: Env = {
    nodeEnv: "test",
    port: 0,
    mongodbUri: "unused-in-tests",
    jwtAccessSecret: "test-access-secret",
    jwtRefreshSecret: "test-refresh-secret",
    jwtAccessExpiresIn: "15m",
    jwtRefreshExpiresInDays: 7,
    storageRoot,
    corsOrigin: "http://localhost:3000",
    secretEncryptionKey: Buffer.alloc(32, 7).toString("base64"),
  };
  const stores = createMemoryStores();
  const app = createApp({ env, stores, enqueuePipeline: () => undefined });

  return {
    app,
    storageRoot,
    cleanup: () => rm(storageRoot, { recursive: true, force: true }),
  };
}
