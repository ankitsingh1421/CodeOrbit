import { parse } from "yaml";

export interface PipelineStepConfig {
  name: string;
  run: string;
}

export interface PipelineConfig {
  pipeline: PipelineStepConfig[];
}

export class PipelineConfigError extends Error {}

const DEFAULT_CONFIG_FILENAME = ".codeorbit.yml";

/**
 * Parses a `.codeorbit.yml` pipeline file — CodeOrbit's GitHub-Actions-like
 * CI config format:
 *
 *   pipeline:
 *     - name: Install
 *       run: npm install
 *     - name: Test
 *       run: npm test
 *
 * Kept intentionally minimal (a flat list of name/run steps, executed in
 * order) rather than cloning GitHub Actions' full YAML schema (matrix
 * builds, reusable actions, conditionals) — the goal is to demonstrate the
 * CI/CD concept end-to-end, not reimplement a mature CI product.
 */
export function parsePipelineConfig(yamlText: string): PipelineConfig {
  let parsed: unknown;
  try {
    parsed = parse(yamlText);
  } catch (err) {
    throw new PipelineConfigError(`Invalid YAML in ${DEFAULT_CONFIG_FILENAME}: ${(err as Error).message}`);
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("pipeline" in parsed) ||
    !Array.isArray((parsed as { pipeline: unknown }).pipeline)
  ) {
    throw new PipelineConfigError(`${DEFAULT_CONFIG_FILENAME} must have a top-level "pipeline" array.`);
  }

  const steps = (parsed as { pipeline: unknown[] }).pipeline.map((raw, i) => {
    if (typeof raw !== "object" || raw === null) {
      throw new PipelineConfigError(`pipeline[${i}] must be an object with "name" and "run".`);
    }
    const step = raw as Record<string, unknown>;
    if (typeof step.name !== "string" || typeof step.run !== "string") {
      throw new PipelineConfigError(`pipeline[${i}] must have string "name" and "run" fields.`);
    }
    return { name: step.name, run: step.run };
  });

  if (steps.length === 0) {
    throw new PipelineConfigError("pipeline must contain at least one step.");
  }

  return { pipeline: steps };
}

export { DEFAULT_CONFIG_FILENAME };
