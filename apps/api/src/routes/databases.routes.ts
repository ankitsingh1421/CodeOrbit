import { Router } from "express";
import { z } from "zod";
import type { ManagedDatabaseService } from "../services/managedDatabaseService.js";
import type { RepoScopedRequest } from "../middleware/repositoryAccess.js";

export function createDatabasesRouter(service: ManagedDatabaseService): Router {
  const router = Router({ mergeParams: true });
  function publicDatabase(database: Record<string, unknown>) {
    const { ciphertext, iv, authTag, ...safe } = database;
    void ciphertext;
    void iv;
    void authTag;
    return safe;
  }

  router.get("/", async (req: RepoScopedRequest, res, next) => {
    try {
      const databases = await service.listDatabases(req.repo!);
      res.json(databases.map((database) => publicDatabase(database as unknown as Record<string, unknown>)));
    } catch (err) {
      next(err);
    }
  });

  router.post("/:projectName", async (req: RepoScopedRequest, res, next) => {
    try {
      const input = z.object({
        name: z.string().trim().min(3).max(63),
        environment: z.enum(["development", "preview", "production"]).default("production"),
      }).parse(req.body);
      const database = await service.createDatabase(req.repo!, req.params.projectName as string, input);
      res.status(201).json(publicDatabase(database as unknown as Record<string, unknown>));
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid database request." } });
        return;
      }
      next(err);
    }
  });

  router.get("/:databaseId", async (req: RepoScopedRequest, res, next) => {
    try {
      const database = await service.getDatabase(req.repo!, req.params.databaseId as string);
      res.json(publicDatabase(database as unknown as Record<string, unknown>));
    } catch (err) {
      next(err);
    }
  });

  router.delete("/:databaseId", async (req: RepoScopedRequest, res, next) => {
    try {
      await service.deleteDatabase(req.repo!, req.params.databaseId as string);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  });

  return router;
}
