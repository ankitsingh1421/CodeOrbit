import "./loadRootEnv.js";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile, access, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  DeploymentModel,
  DeploymentEnvironmentVariableModel,
  DeploymentLogModel,
  DeploymentArtifactModel,
  DeploymentHealthModel,
  DeploymentMetricModel,
  decryptSecret,
} from "@codeorbit/shared";
import { materializeCommitSnapshot } from "./snapshot.js";

export interface DeploymentJobData {
  deploymentId: string;
  projectId: string;
  repositoryId: string;
  storagePath: string;
  commitHash: string;
  branch: string;
  environment: "development" | "preview" | "production";
  config: {
    framework: "nextjs" | "react" | "node" | "static" | "docker" | "python" | "vue" | "angular" | "unknown";
    rootDirectory: string;
    installCommand: string;
    buildCommand: string;
    startCommand: string;
    outputDirectory: string;
    nodeVersion: string;
    environment: "development" | "preview" | "production";
  };
  idempotencyKey: string;
}

interface CommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const DEPLOYMENT_BUILD_TIMEOUT_MS = Number(process.env.DEPLOYMENT_TIMEOUT_MS ?? 900000);
const DEPLOYMENT_HEALTH_TIMEOUT_MS = Number(process.env.HEALTH_CHECK_TIMEOUT_MS ?? 60000);

function runCommand(
  command: string,
  args: string[],
  timeoutMs: number,
  cwd?: string,
): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: process.env,
      detached: true,
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        child.kill("SIGKILL");
      }
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({ exitCode: exitCode ?? 1, stdout, stderr });
    });
  });
}

async function appendLog(
  deploymentId: string,
  stream: "stdout" | "stderr" | "system",
  content: string,
): Promise<void> {
  if (!content.trim()) return;
  await DeploymentLogModel.create({ deploymentId, stream, content });
}

async function loadEnvironment(
  projectId: string,
  environment: DeploymentJobData["environment"],
): Promise<Record<string, string>> {
  const encryptionKey = process.env.SECRET_ENCRYPTION_KEY;
  if (!encryptionKey) throw new Error("SECRET_ENCRYPTION_KEY is required by the deployment worker.");

  const docs = await DeploymentEnvironmentVariableModel.find({ projectId, environment });
  const values: Record<string, string> = {};
  for (const doc of docs) {
    values[doc.key] = decryptSecret(doc.ciphertext, doc.iv, doc.authTag, encryptionKey);
  }
  return values;
}

export async function dockerAvailable(): Promise<boolean> {
  try {
    const result = await runCommand("docker", ["info", "--format", "{{json .ServerVersion}}"], 10000);
    return result.exitCode === 0;
  } catch {
    return false;
  }
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function resolveDeploymentRoot(workspaceDir: string, rootDirectory: string): string {
  if (path.isAbsolute(rootDirectory)) {
    throw new Error("Deployment root directory must be relative to the repository.");
  }
  const projectRoot = path.resolve(workspaceDir, rootDirectory || ".");
  const relativeRoot = path.relative(workspaceDir, projectRoot);
  if (relativeRoot === ".." || relativeRoot.startsWith(`..${path.sep}`) || path.isAbsolute(relativeRoot)) {
    throw new Error("Deployment root directory must stay inside the repository.");
  }
  return projectRoot;
}

async function detectPackageManager(workspaceDir: string): Promise<{ install: string }> {
  if (await exists(path.join(workspaceDir, "pnpm-lock.yaml"))) return { install: "corepack enable && pnpm install --frozen-lockfile" };
  if (await exists(path.join(workspaceDir, "yarn.lock"))) return { install: "corepack enable && yarn install --frozen-lockfile" };
  if (await exists(path.join(workspaceDir, "bun.lockb")) || await exists(path.join(workspaceDir, "bun.lock"))) {
    return { install: "npm install -g bun && bun install --frozen-lockfile" };
  }
  return { install: "npm ci" };
}

async function waitForHealth(url: string, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (response.status >= 200 && response.status < 400) return true;
    } catch {
      // Continue until the health deadline.
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
}

export async function processDeploymentJob(jobData: DeploymentJobData): Promise<void> {
  const { deploymentId, projectId, storagePath, commitHash, environment, config } = jobData;
  const existing = await DeploymentModel.findById(deploymentId);
  if (existing?.status === "cancelled") {
    if (existing.runtimeContainerId) {
      await runCommand("docker", ["rm", "-f", existing.runtimeContainerId], 10000).catch(() => undefined);
    }
    await appendLog(deploymentId, "system", "Deployment stopped and runtime container removed.");
    return;
  }
  const workspaceDir = await mkdtemp(path.join(tmpdir(), "codeorbit-deploy-"));
  let environmentDirectory: string | undefined;
  let containerId: string | undefined;

  await DeploymentModel.findByIdAndUpdate(deploymentId, {
    status: "building",
    startedAt: new Date(),
  });

  try {
    if (!(await dockerAvailable())) {
      throw new Error("Docker is unavailable. Deployment execution requires a Docker daemon.");
    }
    await materializeCommitSnapshot(storagePath, commitHash, workspaceDir);
    await appendLog(deploymentId, "system", `Materialized commit ${commitHash}.`);
    const projectRoot = resolveDeploymentRoot(workspaceDir, config.rootDirectory);
    if (!(await stat(projectRoot)).isDirectory()) {
      throw new Error(`Deployment root directory "${config.rootDirectory}" is not a directory.`);
    }

    const environmentValues = await loadEnvironment(projectId, environment);
    environmentDirectory = await mkdtemp(path.join(tmpdir(), "codeorbit-env-"));
    const envFile = path.join(environmentDirectory, "runtime.env");
    await writeFile(
      envFile,
      Object.entries(environmentValues)
        .map(([key, value]) => `${key}=${value.replace(/\r?\n/g, "")}\n`)
        .join(""),
      { mode: 0o600 },
    );

    let runtimeImage: string;
    if (config.framework === "docker") {
      runtimeImage = `codeorbit/deployment-${deploymentId.toLowerCase()}`;
      const build = await runCommand(
        "docker",
        [
          "build",
          "--tag",
          runtimeImage,
          "--file",
          path.join(projectRoot, "Dockerfile"),
          projectRoot,
        ],
        DEPLOYMENT_BUILD_TIMEOUT_MS,
        projectRoot,
      );
      if (build.stdout) await appendLog(deploymentId, "stdout", build.stdout);
      if (build.stderr) await appendLog(deploymentId, "stderr", build.stderr);
      if (build.exitCode !== 0) throw new Error("Docker image build failed.");
    } else {
      if (config.framework === "unknown") {
        throw new Error("Unknown framework; add framework configuration to .orbit/deploy.json.");
      }
      runtimeImage = `codeorbit/deployment-${deploymentId.toLowerCase()}`;
      let dockerfile = "";
      if (config.framework === "static") {
        dockerfile = [
          "FROM nginx:1.27-alpine",
          `COPY ${config.outputDirectory || "."}/ /usr/share/nginx/html/`,
          "RUN sed -i 's/listen       80;/listen       3000;/' /etc/nginx/conf.d/default.conf",
          "EXPOSE 3000",
        ].join("\n");
      } else if (config.framework === "react") {
        const pm = await detectPackageManager(projectRoot);
        const install = config.installCommand || pm.install;
        const build = config.buildCommand || "npm run build";
        dockerfile = [
          `FROM node:${config.nodeVersion || "22"}-alpine AS build`,
          "WORKDIR /app",
          "COPY . /app",
          `RUN ${[install, build].filter(Boolean).join(" && ")}`,
          "FROM nginx:1.27-alpine",
          `COPY --from=build /app/${config.outputDirectory || "dist"}/ /usr/share/nginx/html/`,
          "RUN sed -i 's/listen       80;/listen       3000;/' /etc/nginx/conf.d/default.conf",
          "EXPOSE 3000",
        ].join("\n");
      } else if (config.framework === "python") {
        let install = config.installCommand || "pip install -r requirements.txt";
        if (await exists(path.join(projectRoot, "pyproject.toml"))) install = config.installCommand || "pip install .";
        dockerfile = [
          "FROM python:3.12-slim",
          "WORKDIR /app",
          "COPY . /app",
          `RUN ${install}`,
          "USER 1000:1000",
          "EXPOSE 3000",
          `CMD [\"sh\",\"-lc\",${JSON.stringify(config.startCommand || "python app.py")}]`,
        ].join("\n");
      } else {
        const pm = await detectPackageManager(projectRoot);
        const install = config.installCommand || pm.install;
        const build = [config.buildCommand].filter(Boolean).join(" && ");
        const start = config.startCommand || "npm start";
        dockerfile = [
          `FROM node:${config.nodeVersion || "22"}-alpine AS build`,
          "WORKDIR /app",
          "COPY . /app",
          `RUN ${[install, build].filter(Boolean).join(" && ")}`,
          `FROM node:${config.nodeVersion || "22"}-alpine`,
          "WORKDIR /app",
          "COPY --from=build /app /app",
          "ENV NODE_ENV=production",
          "USER node",
          "EXPOSE 3000",
          `CMD [\"sh\",\"-lc\",${JSON.stringify(start)}]`,
        ].join("\n");
      }
      await writeFile(path.join(projectRoot, ".codeorbit.Dockerfile"), dockerfile, "utf8");
      const imageBuild = await runCommand(
        "docker",
        [
          "build",
          "--tag",
          runtimeImage,
          "--file",
          path.join(projectRoot, ".codeorbit.Dockerfile"),
          projectRoot,
        ],
        DEPLOYMENT_BUILD_TIMEOUT_MS,
        projectRoot,
      );
      if (imageBuild.stdout) await appendLog(deploymentId, "stdout", imageBuild.stdout);
      if (imageBuild.stderr) await appendLog(deploymentId, "stderr", imageBuild.stderr);
      if (imageBuild.exitCode !== 0) throw new Error("Application build failed.");
    }

    await DeploymentArtifactModel.create({
      deploymentId,
      name: "runtime-image",
      type: "image",
      reference: runtimeImage,
      sizeBytes: 0,
    });

    const runArgs = [
      "run",
      "-d",
      "--memory=512m",
      "--cpus=1",
      "--pids-limit=256",
      "-p",
      "127.0.0.1::3000",
      "--env-file",
      envFile,
    ];
    if (config.framework === "docker") {
      runArgs.push(runtimeImage);
    } else {
      runArgs.push(
        "--read-only",
        "--tmpfs",
        "/tmp:rw,noexec,nosuid,size=64m",
        "--tmpfs",
        "/var/cache/nginx:rw,noexec,nosuid,size=32m",
        "--tmpfs",
        "/run:rw,noexec,nosuid,size=16m",
        runtimeImage,
      );
    }

    const run = await runCommand("docker", runArgs, 60000, workspaceDir);
    if (run.exitCode !== 0) {
      throw new Error(`Runtime container failed to start: ${run.stderr.trim()}`);
    }
    containerId = run.stdout.trim();
    await DeploymentModel.findByIdAndUpdate(deploymentId, { runtimeContainerId: containerId });
    await appendLog(deploymentId, "system", `Started runtime container ${containerId}.`);

    const inspect = await runCommand(
      "docker",
      ["port", containerId, "3000/tcp"],
      10000,
    );
    if (inspect.exitCode !== 0) {
      throw new Error(`Could not resolve the runtime host port: ${inspect.stderr.trim()}`);
    }
    const portMatch = inspect.stdout.match(/(?:127\.0\.0\.1:)(\d+)/);
    if (!portMatch) throw new Error("Could not resolve the runtime health-check port.");
    const runtimeHost = process.env.CODEORBIT_RUNTIME_HOST ?? "127.0.0.1";
    const liveUrl = `http://${runtimeHost}:${portMatch[1]}`;

    const healthy = await waitForHealth(liveUrl, DEPLOYMENT_HEALTH_TIMEOUT_MS);
    await DeploymentHealthModel.create({
      deploymentId,
      healthy,
      statusCode: healthy ? 200 : undefined,
      checkedAt: new Date(),
    });
    if (!healthy) throw new Error(`Health check failed for ${liveUrl}.`);

    await DeploymentModel.findByIdAndUpdate(deploymentId, {
      status: "running",
      liveUrl,
      runtimeContainerId: containerId,
      finishedAt: undefined,
    });
    const previous = await DeploymentModel.find({
      projectId,
      environment,
      status: "running",
      _id: { $ne: deploymentId },
    });
    for (const old of previous) {
      if (old.runtimeContainerId) {
        await runCommand("docker", ["rm", "-f", old.runtimeContainerId], 10000).catch(() => undefined);
        await DeploymentModel.findByIdAndUpdate(old._id, {
          status: "cancelled",
          finishedAt: new Date(),
        });
      }
    }
    await appendLog(deploymentId, "system", `Health check passed: ${liveUrl}`);
    const stats = await runCommand(
      "docker",
      ["stats", "--no-stream", "--format", "{{json .}}", containerId],
      10000,
    );
    if (stats.exitCode === 0 && stats.stdout.trim()) {
      try {
        const parsed = JSON.parse(stats.stdout.trim()) as { CPUPerc?: string; MemUsage?: string };
        const cpu = Number((parsed.CPUPerc ?? "0").replace("%", ""));
        const memoryMatch = (parsed.MemUsage ?? "").match(/^([\d.]+)([KMG]i?B)/i);
        let memoryBytes: number | undefined;
        if (memoryMatch) {
          const value = Number(memoryMatch[1]);
          const unit = memoryMatch[2].toLowerCase();
          memoryBytes = unit.startsWith("g") ? value * 1024 ** 3 : unit.startsWith("m") ? value * 1024 ** 2 : value * 1024;
        }
        await DeploymentMetricModel.create({
          deploymentId,
          cpuPercent: Number.isFinite(cpu) ? cpu : undefined,
          memoryBytes,
          collectedAt: new Date(),
        });
      } catch {
        await appendLog(deploymentId, "system", "Container metrics unavailable from Docker.");
      }
    }
  } catch (err) {
    if (containerId) {
      await runCommand("docker", ["rm", "-f", containerId], 10000).catch(() => undefined);
    }
    const message = err instanceof Error ? err.message : "Deployment failed.";
    await appendLog(deploymentId, "stderr", message);
    await DeploymentModel.findByIdAndUpdate(deploymentId, {
      status: "failed",
      finishedAt: new Date(),
    });
  } finally {
    await rm(workspaceDir, { recursive: true, force: true });
    if (environmentDirectory) {
      await rm(environmentDirectory, { recursive: true, force: true });
    }
  }
}
