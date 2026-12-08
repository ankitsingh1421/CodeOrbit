import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import type { Env } from "./config/env.js";
import type { Stores } from "./repositories/interfaces.js";
import { createAuthService } from "./services/authService.js";
import { createRepoService } from "./services/repoService.js";
import { createDeploymentService, type EnqueueDeploymentFn } from "./services/deploymentService.js";
import { createManagedDatabaseService, type EnqueueDatabaseFn } from "./services/managedDatabaseService.js";
import { createMonitoringRouter } from "./routes/monitoring.routes.js";
import { createAiRouter } from "./routes/ai.routes.js";
import { createIssueService } from "./services/issueService.js";
import { createPullRequestService } from "./services/pullRequestService.js";
import { createAccountService } from "./services/accountService.js";
import { createWorkspaceService } from "./services/workspaceService.js";
import { createPipelineService, type EnqueueFn } from "./services/pipelineService.js";
import { applySecurity, generalRateLimit } from "./middleware/security.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { authenticate } from "./middleware/authenticate.js";
import { createReposRouter } from "./routes/repos.routes.js";
import { createUsersRouter } from "./routes/users.routes.js";

export interface AppDependencies {
  env: Env;
  stores: Stores;
  enqueuePipeline?: EnqueueFn;
  enqueueDeployment?: EnqueueDeploymentFn;
  enqueueDatabase?: EnqueueDatabaseFn;
}

/**
 * Application factory — assembles services from injected stores/env and
 * wires the Express app. Production (server.ts) calls this with
 * Mongo-backed stores + a real BullMQ enqueue function; tests
 * (src/__tests__) call it with in-memory stores + a no-op enqueue, getting
 * the EXACT same route/service/middleware code under test.
 */
export function createApp(deps: AppDependencies): Express {
  const { env, stores } = deps;
  const enqueuePipeline: EnqueueFn = deps.enqueuePipeline ?? (() => undefined);

  const authService = createAuthService(stores, env);
  const repoService = createRepoService(stores, env);
  const issueService = createIssueService(stores);
  const accountService = createAccountService(stores);
  const workspaceService = createWorkspaceService(stores);
  const pipelineService = createPipelineService(stores, enqueuePipeline);
  const deploymentService = createDeploymentService(stores, deps.enqueueDeployment);
  deploymentService.configureSecretEncryption(env.secretEncryptionKey);
  const managedDatabaseService = createManagedDatabaseService(stores, deps.enqueueDatabase);
  managedDatabaseService.configureSecretEncryption(env.secretEncryptionKey);
  const pullRequestService = createPullRequestService(stores, repoService, async (repo, sourceBranch, sourceHash) => {
    const project = await stores.deploymentProjects.findByRepositoryAndName(repo.id, repo.name);
    if (!project) return null;
    const created = await deploymentService.createDeployment(repo, {
      projectName: project.name,
      commitHash: sourceHash,
      branch: sourceBranch,
      environment: "preview",
      config: { ...project.config, environment: "preview" },
    });
    return created.deployment.id;
  });

  const app = express();
  applySecurity(app, env);
  app.use(express.json({ limit: "2mb" })); // request size limit (spec section 33)
  app.use(cookieParser());
  app.use(generalRateLimit);

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/api/auth", createAuthRouter(authService));
  app.use("/api/users", createUsersRouter(authService, accountService, workspaceService));
  app.use("/api/monitoring", authenticate(authService), createMonitoringRouter(stores));
  app.use("/api/ai", authenticate(authService), createAiRouter());
  app.use(
    "/api/repos",
    createReposRouter({
      authService,
      repoService,
      issueService,
      pullRequestService,
      pipelineService,
      deploymentService,
      managedDatabaseService,
    }),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
