import { Router } from "express";
import { z } from "zod";
import type { AuthService } from "../services/authService.js";
import { authenticate, type AuthenticatedRequest } from "../middleware/authenticate.js";
import { authRateLimit } from "../middleware/security.js";

const registerSchema = z.object({
  username: z.string(),
  email: z.string(),
  password: z.string(),
});
const loginSchema = z.object({ login: z.string(), password: z.string() });
const refreshSchema = z.object({ refreshToken: z.string() });
const changePasswordSchema = z.object({ currentPassword: z.string(), newPassword: z.string() });

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();
  router.use(authRateLimit);

  router.post("/register", async (req, res, next) => {
    try {
      const input = registerSchema.parse(req.body);
      const { user, tokens } = await authService.register(input);
      res.status(201).json({ user, ...tokens });
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const input = loginSchema.parse(req.body);
      const { user, tokens } = await authService.login(input);
      res.status(200).json({ user, ...tokens });
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/refresh", async (req, res, next) => {
    try {
      const { refreshToken } = refreshSchema.parse(req.body);
      const tokens = await authService.refresh(refreshToken);
      res.status(200).json(tokens);
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post("/logout", authenticate(authService), async (req: AuthenticatedRequest, res, next) => {
    try {
      const { refreshToken } = refreshSchema.parse(req.body);
      await authService.logout(req.userId!, refreshToken);
      res.status(204).send();
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.get("/me", authenticate(authService), async (req: AuthenticatedRequest, res, next) => {
    try {
      // authService doesn't expose a direct getUser(); routes stay thin by
      // reusing verifyAccessToken's payload (already validated identity).
      res.status(200).json({ id: req.userId, username: req.username });
    } catch (err) {
      next(toHttpError(err));
    }
  });

  router.post(
    "/change-password",
    authenticate(authService),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const input = changePasswordSchema.parse(req.body);
        await authService.changePassword(req.userId!, input.currentPassword, input.newPassword);
        res.status(204).send();
      } catch (err) {
        next(toHttpError(err));
      }
    },
  );

  return router;
}

function toHttpError(err: unknown): Error & { status?: number; code?: string } {
  if (err instanceof z.ZodError) {
    const e = new Error("Invalid request body: " + err.issues.map((i) => i.message).join(", "));
    return Object.assign(e, { status: 400, code: "VALIDATION_ERROR" });
  }
  return err as Error & { status?: number; code?: string };
}
