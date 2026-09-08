/**
 * @codeorbit/config
 *
 * Centralized environment/configuration loading. In later phases this will
 * read process.env, validate it, and export a strongly-typed config object
 * consumed by the API, worker, and CLI so no workspace reads process.env
 * directly (keeps secrets handling in one auditable place).
 */

export const CODEORBIT_CONFIG_VERSION = "0.1.0";
