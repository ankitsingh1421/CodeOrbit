import "dotenv/config";
import mongoose from "mongoose";
import { loadEnv } from "./config/env.js";
import { createMongoStores } from "./repositories/mongo/mongoStores.js";
import { createMemoryStores } from "./repositories/memory/memoryStores.js";
import {
  createEnqueueDatabaseFn,
  createEnqueueDeploymentFn,
  createEnqueuePipelineFn,
} from "./queue.js";
import { createApp } from "./app.js";
import { createRuntimeProxyServer } from "./runtimeProxy.js";

/**
 * Production entrypoint: connect to MongoDB, build Mongo-backed stores and
 * a real BullMQ enqueue function, assemble the Express app via the same
 * createApp() factory the test suite uses, and listen.
 */
async function main(): Promise<void> {
  const env = loadEnv();

  let stores;
  let enqueuePipeline;
  let enqueueDeployment: ReturnType<typeof createEnqueueDeploymentFn> = () => undefined;
  let enqueueDatabase: ReturnType<typeof createEnqueueDatabaseFn> = () => undefined;
  try {
    console.log("Connecting to MongoDB...");
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 3000 });
    console.log("MongoDB connected.");
    stores = createMongoStores();
    enqueuePipeline = createEnqueuePipelineFn(env);
    enqueueDeployment = createEnqueueDeploymentFn();
    enqueueDatabase = createEnqueueDatabaseFn();
  } catch (error) {
    console.warn(
      `MongoDB unavailable; using the dependency-free in-memory API store: ${
        error instanceof Error ? error.message : "unknown connection error"
      }`,
    );
    stores = createMemoryStores();
    enqueuePipeline = () => undefined;
  }
  const app = createApp({ env, stores, enqueuePipeline, enqueueDeployment, enqueueDatabase });

  app.listen(env.port, () => {
    console.log(`CodeOrbit API listening on http://localhost:${env.port}`);
  });

  const proxyPort = Number(process.env.CODEORBIT_PROXY_PORT ?? 4100);
  const proxy = createRuntimeProxyServer(proxyPort);
  proxy.listen(proxyPort, "0.0.0.0", () => {
    console.log(`CodeOrbit runtime proxy listening on http://localhost:${proxyPort}`);
  });
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
