import { Queue } from "bullmq";
import type { Env } from "./config/env.js";
import type { EnqueueFn } from "./services/pipelineService.js";

export const PIPELINE_QUEUE_NAME = "codeorbit-pipeline-jobs";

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
      });
    } catch (err) {
      console.error(`Failed to enqueue pipeline ${pipeline.id} (is Redis running?):`, (err as Error).message);
    }
  };
}
