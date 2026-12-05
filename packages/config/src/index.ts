import { readFile, access } from "node:fs/promises";
import path from "node:path";

/**
 * @codeorbit/config
 *
 * Centralized environment/configuration loading. In later phases this will
 * read process.env, validate it, and export a strongly-typed config object
 * consumed by the API, worker, and CLI so no workspace reads process.env
 * directly (keeps secrets handling in one auditable place).
 */

export const CODEORBIT_CONFIG_VERSION = "0.1.0";

export type DeploymentFramework =
  | "nextjs"
  | "react"
  | "node"
  | "static"
  | "docker"
  | "python"
  | "vue"
  | "angular"
  | "unknown";

export type DeploymentEnvironment = "development" | "preview" | "production";

export interface DeploymentConfig {
  framework: DeploymentFramework;
  installCommand: string;
  buildCommand: string;
  startCommand: string;
  outputDirectory: string;
  nodeVersion: string;
  environment: DeploymentEnvironment;
}

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun" | "pip" | "poetry" | "unknown";

export interface DetectedProject {
  config: DeploymentConfig;
  packageManager: PackageManager;
  entryPoint: string;
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function stringField(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export async function detectDeploymentConfig(
  workdir: string,
  environment: DeploymentEnvironment = "production",
): Promise<DeploymentConfig> {
  let framework: DeploymentFramework = "unknown";
  let installCommand = "npm install";
  let buildCommand = "npm run build";
  let startCommand = "npm start";
  let outputDirectory = "dist";

  if (await exists(path.join(workdir, "requirements.txt")) || await exists(path.join(workdir, "pyproject.toml"))) {
    framework = "python";
    installCommand = await exists(path.join(workdir, "requirements.txt")) ? "pip install -r requirements.txt" : "pip install .";
    buildCommand = "";
    startCommand = await exists(path.join(workdir, "app.py")) ? "python app.py" : "python main.py";
    outputDirectory = ".";
  }

  if (await exists(path.join(workdir, "Dockerfile"))) {
    framework = "docker";
    installCommand = "";
    buildCommand = "";
    startCommand = "";
    outputDirectory = ".";
  }

  const packagePath = path.join(workdir, "package.json");
  if (await exists(packagePath)) {
    try {
      const pkg = JSON.parse(await readFile(packagePath, "utf8")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
        scripts?: Record<string, string>;
      };
      const deps = { ...pkg.devDependencies, ...pkg.dependencies };
      if (deps.next) {
        framework = "nextjs";
        buildCommand = pkg.scripts?.build ? "npm run build" : "npx next build";
        startCommand = pkg.scripts?.start ? "npm run start" : "npx next start";
        outputDirectory = ".next";
      } else if (deps.react || deps["react-dom"]) {
        framework = "react";
        buildCommand = pkg.scripts?.build ? "npm run build" : "npx vite build";
        startCommand = pkg.scripts?.["start"] ? "npm run start" : "npx vite preview";
        outputDirectory = "dist";
      } else if (deps.vue || deps["@vue/cli-service"]) {
        framework = "vue";
        buildCommand = pkg.scripts?.build ? "npm run build" : "npm exec vite build";
        startCommand = pkg.scripts?.start ? "npm run start" : "npm exec vite preview";
        outputDirectory = "dist";
      } else if (deps["@angular/core"] || deps["@angular/cli"]) {
        framework = "angular";
        buildCommand = pkg.scripts?.build ? "npm run build" : "npm exec ng build";
        startCommand = pkg.scripts?.start ? "npm run start" : "npm exec serve dist";
        outputDirectory = "dist";
      } else if (pkg.scripts?.start) {
        framework = "node";
      }
    } catch {
      // A malformed package.json is handled by the API configuration validator
      // and must not accidentally produce a successful deployment claim.
    }
  }

  if (framework === "unknown" && (await exists(path.join(workdir, "index.html")))) {
    framework = "static";
    installCommand = "";
    buildCommand = "";
    startCommand = "";
    outputDirectory = ".";
  }

  return {
    framework,
    installCommand,
    buildCommand,
    startCommand,
    outputDirectory,
    nodeVersion: process.env.ORBIT_NODE_VERSION?.trim() || "22",
    environment,
  };
}

export async function readDeployConfig(
  workdir: string,
  environment: DeploymentEnvironment = "production",
): Promise<DeploymentConfig> {
  const detected = await detectDeploymentConfig(workdir, environment);
  const configPath = path.join(workdir, ".orbit", "deploy.json");
  if (!(await exists(configPath))) return detected;

  try {
    const raw = JSON.parse(await readFile(configPath, "utf8")) as Record<string, unknown>;
    return {
      framework: (raw.framework as DeploymentFramework) || detected.framework,
      installCommand: stringField(raw.installCommand, detected.installCommand),
      buildCommand: stringField(raw.buildCommand, detected.buildCommand),
      startCommand: stringField(raw.startCommand, detected.startCommand),
      outputDirectory: stringField(raw.outputDirectory, detected.outputDirectory),
      nodeVersion: stringField(raw.nodeVersion, detected.nodeVersion),
      environment: (raw.environment as DeploymentEnvironment) || environment,
    };
  } catch {
    throw new Error("Invalid JSON in .orbit/deploy.json.");
  }
}
