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
  secretEncryptionKey: string;
}

export function loadEnv(): Env {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  if (nodeEnv === "production") {
    for (const name of ["MONGODB_URI", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "SECRET_ENCRYPTION_KEY"]) {
      if (!process.env[name]?.trim()) throw new Error(`Missing required environment variable: ${name}`);
    }
  }
  const fallbackSecretKey = Buffer.alloc(32, 1).toString("base64");
  return {
    nodeEnv,
    port: Number(process.env.API_PORT ?? process.env.PORT ?? 4000),
    mongodbUri: process.env.MONGODB_URI ?? "mongodb://localhost:27017/codeorbit",
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? "development-only-access-secret",
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? "development-only-refresh-secret",
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
    jwtRefreshExpiresInDays: Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS ?? 7),
    storageRoot: process.env.CODEORBIT_STORAGE_ROOT ?? "./storage",
    corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
    secretEncryptionKey: process.env.SECRET_ENCRYPTION_KEY ?? fallbackSecretKey,
  };
}
