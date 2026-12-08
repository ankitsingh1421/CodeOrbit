import {
  currentBranch,
  checkout,
  merge,
  readBranchRef,
  readCommit,
  flattenTree,
  findMergeBase,
} from "@codeorbit/git-engine";
import type { Stores, PullRequestRecord, RepositoryRecord } from "../repositories/interfaces.js";
import type { RepoService } from "./repoService.js";

export class PullRequestError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export type PreviewDeploymentFn = (
  repository: RepositoryRecord,
  sourceBranch: string,
  sourceHash: string,
) => Promise<string | null>;

/**
 * Pull request service. Create/list/get are plain CRUD over MongoDB;
 * merging a PR is where this gets interesting — it delegates to the SAME
 * `merge()` function from @codeorbit/git-engine that `orbit merge` uses
 * locally, just pointed at the server's copy of the repository. One merge
 * algorithm, two callers (CLI and API) — no duplicated logic.
 *
 * Known simplification: merging checks out the target branch into the
 * server's repo storage directory as a side effect (our engine doesn't
 * have a separate "bare repository" mode) — harmless for a single-writer
 * educational deployment, but a production system would run merge against
 * objects only, without touching a working-directory copy on the server.
 */
export function createPullRequestService(
  stores: Stores,
  repoService: RepoService,
  enqueuePreview?: PreviewDeploymentFn,
) {
  async function createPullRequest(
    repo: RepositoryRecord,
    authorId: string,
    input: { title: string; body?: string; sourceBranch: string; targetBranch: string },
  ): Promise<PullRequestRecord> {
    if (!input.title.trim()) {
      throw new PullRequestError("Pull request title is required.", "TITLE_REQUIRED", 400);
    }
    const paths = repoService.engineRepoPaths(repo);
    const sourceHash = await readBranchRef(paths.codeorbitDir, input.sourceBranch);
    const targetHash = await readBranchRef(paths.codeorbitDir, input.targetBranch);
    if (!sourceHash) {
      throw new PullRequestError(`Source branch '${input.sourceBranch}' not found.`, "BRANCH_NOT_FOUND", 404);
    }
    if (!targetHash) {
      throw new PullRequestError(`Target branch '${input.targetBranch}' not found.`, "BRANCH_NOT_FOUND", 404);
    }

    const pr = await stores.pullRequests.create({
      repositoryId: repo.id,
      title: input.title.trim(),
      body: input.body ?? "",
      authorId,
      sourceBranch: input.sourceBranch,
      targetBranch: input.targetBranch,
    });
    if (enqueuePreview) {
      const previewDeploymentId = await enqueuePreview(repo, input.sourceBranch, sourceHash);
      if (previewDeploymentId) {
        return (await stores.pullRequests.update(pr.id, { previewDeploymentId })) ?? pr;
      }
    }
    return pr;
  }

  async function listPullRequests(repo: RepositoryRecord): Promise<PullRequestRecord[]> {
    return stores.pullRequests.listByRepository(repo.id);
  }

  async function getPullRequest(repo: RepositoryRecord, number: number): Promise<PullRequestRecord> {
    const pr = await stores.pullRequests.findByRepositoryAndNumber(repo.id, number);
    if (!pr) throw new PullRequestError("Pull request not found.", "PR_NOT_FOUND", 404);
    return pr;
  }

  async function closePullRequest(repo: RepositoryRecord, number: number): Promise<PullRequestRecord> {
    const pr = await getPullRequest(repo, number);
    if (pr.state !== "open") {
      throw new PullRequestError("Only open pull requests can be closed.", "PR_NOT_OPEN", 400);
    }
    const updated = await stores.pullRequests.update(pr.id, { state: "closed" });
    if (!updated) throw new PullRequestError("Pull request not found.", "PR_NOT_FOUND", 404);
    if (pr.previewDeploymentId) {
      await stores.deployments.update(pr.previewDeploymentId, {
        status: "cancelled",
        finishedAt: new Date().toISOString(),
      });
    }
    return updated;
  }

  async function mergePullRequest(repo: RepositoryRecord, number: number): Promise<PullRequestRecord> {
    const pr = await getPullRequest(repo, number);
    if (pr.state !== "open") {
      throw new PullRequestError("Only open pull requests can be merged.", "PR_NOT_OPEN", 400);
    }

    const paths = repoService.engineRepoPaths(repo);
    const active = await currentBranch(paths.codeorbitDir);
    if (active !== pr.targetBranch) {
      await checkout(paths, pr.targetBranch, { force: true });
    }

    const result = await merge(paths, pr.sourceBranch);

    if (result.kind === "conflict") {
      throw new PullRequestError(
        `Cannot auto-merge: conflicts in ${result.conflicts?.join(", ")}. Resolve locally and push, then retry.`,
        "MERGE_CONFLICT",
        409,
      );
    }

    const mergeCommitHash =
      result.commitHash ?? (await readBranchRef(paths.codeorbitDir, pr.targetBranch)) ?? undefined;

    const updated = await stores.pullRequests.update(pr.id, {
      state: "merged",
      mergeCommitHash,
    });
    if (!updated) throw new PullRequestError("Pull request not found.", "PR_NOT_FOUND", 404);
    if (pr.previewDeploymentId) {
      await stores.deployments.update(pr.previewDeploymentId, {
        status: "cancelled",
        finishedAt: new Date().toISOString(),
      });
    }
    return updated;
  }

  async function listReviews(repo: RepositoryRecord, number: number) {
    const pr = await getPullRequest(repo, number);
    return stores.pullRequestReviews.listByPullRequest(pr.id);
  }

  async function createReview(
    repo: RepositoryRecord,
    number: number,
    reviewerId: string,
    input: { state: "approved" | "changes_requested" | "commented"; body: string },
  ) {
    const pr = await getPullRequest(repo, number);
    if (pr.state !== "open") {
      throw new PullRequestError("Reviews can only be added to open pull requests.", "PR_NOT_OPEN", 409);
    }
    if (input.state !== "commented" && pr.authorId === reviewerId) {
      throw new PullRequestError("You cannot review your own pull request.", "SELF_REVIEW", 403);
    }
    const body = input.body.trim();
    if (body.length > 10_000 || (input.state === "commented" && !body)) {
      throw new PullRequestError(
        "A comment is required and must be 10,000 characters or fewer.",
        "INVALID_REVIEW",
        400,
      );
    }
    return stores.pullRequestReviews.create({
      pullRequestId: pr.id,
      reviewerId,
      state: input.state,
      body,
    });
  }

  async function listChangedFiles(repo: RepositoryRecord, number: number) {
    const pr = await getPullRequest(repo, number);
    const paths = repoService.engineRepoPaths(repo);
    const [sourceHash, targetHash] = await Promise.all([
      readBranchRef(paths.codeorbitDir, pr.sourceBranch),
      readBranchRef(paths.codeorbitDir, pr.targetBranch),
    ]);
    if (!sourceHash || !targetHash) {
      throw new PullRequestError("A pull request branch no longer exists.", "BRANCH_NOT_FOUND", 404);
    }

    const baseHash = await findMergeBase(paths, targetHash, sourceHash);
    if (!baseHash) {
      throw new PullRequestError(
        "The source and target branches do not share a common commit.",
        "UNRELATED_BRANCHES",
        409,
      );
    }
    const [baseCommit, sourceCommit] = await Promise.all([
      readCommit(paths.objectsDir, baseHash),
      readCommit(paths.objectsDir, sourceHash),
    ]);
    const [baseTree, sourceTree] = await Promise.all([
      flattenTree(paths.objectsDir, baseCommit.tree),
      flattenTree(paths.objectsDir, sourceCommit.tree),
    ]);
    const changedPaths = new Set([...baseTree.keys(), ...sourceTree.keys()]);
    return [...changedPaths]
      .flatMap((filePath) => {
        const base = baseTree.get(filePath);
        const source = sourceTree.get(filePath);
        if (base === source) return [];
        return [
          {
            path: filePath,
            status: !base ? "added" : !source ? "removed" : "modified",
          },
        ];
      })
      .sort((left, right) => left.path.localeCompare(right.path));
  }

  return {
    createPullRequest,
    listPullRequests,
    getPullRequest,
    closePullRequest,
    mergePullRequest,
    listReviews,
    createReview,
    listChangedFiles,
  };
}

export type PullRequestService = ReturnType<typeof createPullRequestService>;
