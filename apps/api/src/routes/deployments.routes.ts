import { Router } from "express";
import { z } from "zod";
import type { DeploymentService } from "../services/deploymentService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

const configSchema = z.object({
  framework: z.enum(["nextjs", "react", "node", "static", "docker", "python", "vue", "angular", "unknown"]),
  rootDirectory: z.string().min(1).default("."),
  installCommand: z.string(),
  buildCommand: z.string(),
  startCommand: z.string(),
  outputDirectory: z.string().min(1),
  nodeVersion: z.string().min(1).max(32),
  environment: z.enum(["development", "preview", "production"]),
});

const createDeploymentSchema = z.object({
  projectName: z.string().trim().min(1).max(100),
  commitHash: z.string().regex(/^[a-fA-F0-9]{64}$/),
  branch: z.string().trim().min(1).max(255),
  environment: z.enum(["development", "preview", "production"]),
  config: configSchema,
});

function toHttpError(err: unknown): Error & { status?: number; code?: string } {
  if (err instanceof z.ZodError) {
    const e = new Error("Invalid request body: " + err.issues.map((issue) => issue.message).join(", "));
    return Object.assign(e, { status: 400, code: "VALIDATION_ERROR" });
  }
  return err as Error & { status?: number; code?: string };
}

export function createDeploymentsRouter(deploymentService: DeploymentService): Router {
  const router = Router({ mergeParams: true });

  router.post("/:deploymentId/rollback", async (req: RepoScopedRequest, res, next) => {
    try {
      res.status(201).json(await deploymentService.rollbackDeployment(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/:deploymentId/cancel", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.cancelDeployment(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/:deploymentId/restart", async (req: RepoScopedRequest, res, next) => {
    try {
      res.status(201).json(await deploymentService.restartDeployment(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/projects/:projectName/domains", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.listDomains(req.repo!, req.params.projectName as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/projects/:projectName/domains", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = z.object({ domain: z.string().trim().min(1).max(253) }).parse(req.body);
      res.status(201).json(await deploymentService.addDomain(req.repo!, req.params.projectName as string, input.domain));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/projects/:projectName/domains/:domainId/verify", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.verifyDomain(
        req.repo!,
        req.params.projectName as string,
        req.params.domainId as string,
      ));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.delete("/projects/:projectName/domains/:domainId", async (req: RepoScopedRequest, res, next) => {
    try {
      await deploymentService.removeDomain(
        req.repo!,
        req.params.projectName as string,
        req.params.domainId as string,
      );
      res.status(204).send();
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/:deploymentId/logs", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.listLogs(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/:deploymentId/artifacts", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.listArtifacts(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/projects/:projectName/env/:environment", async (req: RepoScopedRequest, res, next) => {
    try {
      const environment = req.params.environment as "development" | "preview" | "production";
      if (!["development", "preview", "production"].includes(environment)) {
        res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid environment." } });
        return;
      }
      res.json(await deploymentService.listEnvironmentVariables(
        req.repo!,
        req.params.projectName as string,
        environment,
      ));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.put("/projects/:projectName/env/:environment/:key", async (req: RepoScopedRequest, res, next) => {
    try {
      const valueSchema = z.object({ value: z.string().max(16384) });
      const { value } = valueSchema.parse(req.body);
      const environment = req.params.environment as "development" | "preview" | "production";
      await deploymentService.setEnvironmentVariable(
        req.repo!,
        req.params.projectName as string,
        environment,
        req.params.key as string,
        value,
      );
      res.json({ key: (req.params.key as string).toUpperCase(), updated: true });
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.delete("/projects/:projectName/env/:environment/:key", async (req: RepoScopedRequest, res, next) => {
    try {
      const environment = req.params.environment as "development" | "preview" | "production";
      await deploymentService.removeEnvironmentVariable(
        req.repo!,
        req.params.projectName as string,
        environment,
        req.params.key as string,
      );
      res.status(204).send();
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.listDeployments(req.repo!));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/:deploymentId", async (req: RepoScopedRequest, res, next) => {
    try {
      res.json(await deploymentService.getDeployment(req.repo!, req.params.deploymentId as string));
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = createDeploymentSchema.parse(req.body);
      const result = await deploymentService.createDeployment(req.repo!, {
        ...input,
        commitHash: input.commitHash.toLowerCase(),
      });
      res.status(201).json(result);
    } catch (err) {
      next(toHttpError(err));
    }
  });

  return router;
}
