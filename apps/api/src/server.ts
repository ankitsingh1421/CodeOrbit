import "dotenv/config";
import mongoose from "mongoose";
import { loadEnv } from "./config/env.js";
import { createMongoStores } from "./repositories/mongo/mongoStores.js";
import { createEnqueuePipelineFn } from "./queue.js";
import { createApp } from "./app.js";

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
  const app = createApp({ env, stores, enqueuePipeline });

  app.listen(env.port, () => {
    console.log(`CodeOrbit API listening on http://localhost:${env.port}`);
  });
}

main().catch((err) => {
  console.error("Fatal startup error:", err);
  process.exit(1);
});
