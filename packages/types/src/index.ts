/**
 * @codeorbit/types
 *
 * Shared TypeScript types used across the CLI, API, worker, and web app.
 *
 * This package starts empty on purpose. Each later phase (Blob, Tree, Commit,
 * User, Repository, Issue, PullRequest, Pipeline, ...) will add its own type
 * definitions here so that every workspace shares a single source of truth
 * instead of redefining the same shapes in multiple places.
 */

/** A generic discriminated-union result type used instead of throwing for
 * expected failure cases (e.g. "file not found", "invalid ref"). */
export type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };

export const CODEORBIT_TYPES_VERSION = "0.1.0";

// ---------------------------------------------------------------------------
// CodeOrbit's custom smart-protocol-style remote object transfer protocol.
// Shared between apps/cli (client) and apps/api (server) so both sides
// agree on wire shapes without duplicating interface definitions.
// ---------------------------------------------------------------------------

/** GET /api/repos/:owner/:repo/orbit/refs */
export interface RefsResponse {
  branches: Record<string, string>; // branch name -> commit hash
  headBranch: string;
}

/** POST /api/repos/:owner/:repo/orbit/objects/missing */
export interface MissingObjectsRequest {
  hashes: string[];
}
export interface MissingObjectsResponse {
  missing: string[];
}

/** POST /api/repos/:owner/:repo/orbit/objects */
export interface UploadObjectsRequest {
  objects: { hash: string; type: "blob" | "tree" | "commit" | "tag"; contentBase64: string }[];
}
export interface UploadObjectsResponse {
  written: number;
}

/** GET /api/repos/:owner/:repo/orbit/objects/:hash */
export interface DownloadObjectResponse {
  type: "blob" | "tree" | "commit" | "tag";
  contentBase64: string;
}

/** POST /api/repos/:owner/:repo/orbit/refs/:branch */
export interface UpdateRefRequest {
  oldHash: string | null;
  newHash: string;
  force?: boolean;
}
export interface UpdateRefResponse {
  branch: string;
  hash: string;
  fastForward: boolean;
}

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string };
}

