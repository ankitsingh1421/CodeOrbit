import { Router } from "express";
import { z } from "zod";
import {
  listBranches,
  readBranchRef,
  readCommit,
  log,
  readTree,
  flattenTree,
  readBlob,
} from "@codeorbit/git-engine";
import type { RepoService } from "../services/repoService.js";
import { authenticate, optionalAuthenticate, requireScopes, type AuthenticatedRequest } from "../middleware/authenticate.js";
import { repositoryAccess, type RepoScopedRequest } from "../middleware/repositoryAccess.js";
import type { AuthService } from "../services/authService.js";
import type { IssueService } from "../services/issueService.js";
import type { PullRequestService } from "../services/pullRequestService.js";
import type { PipelineService } from "../services/pipelineService.js";
import { createIssuesRouter } from "./issues.routes.js";
import { createPullsRouter } from "./pulls.routes.js";
import { createPipelinesRouter } from "./pipelines.routes.js";
import { createOrbitRouter } from "./orbit.routes.js";
import { createDeploymentsRouter } from "./deployments.routes.js";
import type { DeploymentService } from "../services/deploymentService.js";
import { createDatabasesRouter } from "./databases.routes.js";
import type { ManagedDatabaseService } from "../services/managedDatabaseService.js";
import { createGitTransferService } from "../services/gitTransferService.js";

const createRepoSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  visibility: z.enum(["public", "private"]).optional(),
});

export function createReposRouter(deps: {
  authService: AuthService;
  repoService: RepoService;
  issueService: IssueService;
  pullRequestService: PullRequestService;
  pipelineService: PipelineService;
  deploymentService: DeploymentService;
  managedDatabaseService: ManagedDatabaseService;
}): Router {
  const { authService, repoService, issueService, pullRequestService, pipelineService, deploymentService, managedDatabaseService } = deps;
  const router = Router();
  const transferService = createGitTransferService();

  // Personal access tokens must carry repository permission for repository APIs.
  // Ordinary browser access tokens have no PAT scopes and continue as before.
  router.use(optionalAuthenticate(authService), requireScopes("repo"));

  router.post("/", authenticate(authService), async (req: AuthenticatedRequest, res, next) => {
    try {
      const input = createRepoSchema.parse(req.body);
      const repo = await repoService.createRepository(req.username!, req.userId!, input);
      res.status(201).json(repo);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    "/:owner",
    optionalAuthenticate(authService),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const repos = await repoService.listRepositories(req.params.owner as string, req.userId ?? null);
        res.json(repos);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:owner/:repo",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    (req: RepoScopedRequest, res) => {
      res.json(req.repo);
    },
  );

  router.delete(
    "/:owner/:repo",
    authenticate(authService),
    repositoryAccess(repoService, "owner"),
    async (req: RepoScopedRequest, res, next) => {
      try {
        await repoService.deleteRepository(req.repo!);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:owner/:repo/branches",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    async (req: RepoScopedRequest, res, next) => {
      try {
        const paths = repoService.engineRepoPaths(req.repo!);
        const names = await listBranches(paths.codeorbitDir);
        const branches = await Promise.all(
          names.map(async (name) => ({ name, hash: await readBranchRef(paths.codeorbitDir, name) })),
        );
        res.json(branches);
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:owner/:repo/commits",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    async (req: RepoScopedRequest, res, next) => {
      try {
        const paths = repoService.engineRepoPaths(req.repo!);
        const branch = (req.query.branch as string) || req.repo!.defaultBranch;
        const startHash = await readBranchRef(paths.codeorbitDir, branch);
        if (!startHash) {
          res.json([]);
          return;
        }
        const entries = await log(paths, startHash);
        res.json(entries.map((e) => ({ hash: e.hash, ...e.data })));
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:owner/:repo/tree/:branch",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    async (req: RepoScopedRequest, res, next) => {
      try {
        const paths = repoService.engineRepoPaths(req.repo!);
        const commitHash = await readBranchRef(paths.codeorbitDir, (req.params.branch as string));
        if (!commitHash) {
          res.json({ entries: [] });
          return;
        }
        const commit = await readCommit(paths.objectsDir, commitHash);
        const subPath = (req.query.path as string) || "";

        let treeHash = commit.tree;
        if (subPath) {
          for (const segment of subPath.split("/").filter(Boolean)) {
            const entry = (await readTree(paths.objectsDir, treeHash)).find(
              (candidate) => candidate.name === segment && candidate.type === "tree",
            );
            if (!entry) {
              res
                .status(404)
                .json({ success: false, error: { code: "PATH_NOT_FOUND", message: "Path not found" } });
              return;
            }
            treeHash = entry.hash;
          }
        }

        const entries = await readTree(paths.objectsDir, treeHash);
        res.json({ commitHash, entries });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get(
    "/:owner/:repo/blob/:branch/*",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    async (req: RepoScopedRequest, res, next) => {
      try {
        const paths = repoService.engineRepoPaths(req.repo!);
        const commitHash = await readBranchRef(paths.codeorbitDir, (req.params.branch as string));
        if (!commitHash) {
          res.status(404).json({ success: false, error: { code: "FILE_NOT_FOUND", message: "No commits yet" } });
          return;
        }
        const commit = await readCommit(paths.objectsDir, commitHash);
        const flat = await flattenTree(paths.objectsDir, commit.tree);
        const filePath = (req.params as unknown as { 0: string })[0];
        const hash = flat.get(filePath);
        if (!hash) {
          res.status(404).json({ success: false, error: { code: "FILE_NOT_FOUND", message: "File not found" } });
          return;
        }
        const content = await readBlob(paths.objectsDir, hash);
        res.json({ path: filePath, hash, content: content.toString("utf8") });
      } catch (err) {
        next(err);
      }
    },
  );

  // Sub-resources, all requiring the repo to already be resolved onto
  // req.repo by repositoryAccess before reaching the nested router.
  router.use(
    "/:owner/:repo/issues",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    (req: RepoScopedRequest, res, next) => {
      // Creating/closing issues requires a logged-in user even though
      // reading them only requires repo read access.
      if (req.method !== "GET" && !req.userId) {
        res.status(401).json({ success: false, error: { code: "UNAUTHENTICATED", message: "Login required." } });
        return;
      }
      next();
    },
    createIssuesRouter(issueService),
  );

  router.use(
    "/:owner/:repo/pulls",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    (req: RepoScopedRequest, res, next) => {
      if (req.method !== "GET" && !req.userId) {
        res.status(401).json({ success: false, error: { code: "UNAUTHENTICATED", message: "Login required." } });
        return;
      }
      next();
    },
    createPullsRouter(pullRequestService),
  );

  router.use(
    "/:owner/:repo/actions",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    createPipelinesRouter(pipelineService),
  );

  router.use(
    "/:owner/:repo/orbit",
    optionalAuthenticate(authService),
    repositoryAccess(repoService, "read"),
    createOrbitRouter(transferService, repoService, pipelineService),
  );

  router.use(
    "/:owner/:repo/deployments",
    authenticate(authService),
    repositoryAccess(repoService, "write"),
    createDeploymentsRouter(deploymentService),
  );

  router.use(
    "/:owner/:repo/databases",
    authenticate(authService),
    repositoryAccess(repoService, "write"),
    createDatabasesRouter(managedDatabaseService),
  );

  return router;
}
