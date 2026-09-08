import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { parsePipelineConfig, PipelineConfigError } from "../pipelineConfig.js";
import { runPipeline } from "../runner.js";
import { materializeCommitSnapshot } from "../snapshot.js";
import { initRepository, add, commit } from "@codeorbit/git-engine";

describe("parsePipelineConfig", () => {
  it("parses a valid .codeorbit.yml", () => {
    const yaml = `
pipeline:
  - name: Install
    run: npm install
  - name: Test
    run: npm test
`;
    const config = parsePipelineConfig(yaml);
    expect(config.pipeline).toHaveLength(2);
    expect(config.pipeline[0]).toEqual({ name: "Install", run: "npm install" });
  });

  it("rejects YAML without a pipeline array", () => {
    expect(() => parsePipelineConfig("foo: bar")).toThrow(PipelineConfigError);
  });

  it("rejects an empty pipeline", () => {
    expect(() => parsePipelineConfig("pipeline: []")).toThrow(/at least one step/);
  });

  it("rejects a step missing 'run'", () => {
    expect(() => parsePipelineConfig("pipeline:\n  - name: Bad\n")).toThrow(/name.*run/);
  });
});

describe("runPipeline", () => {
  let workspaceDir: string;

  beforeEach(async () => {
    workspaceDir = await mkdtemp(path.join(tmpdir(), "orbit-worker-test-"));
  });
  afterEach(async () => {
    await rm(workspaceDir, { recursive: true, force: true });
  });

  it("runs steps in order and captures stdout", async () => {
    const result = await runPipeline(
      workspaceDir,
      [
        { name: "Step 1", run: "echo hello" },
        { name: "Step 2", run: "echo world" },
      ],
      { timeoutMs: 5000 },
    );
    expect(result.success).toBe(true);
    expect(result.steps).toHaveLength(2);
    expect(result.steps[0].stdout.trim()).toBe("hello");
    expect(result.steps[1].stdout.trim()).toBe("world");
  });

  it("stops at the first failing step", async () => {
    const result = await runPipeline(
      workspaceDir,
      [
        { name: "Fails", run: "exit 1" },
        { name: "Never runs", run: "echo should-not-appear" },
      ],
      { timeoutMs: 5000 },
    );
    expect(result.success).toBe(false);
    expect(result.steps).toHaveLength(1);
    expect(result.steps[0].exitCode).toBe(1);
  });

  it("kills a step that exceeds the timeout", async () => {
    const result = await runPipeline(workspaceDir, [{ name: "Sleep", run: "sleep 10" }], {
      timeoutMs: 300,
    });
    expect(result.success).toBe(false);
    expect(result.steps[0].timedOut).toBe(true);
    expect(result.steps[0].exitCode).toBeNull();
  }, 10000);

  it("runs commands against the actual workspace filesystem", async () => {
    await writeFile(path.join(workspaceDir, "package.json"), JSON.stringify({ name: "test-pkg" }));
    const result = await runPipeline(workspaceDir, [{ name: "Check file", run: "cat package.json" }], {
      timeoutMs: 5000,
    });
    expect(result.success).toBe(true);
    expect(result.steps[0].stdout).toContain("test-pkg");
  });
});

describe("materializeCommitSnapshot", () => {
  it("writes a real commit's files into a fresh directory", async () => {
    const repoDir = await mkdtemp(path.join(tmpdir(), "orbit-worker-repo-"));
    const destDir = await mkdtemp(path.join(tmpdir(), "orbit-worker-snapshot-"));
    try {
      const paths = await initRepository(repoDir);
      await writeFile(path.join(repoDir, "app.js"), "console.log(1)");
      await writeFile(path.join(repoDir, ".codeorbit.yml"), "pipeline:\n  - name: t\n    run: echo hi\n");
      await add(paths, ["."]);
      const hash = await commit(paths, {
        message: "init",
        author: { name: "t", email: "t@t.com" },
        now: () => 1000,
      });

      await materializeCommitSnapshot(repoDir, hash, destDir);

      const { readFile } = await import("node:fs/promises");
      const content = await readFile(path.join(destDir, "app.js"), "utf8");
      expect(content).toBe("console.log(1)");
      const yamlContent = await readFile(path.join(destDir, ".codeorbit.yml"), "utf8");
      expect(yamlContent).toContain("pipeline:");
    } finally {
      await rm(repoDir, { recursive: true, force: true });
      await rm(destDir, { recursive: true, force: true });
    }
  });
});
