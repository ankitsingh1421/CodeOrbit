import "dotenv/config";
import { Worker, type Job } from "bullmq";
import mongoose from "mongoose";
import { mkdtemp, rm, readFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  PipelineModel,
  PipelineJobModel,
  PipelineLogModel,
} from "@codeorbit/shared";
import { parsePipelineConfig, DEFAULT_CONFIG_FILENAME, PipelineConfigError } from "./pipelineConfig.js";
import { materializeCommitSnapshot } from "./snapshot.js";
import { runPipeline } from "./runner.js";
import { processDeploymentJob, type DeploymentJobData } from "./deploymentWorker.js";
import { processManagedDatabaseJob, type ManagedDatabaseJobData } from "./managedDatabaseWorker.js";

const PIPELINE_QUEUE_NAME = "codeorbit-pipeline-jobs";
const DEPLOYMENT_QUEUE_NAME = "codeorbit-deployment-jobs";
const DATABASE_QUEUE_NAME = "codeorbit-database-jobs";

interface PipelineJobData {
  pipelineId: string;
  repositoryId: string;
  storagePath: string;
  commitHash: string;
  branch: string;
}

const MONGODB_URI = process.env.MONGODB_URI ?? "mongodb://localhost:27017/codeorbit";
const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";
const CI_JOB_TIMEOUT_MS = Number(process.env.CI_JOB_TIMEOUT_MS ?? 300000);

/**
 * The CI worker (spec Phase 25 / section 24):
 *
 *   receive job -> create isolated workspace -> checkout repository
 *   snapshot -> run pipeline commands -> capture stdout/stderr -> store
 *   logs -> update status -> clean workspace
 *
 * Runs as a separate OS process from the API server (a genuinely separate
 * apps/worker deployable), consuming jobs the API enqueues on push (see
 * apps/api/src/queue.ts) via BullMQ/Redis rather than executing anything
 * inline in an HTTP request handler — this is what keeps a slow or wedged
 * CI run from ever blocking the API's request/response cycle.
 */
async function processJob(job: Job<PipelineJobData>): Promise<void> {
  const { pipelineId, storagePath, commitHash } = job.data;
  const workspaceDir = await mkdtemp(path.join(tmpdir(), "codeorbit-ci-"));

  await PipelineModel.findByIdAndUpdate(pipelineId, { status: "running", startedAt: new Date() });

  try {
    await materializeCommitSnapshot(storagePath, commitHash, workspaceDir);

    const configPath = path.join(workspaceDir, DEFAULT_CONFIG_FILENAME);
    let configExists = true;
    try {
      await access(configPath);
    } catch {
      configExists = false;
    }

    if (!configExists) {
      await PipelineModel.findByIdAndUpdate(pipelineId, {
        status: "success",
        finishedAt: new Date(),
      });
      return; // nothing to run — not every commit needs to define CI
    }

    const yamlText = await readFile(configPath, "utf8");
    const config = parsePipelineConfig(yamlText);

    const result = await runPipeline(workspaceDir, config.pipeline, {
      timeoutMs: CI_JOB_TIMEOUT_MS,
    });

    for (const step of result.steps) {
      const jobDoc = await PipelineJobModel.create({
        pipelineId,
        name: step.name,
        command: step.command,
        status: step.exitCode === 0 ? "success" : "failed",
        exitCode: step.exitCode,
        durationMs: step.durationMs,
      });
      if (step.stdout) {
        await PipelineLogModel.create({ pipelineJobId: jobDoc._id, stream: "stdout", content: step.stdout });
      }
      if (step.stderr) {
        await PipelineLogModel.create({ pipelineJobId: jobDoc._id, stream: "stderr", content: step.stderr });
      }
    }

    await PipelineModel.findByIdAndUpdate(pipelineId, {
      status: result.success ? "success" : "failed",
      finishedAt: new Date(),
    });
  } catch (err) {
    const message = err instanceof PipelineConfigError ? err.message : (err as Error).message;
    await PipelineJobModel.create({
      pipelineId,
      name: "setup",
      command: "(pipeline setup)",
      status: "failed",
      exitCode: 1,
    }).then((jobDoc) =>
      PipelineLogModel.create({ pipelineJobId: jobDoc._id, stream: "stderr", content: message }),
    );
    await PipelineModel.findByIdAndUpdate(pipelineId, { status: "failed", finishedAt: new Date() });
  } finally {
    await rm(workspaceDir, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  console.log(`Connecting to MongoDB at ${MONGODB_URI} ...`);
  await mongoose.connect(MONGODB_URI);
  console.log("MongoDB connected.");

  const redisUrl = new URL(REDIS_URL);
  const worker = new Worker<PipelineJobData>(
    PIPELINE_QUEUE_NAME,
    async (job) => processJob(job),
    { connection: { host: redisUrl.hostname, port: Number(redisUrl.port || 6379) }, concurrency: 2 },
  );
  const deploymentWorker = new Worker<DeploymentJobData>(
    DEPLOYMENT_QUEUE_NAME,
    async (job) => processDeploymentJob(job.data),
    { connection: { host: redisUrl.hostname, port: Number(redisUrl.port || 6379) }, concurrency: 1 },
  );
  const databaseWorker = new Worker<ManagedDatabaseJobData>(
    DATABASE_QUEUE_NAME,
    async (job) => processManagedDatabaseJob(job.data),
    { connection: { host: redisUrl.hostname, port: Number(redisUrl.port || 6379) }, concurrency: 1 },
  );

  worker.on("completed", (job) => console.log(`Pipeline job ${job.id} completed.`));
  worker.on("failed", (job, err) => console.error(`Pipeline job ${job?.id} failed:`, err.message));
  deploymentWorker.on("completed", (job) => console.log(`Deployment job ${job.id} completed.`));
  deploymentWorker.on("failed", (job, err) => console.error(`Deployment job ${job?.id} failed:`, err.message));
  databaseWorker.on("completed", (job) => console.log(`Database job ${job.id} completed.`));
  databaseWorker.on("failed", (job, err) => console.error(`Database job ${job?.id} failed:`, err.message));

  console.log(`CodeOrbit worker listening on queue "${PIPELINE_QUEUE_NAME}" ...`);
}

main().catch((err) => {
  console.error("Fatal worker startup error:", err);
  process.exit(1);
});
