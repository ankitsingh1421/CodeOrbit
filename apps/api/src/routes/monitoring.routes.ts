import { Router } from "express";
import type { Stores } from "../repositories/interfaces.js";
import type { AuthenticatedRequest } from "../middleware/authenticate.js";
import {
  DeploymentHealthModel,
  DeploymentMetricModel,
  DeploymentLogModel,
  DeploymentModel,
} from "@codeorbit/shared";

export function createMonitoringRouter(stores: Stores): Router {
  const router = Router();
  async function authorize(req: AuthenticatedRequest, deploymentId: string): Promise<boolean> {
    const deployment = await DeploymentModel.findById(deploymentId);
    if (!deployment) return false;
    const role = await stores.memberships.getRole(deployment.repositoryId.toString(), req.userId ?? "");
    return role !== null;
  }

  router.get("/deployments/:deploymentId/health", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!(await authorize(req, req.params.deploymentId as string))) {
        res.status(404).json({ success: false, error: { code: "DEPLOYMENT_NOT_FOUND", message: "Deployment not found." } });
        return;
      }
      const records = await DeploymentHealthModel.find({ deploymentId: req.params.deploymentId })
        .sort({ checkedAt: -1 })
        .limit(100);
      res.json(records.map((record) => ({
        healthy: record.healthy,
        statusCode: record.statusCode,
        checkedAt: record.checkedAt,
      })));
    } catch (err) {
      next(err);
    }
  });

  router.get("/deployments/:deploymentId/metrics", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!(await authorize(req, req.params.deploymentId as string))) {
        res.status(404).json({ success: false, error: { code: "DEPLOYMENT_NOT_FOUND", message: "Deployment not found." } });
        return;
      }
      const records = await DeploymentMetricModel.find({ deploymentId: req.params.deploymentId })
        .sort({ collectedAt: -1 })
        .limit(100);
      res.json(records.map((record) => ({
        cpuPercent: record.cpuPercent ?? null,
        memoryBytes: record.memoryBytes ?? null,
        memoryLimitBytes: record.memoryLimitBytes ?? null,
        restartCount: record.restartCount ?? null,
        collectedAt: record.collectedAt,
      })));
    } catch (err) {
      next(err);
    }
  });

  router.get("/deployments/:deploymentId/logs", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!(await authorize(req, req.params.deploymentId as string))) {
        res.status(404).json({ success: false, error: { code: "DEPLOYMENT_NOT_FOUND", message: "Deployment not found." } });
        return;
      }
      const limit = Math.min(Number(req.query.limit ?? 500), 500);
      const records = await DeploymentLogModel.find({ deploymentId: req.params.deploymentId })
        .sort({ createdAt: -1 })
        .limit(limit);
      res.json(records.reverse().map((record) => ({
        stream: record.stream,
        content: record.content,
        createdAt: record.createdAt,
      })));
    } catch (err) {
      next(err);
    }
  });

  router.get("/deployments/:deploymentId/status", async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!(await authorize(req, req.params.deploymentId as string))) {
        res.status(404).json({ success: false, error: { code: "DEPLOYMENT_NOT_FOUND", message: "Deployment not found." } });
        return;
      }
      const deployment = await DeploymentModel.findById(req.params.deploymentId);
      if (!deployment) {
        res.status(404).json({ success: false, error: { code: "DEPLOYMENT_NOT_FOUND", message: "Deployment not found." } });
        return;
      }
      res.json({
        id: deployment._id.toString(),
        status: deployment.status,
        liveUrl: deployment.liveUrl,
        runtimeContainerId: deployment.runtimeContainerId,
        startedAt: deployment.startedAt,
        finishedAt: deployment.finishedAt,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
