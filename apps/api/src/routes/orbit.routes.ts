import { Router } from "express";
import { z } from "zod";
import type { GitTransferService, TransferError } from "../services/gitTransferService.js";
import type { RepoService } from "../services/repoService.js";
import type { PipelineService } from "../services/pipelineService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

const missingSchema = z.object({ hashes: z.array(z.string()) });
const uploadSchema = z.object({
  objects: z.array(
    z.object({
      hash: z.string(),
      type: z.enum(["blob", "tree", "commit", "tag"]),
      contentBase64: z.string(),
    }),
  ),
});
const updateRefSchema = z.object({
  oldHash: z.string().nullable(),
  newHash: z.string(),
  force: z.boolean().optional(),
});

/**
 * CodeOrbit's custom remote protocol — the server side of push/pull/fetch/
 * clone. Mounted at /api/repos/:owner/:repo/orbit/* (mergeParams: true so
 * req.repo, resolved by repositoryAccess("read") upstream, is available
 * here) — GET endpoints (refs, object download) only need that read
 * access, since clone/fetch/pull are read-only operations. The mutating
 * endpoints (missing-check, object upload, ref update — collectively
 * "push") additionally require write access, checked per-route below
 * rather than at the router mount, so read-only clients aren't blocked.
 */
export function createOrbitRouter(
  transferService: GitTransferService,
  repoService: RepoService,
  pipelineService: PipelineService,
): Router {
  const router = Router({ mergeParams: true });

  async function requireWrite(req: RepoScopedRequest, res: import("express").Response): Promise<boolean> {
    const allowed = await repoService.checkAccess(req.repo!, req.userId ?? null, "write", req.username ?? null);
    if (!allowed) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Write access required to push to this repository." },
      });
      return false;
    }
    return true;
  }

  router.get("/refs", async (req: RepoScopedRequest, res, next) => {
    try {
      const paths = repoService.engineRepoPaths(req.repo!);
      const refs = await transferService.getRefs(paths, req.repo!.defaultBranch);
      res.json(refs);
    } catch (err) {
      next(err);
    }
  });

  router.post("/objects/missing", async (req: RepoScopedRequest, res, next) => {
    try {
      if (!(await requireWrite(req, res))) return;
      const { hashes } = missingSchema.parse(req.body);
      const paths = repoService.engineRepoPaths(req.repo!);
      const missing = await transferService.findMissing(paths, hashes);
      res.json({ missing });
    } catch (err) {
      next(err);
    }
  });

  router.post("/objects", async (req: RepoScopedRequest, res, next) => {
    try {
      if (!(await requireWrite(req, res))) return;
      const { objects } = uploadSchema.parse(req.body);
      const paths = repoService.engineRepoPaths(req.repo!);
      const written = await transferService.writeObjects(paths, objects);
      res.json({ written });
    } catch (err) {
      next(err);
    }
  });

  router.get("/objects/:hash", async (req: RepoScopedRequest, res, next) => {
    try {
      const paths = repoService.engineRepoPaths(req.repo!);
      const obj = await transferService.readObjectForDownload(paths, (req.params.hash as string));
      res.json({ type: obj.type, contentBase64: obj.content.toString("base64") });
    } catch (err) {
      next(err as TransferError);
    }
  });

  router.post("/refs/:branch", async (req: RepoScopedRequest, res, next) => {
    try {
      if (!(await requireWrite(req, res))) return;
      const { oldHash, newHash, force } = updateRefSchema.parse(req.body);
      const paths = repoService.engineRepoPaths(req.repo!);
      const result = await transferService.updateRef(paths, (req.params.branch as string), oldHash, newHash, !!force);

      // Trigger CI on every successful push, matching the spec's push flow
      // (step 9: "trigger CI"). Fire-and-forget: a CI failure to enqueue
      // must never fail the push itself.
      pipelineService
        .triggerPipeline(req.repo!, newHash, (req.params.branch as string), "push")
        .catch((e) => console.error("failed to trigger pipeline:", e));

      res.json({ branch: (req.params.branch as string), hash: newHash, fastForward: result.fastForward });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
