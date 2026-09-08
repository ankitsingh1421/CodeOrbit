import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "./authenticate.js";
import type { RepoService } from "../services/repoService.js";
import type { RepoRole } from "../repositories/interfaces.js";
import type { RepositoryRecord } from "../repositories/interfaces.js";

export interface RepoScopedRequest extends AuthenticatedRequest {
  repo?: RepositoryRecord;
}

/**
 * `repositoryAccess` middleware (spec section 17): resolves :owner/:repo
 * from the URL, checks the requester has at least `required` role, and
 * attaches the resolved repo to `req.repo` so route handlers never touch
 * stores.repositories directly. A private repo the user can't see 404s
 * (not 403) — same reasoning GitHub uses: leaking "this private repo
 * exists" via a 403 vs. 404 is itself an information disclosure.
 */
export function repositoryAccess(repoService: RepoService, required: RepoRole) {
  return async (req: RepoScopedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { owner, repo: repoName } = req.params as { owner: string; repo: string };
      const repo = await repoService.getRepository(owner, repoName);
      const allowed = await repoService.checkAccess(repo, req.userId ?? null, required, req.username ?? null);
      if (!allowed) {
        res.status(404).json({
          success: false,
          error: { code: "REPOSITORY_NOT_FOUND", message: "Repository not found." },
        });
        return;
      }
      req.repo = repo;
      next();
    } catch (err) {
      const status = (err as { status?: number }).status ?? 404;
      res.status(status).json({
        success: false,
        error: { code: "REPOSITORY_NOT_FOUND", message: "Repository not found." },
      });
    }
  };
}
