import { describe, it, expect } from "vitest";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { detectDeploymentConfig, readDeployConfig } from "../index.js";

describe("deployment configuration", () => {
  it("detects Next.js from package dependencies", async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), "codeorbit-config-"));
    try {
      await writeFile(
        path.join(workdir, "package.json"),
        JSON.stringify({
          scripts: { build: "next build", start: "next start" },
          dependencies: { next: "15.1.0", react: "19.0.0" },
        }),
      );
      const config = await detectDeploymentConfig(workdir);
      expect(config.framework).toBe("nextjs");
      expect(config.outputDirectory).toBe(".next");
      expect(config.buildCommand).toBe("npm run build");
      expect(config.startCommand).toBe("npm run start");
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });

  it("uses .orbit/deploy.json overrides", async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), "codeorbit-config-"));
    try {
      await writeFile(
        path.join(workdir, "package.json"),
        JSON.stringify({ scripts: { build: "vite build" }, dependencies: { react: "19.0.0" } }),
      );
      await mkdir(path.join(workdir, ".orbit"));
      await writeFile(
        path.join(workdir, ".orbit", "deploy.json"),
        JSON.stringify({
          framework: "node",
          installCommand: "npm ci",
          buildCommand: "npm run build",
          startCommand: "node dist/server.js",
          outputDirectory: "dist",
          nodeVersion: "22",
          environment: "preview",
        }),
      );
      const config = await readDeployConfig(workdir);
      expect(config.framework).toBe("node");
      expect(config.startCommand).toBe("node dist/server.js");
      expect(config.environment).toBe("preview");
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });

  it("detects static index.html projects", async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), "codeorbit-config-"));
    try {
      await writeFile(path.join(workdir, "index.html"), "<html></html>");
      const config = await detectDeploymentConfig(workdir);
      expect(config.framework).toBe("static");
      expect(config.outputDirectory).toBe(".");
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });

  it("detects and configures a React app in a repository subdirectory", async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), "codeorbit-config-"));
    const appDir = path.join(workdir, "react-testing");
    try {
      await mkdir(appDir);
      await writeFile(
        path.join(appDir, "package.json"),
        JSON.stringify({
          scripts: { build: "vite build", preview: "vite preview" },
          dependencies: { react: "19.0.0", "react-dom": "19.0.0" },
        }),
      );
      const config = await readDeployConfig(workdir, "preview", {
        rootDirectory: "react-testing",
      });
      expect(config.rootDirectory).toBe("react-testing");
      expect(config.framework).toBe("react");
      expect(config.outputDirectory).toBe("dist");
      expect(config.buildCommand).toBe("npm run build");
      expect(config.startCommand).toBe("");
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });

  it("rejects a deployment root outside the repository", async () => {
    const workdir = await mkdtemp(path.join(tmpdir(), "codeorbit-config-"));
    try {
      await expect(
        readDeployConfig(workdir, "preview", { rootDirectory: "../outside" }),
      ).rejects.toThrow("must stay inside the repository");
    } finally {
      await rm(workdir, { recursive: true, force: true });
    }
  });
});
