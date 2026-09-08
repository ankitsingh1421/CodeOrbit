import { Router } from "express";
import type { PipelineService } from "../services/pipelineService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

export function createPipelinesRouter(pipelineService: PipelineService): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pipelineService.listPipelines(req.repo!));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
