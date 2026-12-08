import type { Stores, IssueRecord, RepositoryRecord } from "../repositories/interfaces.js";

export class IssueError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export function createIssueService(stores: Stores) {
  async function createIssue(
    repo: RepositoryRecord,
    authorId: string,
    input: { title: string; body?: string },
  ): Promise<IssueRecord> {
    if (!input.title.trim()) {
      throw new IssueError("Issue title is required.", "TITLE_REQUIRED", 400);
    }
    return stores.issues.create({
      repositoryId: repo.id,
      title: input.title.trim(),
      body: input.body ?? "",
      authorId,
      state: "open",
      assigneeIds: [],
      labels: [],
    });
  }

  async function listIssues(repo: RepositoryRecord): Promise<IssueRecord[]> {
    return stores.issues.listByRepository(repo.id);
  }

  async function getIssue(repo: RepositoryRecord, number: number): Promise<IssueRecord> {
    const issue = await stores.issues.findByRepositoryAndNumber(repo.id, number);
    if (!issue) throw new IssueError("Issue not found.", "ISSUE_NOT_FOUND", 404);
    return issue;
  }

  async function setState(
    repo: RepositoryRecord,
    number: number,
    state: "open" | "closed",
  ): Promise<IssueRecord> {
    const issue = await getIssue(repo, number);
    const updated = await stores.issues.update(issue.id, { state });
    if (!updated) throw new IssueError("Issue not found.", "ISSUE_NOT_FOUND", 404);
    return updated;
  }

  async function listComments(repo: RepositoryRecord, number: number) {
    const issue = await getIssue(repo, number);
    return stores.issueComments.listByIssue(issue.id);
  }

  async function createComment(repo: RepositoryRecord, number: number, authorId: string, body: string) {
    const issue = await getIssue(repo, number);
    const normalizedBody = body.trim();
    if (!normalizedBody || normalizedBody.length > 10_000) {
      throw new IssueError("Comment must be between 1 and 10,000 characters.", "INVALID_COMMENT", 400);
    }
    if (issue.state !== "open") {
      throw new IssueError("Comments cannot be added to a closed issue.", "ISSUE_CLOSED", 409);
    }
    return stores.issueComments.create({ issueId: issue.id, authorId, body: normalizedBody });
  }

  return { createIssue, listIssues, getIssue, setState, listComments, createComment };
}

export type IssueService = ReturnType<typeof createIssueService>;
