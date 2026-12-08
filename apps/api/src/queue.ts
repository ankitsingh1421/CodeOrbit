import { Queue } from "bullmq";
import type { Env } from "./config/env.js";
import type { EnqueueFn } from "./services/pipelineService.js";
import type { EnqueueDeploymentFn } from "./services/deploymentService.js";
import type { EnqueueDatabaseFn } from "./services/managedDatabaseService.js";

export const PIPELINE_QUEUE_NAME = "codeorbit-pipeline-jobs";
export const DEPLOYMENT_QUEUE_NAME = "codeorbit-deployment-jobs";
export const DATABASE_QUEUE_NAME = "codeorbit-database-jobs";

/**
 * Builds the real production enqueue function: pushes a job onto a BullMQ
 * queue backed by Redis, which apps/worker consumes (see
 * apps/worker/src/worker.ts). If Redis isn't reachable, we log and
 * continue rather than crashing the API — a CI trigger failing to enqueue
 * should never take down push/merge for the user.
 */
export function createEnqueuePipelineFn(env: Env): EnqueueFn {
  void env; // Mongo URI isn't needed here; kept for a consistent signature
  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(redisUrl);

  const queue = new Queue(PIPELINE_QUEUE_NAME, {
    connection: { host: parsed.hostname, port: Number(parsed.port || 6379) },
  });

  return async (pipeline, repo) => {
    try {
      await queue.add("run-pipeline", {
        pipelineId: pipeline.id,
        repositoryId: repo.id,
        storagePath: repo.storagePath,
        commitHash: pipeline.commitHash,
        branch: pipeline.branch,
      }, {
        jobId: `pipeline-${pipeline.id}`,
        attempts: 2,
        backoff: { type: "exponential", delay: 3000 },
        removeOnComplete: 100,
        removeOnFail: 100,
      });
    } catch (err) {
      console.error(`Failed to enqueue pipeline ${pipeline.id} (is Redis running?):`, (err as Error).message);
    }
  };
}

export function createEnqueueDeploymentFn(): EnqueueDeploymentFn {
  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(redisUrl);
  const queue = new Queue(DEPLOYMENT_QUEUE_NAME, {
    connection: { host: parsed.hostname, port: Number(parsed.port || 6379) },
  });

  return async (deployment, project, repository) => {
    await queue.add("run-deployment", {
      deploymentId: deployment.id,
      projectId: project.id,
      repositoryId: repository.id,
      storagePath: repository.storagePath,
      commitHash: deployment.commitHash,
      branch: deployment.branch,
      environment: deployment.environment,
      config: deployment.config,
      idempotencyKey: `deployment:${deployment.id}`,
    }, {
      jobId: `deployment-${deployment.id}`,
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    });
  };
}

export function createEnqueueDatabaseFn(): EnqueueDatabaseFn {
  const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
  const parsed = new URL(redisUrl);
  const queue = new Queue(DATABASE_QUEUE_NAME, {
    connection: { host: parsed.hostname, port: Number(parsed.port || 6379) },
  });
  return async (database) => {
    await queue.add("manage-database", database, {
      jobId: `database-${database.id}-${database.status}`,
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    });
  };
}
