import type { Request, Response, NextFunction } from "express";

/**
 * Central error handler — the ONLY place that turns a thrown error into an
 * HTTP response. Route handlers just `throw` (or reject) a typed error
 * (AuthError, RepoError, ...) and this converts it to the structured JSON
 * shape from the spec:
 *
 *   { "success": false, "error": { "code": "...", "message": "..." } }
 *
 * Never leaks stack traces or internal details to the client; unexpected
 * (non-typed) errors are logged server-side and returned as a generic 500.
 */
interface HttpError extends Error {
  status?: number;
  code?: string;
}

export function errorHandler(
  err: HttpError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  const status = err.status ?? 500;
  const code = err.code ?? "INTERNAL_ERROR";

  if (status >= 500) {
    // Structured server-side log — never includes request bodies (which
    // could contain passwords) or the error's raw stack in the response.
    console.error(JSON.stringify({ level: "error", path: req.path, method: req.method, message: err.message }));
  }

  res.status(status).json({
    success: false,
    error: { code, message: status >= 500 ? "Internal server error" : err.message },
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: `No route: ${req.method} ${req.path}` },
  });
}
