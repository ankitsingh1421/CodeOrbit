import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import type { Express } from "express";
import type { Env } from "../config/env.js";

/**
 * Applies the baseline security middleware stack (spec section 33):
 * Helmet (secure headers), CORS restricted to the configured web origin,
 * a request-size limit (handled by express.json({limit}) in app.ts), and
 * rate limiting split into a strict tier for auth endpoints (brute-force
 * protection) and a looser general tier for everything else.
 */
export function applySecurity(app: Express, env: Env): void {
  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    }),
  );
  app.set("trust proxy", 1);
}

export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
});

/** Tighter limit on auth endpoints specifically — brute-force login
 * protection without throttling normal repo/API browsing. */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
});
