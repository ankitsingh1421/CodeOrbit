import { Router } from "express";
import { z } from "zod";
import type { PullRequestService } from "../services/pullRequestService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

const createPrSchema = z.object({
  title: z.string(),
  body: z.string().optional(),
  sourceBranch: z.string(),
  targetBranch: z.string(),
});
const createReviewSchema = z
  .object({
    state: z.enum(["approved", "changes_requested", "commented"]),
    body: z.string().max(10_000).default(""),
  })
  .strict();

export function createPullsRouter(pullRequestService: PullRequestService): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.listPullRequests(req.repo!));
    } catch (err) {
      next(err);
    }
  });

  router.post("/", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = createPrSchema.parse(req.body);
      const pr = await pullRequestService.createPullRequest(req.repo!, req.userId!, input);
      res.status(201).json(pr);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:number", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.getPullRequest(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:number/reviews", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.listReviews(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:number/files", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.listChangedFiles(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/reviews", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = createReviewSchema.parse(req.body);
      const review = await pullRequestService.createReview(
        req.repo!,
        Number(req.params.number),
        req.userId!,
        input,
      );
      res.status(201).json(review);
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/merge", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.mergePullRequest(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/close", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await pullRequestService.closePullRequest(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
