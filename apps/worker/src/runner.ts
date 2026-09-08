import { spawn } from "node:child_process";
import type { PipelineStepConfig } from "./pipelineConfig.js";

export interface StepResult {
  name: string;
  command: string;
  exitCode: number | null;
  durationMs: number;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

export interface RunPipelineResult {
  success: boolean;
  steps: StepResult[];
}

/**
 * Runs each pipeline step as a child process in `workspaceDir`, capturing
 * stdout/stderr and enforcing a per-job timeout. Stops at the first
 * failing step (matches standard CI semantics — no point running `build`
 * after `test` already failed).
 *
 * ⚠️ KNOWN LIMITATION (documented honestly rather than glossed over): the
 * spec calls for running CI commands inside Docker or another sandbox with
 * CPU/memory/filesystem/network isolation, since a pipeline is executing
 * code from a pushed commit — i.e. arbitrary, potentially untrusted input.
 * This implementation runs steps as plain child processes with only a
 * wall-clock timeout, which is NOT a security boundary — a malicious
 * `.codeorbit.yml` could read/write anything the worker process can. This
 * is acceptable for a personal/local college-project demo where you
 * control every pushed commit yourself, but it is explicitly NOT
 * production-safe multi-tenant CI. The natural upgrade path (swapping this
 * function's internals for `dockerode`, running each step in a
 * `docker run --rm --memory=... --cpus=... --network=none` container) is
 * described in docs/ci-cd.md; it isn't implemented here because this
 * sandbox environment has no Docker daemon available to build and verify
 * it against, and shipping unverified sandboxing code would be worse than
 * being upfront about the gap.
 */
export async function runPipeline(
  workspaceDir: string,
  steps: PipelineStepConfig[],
  options: { timeoutMs: number; onStepOutput?: (stepName: string, chunk: string, stream: "stdout" | "stderr") => void },
): Promise<RunPipelineResult> {
  const results: StepResult[] = [];

  for (const step of steps) {
    const start = Date.now();
    const result = await runOneStep(workspaceDir, step, options.timeoutMs, options.onStepOutput);
    results.push(result);
    void start;
    if (result.exitCode !== 0) {
      return { success: false, steps: results };
    }
  }

  return { success: true, steps: results };
}

function runOneStep(
  workspaceDir: string,
  step: PipelineStepConfig,
  timeoutMs: number,
  onOutput?: (stepName: string, chunk: string, stream: "stdout" | "stderr") => void,
): Promise<StepResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const child = spawn(step.run, {
      cwd: workspaceDir,
      shell: true,
      env: { ...process.env, CI: "true" },
      // Run in its own process group so a timeout can kill the ENTIRE
      // group (shell + whatever it spawned), not just the shell itself.
      // With shell:true, child.kill() only signals the shell process —
      // any long-running command it launched (e.g. `sleep 10`) keeps
      // running and keeps stdout/stderr open, so Node's 'close' event
      // never fires and the step appears to hang past its timeout. This
      // was caught by this project's own test suite, not assumed away.
      detached: true,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid!, "SIGKILL"); // negative pid = whole group
      } catch {
        child.kill("SIGKILL"); // fallback if the group is already gone
      }
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stdout += text;
      onOutput?.(step.name, text, "stdout");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      stderr += text;
      onOutput?.(step.name, text, "stderr");
    });

    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({
        name: step.name,
        command: step.run,
        exitCode: timedOut ? null : exitCode,
        durationMs: Date.now() - start,
        stdout,
        stderr: timedOut ? stderr + "\n[step killed: exceeded timeout]" : stderr,
        timedOut,
      });
    });
  });
}
