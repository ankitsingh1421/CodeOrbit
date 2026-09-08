/**
 * @codeorbit/logger
 *
 * Structured logging used by the API, worker, and CLI. Later phases will
 * implement request-scoped loggers (request ID, user ID, repository ID,
 * operation, duration) and guarantee secrets/passwords/tokens are never
 * logged (see docs/architecture.md, section on Logging).
 */

export const CODEORBIT_LOGGER_VERSION = "0.1.0";
