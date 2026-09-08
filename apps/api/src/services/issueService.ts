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

  return { createIssue, listIssues, getIssue, setState };
}

export type IssueService = ReturnType<typeof createIssueService>;
