import { spawn } from "node:child_process";
import { ManagedDatabaseModel, DeploymentEnvironmentVariableModel, decryptSecret, encryptSecret } from "@codeorbit/shared";

export interface ManagedDatabaseJobData {
  id: string;
  projectId: string;
  repositoryId: string;
  environment: "development" | "preview" | "production";
  name: string;
  engine: "postgres";
  status: "queued" | "running" | "failed" | "stopped";
  databaseName: string;
  username: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  containerId?: string;
}

function run(command: string, args: string[], timeoutMs = 60000): Promise<{ exitCode: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: process.env, detached: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      if (child.pid) {
        try { process.kill(-child.pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
      }
    }, timeoutMs);
    child.stdout?.on("data", (chunk: Buffer) => { stdout += chunk.toString("utf8"); });
    child.stderr?.on("data", (chunk: Buffer) => { stderr += chunk.toString("utf8"); });
    child.on("error", (err) => { clearTimeout(timer); reject(err); });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ exitCode: exitCode ?? 1, stdout, stderr });
    });
  });
}

export async function processManagedDatabaseJob(job: ManagedDatabaseJobData): Promise<void> {
  if (job.status === "stopped") {
    if (job.containerId) await run("docker", ["rm", "-f", job.containerId], 10000).catch(() => undefined);
    await ManagedDatabaseModel.findByIdAndUpdate(job.id, { status: "stopped", containerId: undefined });
    return;
  }

  const key = process.env.SECRET_ENCRYPTION_KEY;
  if (!key) throw new Error("SECRET_ENCRYPTION_KEY is required.");
  const password = decryptSecret(job.ciphertext, job.iv, job.authTag, key);
  const containerName = `codeorbit-db-${job.id.toLowerCase()}`;

  const created = await run("docker", [
    "run", "-d",
    "--name", containerName,
    "--memory=512m",
    "--cpus=1",
    "--pids-limit=128",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges:true",
    "-p", "127.0.0.1::5432",
    "-e", `POSTGRES_DB=${job.databaseName}`,
    "-e", `POSTGRES_USER=${job.username}`,
    "-e", `POSTGRES_PASSWORD=${password}`,
    "postgres:16-alpine",
  ], 120000);
  if (created.exitCode !== 0) {
    await ManagedDatabaseModel.findByIdAndUpdate(job.id, { status: "failed" });
    throw new Error(created.stderr || "Failed to start PostgreSQL container.");
  }

  const containerId = created.stdout.trim();
  const portResult = await run("docker", ["port", containerId, "5432/tcp"], 10000);
  const match = portResult.stdout.match(/127\.0\.0\.1:(\d+)/);
  if (!match) {
    await run("docker", ["rm", "-f", containerId], 10000).catch(() => undefined);
    await ManagedDatabaseModel.findByIdAndUpdate(job.id, { status: "failed" });
    throw new Error("PostgreSQL port allocation failed.");
  }

  await ManagedDatabaseModel.findByIdAndUpdate(job.id, {
    status: "running",
    host: "127.0.0.1",
    port: Number(match[1]),
    containerId,
  });

  const connectionString = `postgresql://${job.username}:${encodeURIComponent(password)}@127.0.0.1:${match[1]}/${job.databaseName}`;
  const encryptedConnection = encryptSecret(connectionString, key);
  await DeploymentEnvironmentVariableModel.findOneAndUpdate(
    { projectId: job.projectId, environment: job.environment, key: "DATABASE_URL" },
    {
      projectId: job.projectId,
      environment: job.environment,
      key: "DATABASE_URL",
      ciphertext: encryptedConnection.ciphertext,
      iv: encryptedConnection.iv,
      authTag: encryptedConnection.tag,
    },
    { upsert: true, new: true },
  );
}
