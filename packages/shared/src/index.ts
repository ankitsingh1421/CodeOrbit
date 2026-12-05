/**
 * @codeorbit/shared
 *
 * Small, dependency-light code shared across workspaces. Currently: the
 * Mongoose schemas (see mongoModels.ts) — moved here (out of apps/api) so
 * apps/worker can update the exact same Pipeline/PipelineJob/PipelineLog
 * collections the API reads from, without duplicating schema definitions
 * or apps/worker depending on apps/api directly.
 */
export const CODEORBIT_SHARED_VERSION = "0.2.0";

export * from "./mongoModels.js";
export * from "./secretCrypto.js";
