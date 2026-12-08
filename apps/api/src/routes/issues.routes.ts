import { Router } from "express";
import { z } from "zod";
import type { IssueService } from "../services/issueService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

const createIssueSchema = z.object({ title: z.string(), body: z.string().optional() });
const createCommentSchema = z.object({ body: z.string().trim().min(1).max(10_000) }).strict();

export function createIssuesRouter(issueService: IssueService): Router {
  const router = Router({ mergeParams: true });

  router.get("/", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await issueService.listIssues(req.repo!));
    } catch (err) {
      next(err);
    }
  });

  router.post("/", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = createIssueSchema.parse(req.body);
      const issue = await issueService.createIssue(req.repo!, req.userId!, input);
      res.status(201).json(issue);
    } catch (err) {
      next(err);
    }
  });

  router.get("/:number", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await issueService.getIssue(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.get("/:number/comments", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await issueService.listComments(req.repo!, Number(req.params.number)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/comments", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = createCommentSchema.parse(req.body);
      const comment = await issueService.createComment(
        req.repo!,
        Number(req.params.number),
        req.userId!,
        input.body,
      );
      res.status(201).json(comment);
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/close", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await issueService.setState(req.repo!, Number(req.params.number), "closed"));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:number/reopen", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await issueService.setState(req.repo!, Number(req.params.number), "open"));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
