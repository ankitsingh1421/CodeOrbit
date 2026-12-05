import type { Stores, PipelineRecord, RepositoryRecord } from "../repositories/interfaces.js";

export type PipelineTrigger = "push" | "pull_request";

/** Injected so the API doesn't hard-depend on Redis/BullMQ being reachable
 * — tests pass a no-op, production wiring (server.ts) passes a function
 * that actually enqueues a BullMQ job for apps/worker to pick up. */
export type EnqueueFn = (pipeline: PipelineRecord, repo: RepositoryRecord) => Promise<void> | void;

export function createPipelineService(stores: Stores, enqueue: EnqueueFn) {
  async function triggerPipeline(
    repo: RepositoryRecord,
    commitHash: string,
    branch: string,
    trigger: PipelineTrigger,
  ): Promise<PipelineRecord> {
    const pipeline = await stores.pipelines.create({
      repositoryId: repo.id,
      commitHash,
      branch,
      status: "queued",
      trigger,
    });
    await enqueue(pipeline, repo);
    return pipeline;
  }

  async function listPipelines(repo: RepositoryRecord): Promise<PipelineRecord[]> {
    return stores.pipelines.listByRepository(repo.id);
  }

  return { triggerPipeline, listPipelines };
}

export type PipelineService = ReturnType<typeof createPipelineService>;

