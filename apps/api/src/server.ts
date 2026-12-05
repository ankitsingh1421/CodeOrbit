import "dotenv/config";
import mongoose from "mongoose";
import { loadEnv } from "./config/env.js";
import { createMongoStores } from "./repositories/mongo/mongoStores.js";
import { createEnqueuePipelineFn } from "./queue.js";
import { createEnqueueDeploymentFn } from "./queue.js";
import { createEnqueueDatabaseFn } from "./queue.js";
import { createApp } from "./app.js";
import { createRuntimeProxyServer } from "./runtimeProxy.js";

/**
 * Production entrypoint: connect to MongoDB, build Mongo-backed stores and
 * a real BullMQ enqueue function, assemble the Express app via the same
 * createApp() factory the test suite uses, and listen.
 */
async function main(): Promise<void> {
  const env = loadEnv();

  console.log(`Connecting to MongoDB at ${env.mongodbUri} ...`);
  await mongoose.connect(env.mongodbUri);
  console.log("MongoDB connected.");

  const stores = createMongoStores();
  const enqueuePipeline = createEnqueuePipelineFn(env);
  const enqueueDeployment = createEnqueueDeploymentFn();
  const enqueueDatabase = createEnqueueDatabaseFn();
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
