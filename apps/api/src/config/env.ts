/**
 * Centralized environment configuration — the ONLY place in the API that
 * reads `process.env` directly. Every other module imports `env` from
 * here. This makes secrets handling auditable (grep this one file to see
 * every environment variable the API depends on) and makes it trivial to
 * override values in tests without touching real env vars.
 */
export interface Env {
  nodeEnv: string;
  port: number;
  mongodbUri: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresInDays: number;
  storageRoot: string;
  corsOrigin: string;
}

export function loadEnv(): Env {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    port: Number(process.env.API_PORT ?? 4000),
    mongodbUri: process.env.MONGODB_URI ?? "mongodb+srv://ankitsingh75107_db_user:singh7676@codeorbit.fqsbc1w.mongodb.net/?appName=CodeOrbit",
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? "dev-insecure-access-secret",
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? "dev-insecure-refresh-secret",
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
    jwtRefreshExpiresInDays: Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 7),
    storageRoot: process.env.CODEORBIT_STORAGE_ROOT ?? "./storage",
    corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  };
}
