import { readFile, access, stat } from "node:fs/promises";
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
  rootDirectory: string;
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
        startCommand = "";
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
    rootDirectory: ".",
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
  options: { rootDirectory?: string } = {},
): Promise<DeploymentConfig> {
  const configPath = path.join(workdir, ".orbit", "deploy.json");
  let raw: Record<string, unknown> = {};
  if (await exists(configPath)) {
    try {
      raw = JSON.parse(await readFile(configPath, "utf8")) as Record<string, unknown>;
    } catch {
      throw new Error("Invalid JSON in .orbit/deploy.json.");
    }
  }
  const requestedRoot = options.rootDirectory ?? stringField(raw.rootDirectory, ".");
  if (path.isAbsolute(requestedRoot)) {
    throw new Error("Deployment root directory must be relative to the repository.");
  }
  const repositoryRoot = path.resolve(workdir);
  const projectRoot = path.resolve(repositoryRoot, requestedRoot);
  const relativeRoot = path.relative(repositoryRoot, projectRoot);
  if (relativeRoot === ".." || relativeRoot.startsWith(`..${path.sep}`) || path.isAbsolute(relativeRoot)) {
    throw new Error("Deployment root directory must stay inside the repository.");
  }
  if (!(await exists(projectRoot))) {
    throw new Error(`Deployment root directory "${requestedRoot}" does not exist.`);
  }
  if (!(await stat(projectRoot)).isDirectory()) {
    throw new Error(`Deployment root path "${requestedRoot}" is not a directory.`);
  }
  const rootDirectory = relativeRoot ? relativeRoot.split(path.sep).join("/") : ".";
  const detected = await detectDeploymentConfig(projectRoot, environment);
  return {
    rootDirectory,
    framework: (raw.framework as DeploymentFramework) || detected.framework,
    installCommand: stringField(raw.installCommand, detected.installCommand),
    buildCommand: stringField(raw.buildCommand, detected.buildCommand),
    startCommand: stringField(raw.startCommand, detected.startCommand),
    outputDirectory: stringField(raw.outputDirectory, detected.outputDirectory),
    nodeVersion: stringField(raw.nodeVersion, detected.nodeVersion),
    environment: (raw.environment as DeploymentEnvironment) || environment,
  };
}
