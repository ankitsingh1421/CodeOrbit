/**
 * @codeorbit/git-engine — public API.
 *
 * This is the ONLY entrypoint apps/cli, apps/api, and apps/worker should
 * import from (`import { ... } from "@codeorbit/git-engine"`) — internal
 * module boundaries inside this package are free to change as long as this
 * file's exports stay stable.
 */

export const CODEORBIT_GIT_ENGINE_VERSION = "0.2.0";

// Hashing + object storage
export { sha256 } from "./hash.js";
export {
  writeObject,
  readObject,
  hashObject,
  frameObject,
  objectExists,
} from "./objectStore.js";
export type { OrbitObject, OrbitObjectType } from "./objectTypes.js";

// Blob
export { writeBlob, readBlob } from "./blob.js";

// Tree
export {
  writeTree,
  readTree,
  serializeTree,
  parseTree,
  buildTreeFromIndex,
  flattenTree,
  FILE_MODE,
  DIR_MODE,
} from "./treeObject.js";
export type { TreeEntry, IndexEntry } from "./treeObject.js";

// Commit
export { writeCommit, readCommit, serializeCommit, parseCommit } from "./commitObject.js";
export type { CommitData, CommitIdentity } from "./commitObject.js";

// Repository / config
export {
  initRepository,
  discoverRepository,
  repoPaths,
  readConfig,
  writeConfig,
  CODEORBIT_DIR_NAME,
  DEFAULT_BRANCH,
} from "./repository.js";
export type { RepoPaths, OrbitConfig } from "./repository.js";

// Refs / branches / HEAD
export {
  readHead,
  writeHeadSymbolic,
  writeHeadDetached,
  currentBranch,
  readBranchRef,
  writeBranchRef,
  deleteBranchRef,
  listBranches,
  resolveHead,
} from "./refs.js";
export { createBranch, deleteBranch, listBranchesWithHead } from "./branch.js";
export type { BranchListEntry } from "./branch.js";

// Ignore rules
export { loadIgnoreMatcher, IgnoreMatcher, DEFAULT_IGNORES } from "./ignore.js";

// Working tree
export { listWorkingFiles, readWorkingFile, workingFileExists } from "./workingTree.js";

// Staging index
export {
  readIndex,
  writeIndex,
  upsertIndexEntry,
  removeIndexEntry,
  indexToMap,
} from "./stagingIndex.js";

// Porcelain commands
export { add } from "./add.js";
export { status } from "./status.js";
export type { StatusResult } from "./status.js";
export { commit } from "./commitLogic.js";
export type { CommitOptions } from "./commitLogic.js";
export { log } from "./log.js";
export type { LogEntry } from "./log.js";
export { checkout, currentCommitHash } from "./checkout.js";
export type { CheckoutOptions } from "./checkout.js";
export { merge, mergeCommitHash, findMergeBase } from "./merge.js";
export type { MergeResult, MergeResultKind } from "./merge.js";
export { resetMixed, resetFile, resetHard } from "./reset.js";
export { isMerging, readMergeHead } from "./mergeState.js";

// Diff
export { diffLines, formatDiff } from "./diff.js";
export type { DiffOp } from "./diff.js";
export { diffWorkingVsIndex, diffStagedVsHead, diffAgainstCommit } from "./diffRepo.js";
export type { FileDiff } from "./diffRepo.js";

// Remote object transfer primitives (used by both the CLI's remote client
// and the API's server-side push/pull handlers)
export { collectReachableObjects, findMissingObjects } from "./remoteTransfer.js";
