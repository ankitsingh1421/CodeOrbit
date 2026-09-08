import type { Request, Response, NextFunction } from "express";
import type { AuthService } from "../services/authService.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  username?: string;
}

/** Verifies the Bearer access token and attaches userId/username to the
 * request. Used on every route that requires a logged-in user. */
export function authenticate(authService: AuthService) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ success: false, error: { code: "UNAUTHENTICATED", message: "Missing access token." } });
      return;
    }
    try {
      const payload = authService.verifyAccessToken(header.slice("Bearer ".length));
      req.userId = payload.sub;
      req.username = payload.username;
      next();
    } catch {
      res.status(401).json({ success: false, error: { code: "INVALID_TOKEN", message: "Invalid or expired access token." } });
    }
  };
}

/** Like authenticate(), but never rejects — attaches userId if a valid
 * token is present, otherwise proceeds anonymously. Used on routes that
 * serve public data but need to know "is this a logged-in user" (e.g. to
 * decide whether a private repo is visible). */
export function optionalAuthenticate(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      try {
        const payload = authService.verifyAccessToken(header.slice("Bearer ".length));
        req.userId = payload.sub;
        req.username = payload.username;
      } catch {
        // ignore invalid token on an optional-auth route
      }
    }
    next();
  };
}
