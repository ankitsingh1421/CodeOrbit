import type { Request, Response, NextFunction } from "express";
import type { AccessTokenScope } from "../repositories/interfaces.js";
import { AuthError, type AuthService } from "../services/authService.js";

export interface AuthenticatedRequest extends Request {
  userId?: string;
  username?: string;
  authScopes?: AccessTokenScope[] | null;
}

/** Verifies the Bearer access token and attaches userId/username to the
 * request. Used on every route that requires a logged-in user. */
export function authenticate(authService: AuthService) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      res.status(401).json({ success: false, error: { code: "UNAUTHENTICATED", message: "Missing access token." } });
      return;
    }
    try {
      const credential = await authService.verifyBearerToken(header.slice("Bearer ".length));
      req.userId = credential.payload.sub;
      req.username = credential.payload.username;
      req.authScopes = credential.scopes;
      next();
    } catch (error) {
      if (!(error instanceof AuthError)) {
        next(error);
        return;
      }
      res.status(error.status).json({
        success: false,
        error: { code: error.code, message: error.message },
      });
    }
  };
}

/** Like authenticate(), but never rejects — attaches userId if a valid
 * token is present, otherwise proceeds anonymously. Used on routes that
 * serve public data but need to know "is this a logged-in user" (e.g. to
 * decide whether a private repo is visible). */
export function optionalAuthenticate(authService: AuthService) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      try {
        const credential = await authService.verifyBearerToken(header.slice("Bearer ".length));
        req.userId = credential.payload.sub;
        req.username = credential.payload.username;
        req.authScopes = credential.scopes;
      } catch (error) {
        if (!(error instanceof AuthError)) {
          next(error);
          return;
        }
        // ignore invalid token on an optional-auth route
      }
    }
    next();
  };
}

export function requireScopes(...allowedScopes: AccessTokenScope[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (req.authScopes === undefined || req.authScopes === null) {
      next();
      return;
    }
    if (allowedScopes.some((scope) => req.authScopes?.includes(scope))) {
      next();
      return;
    }
    res.status(403).json({
      success: false,
      error: { code: "INSUFFICIENT_SCOPE", message: "This token does not have the required permission." },
    });
  };
}
