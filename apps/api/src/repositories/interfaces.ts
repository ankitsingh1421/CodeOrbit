/**
 * Data-access interfaces (the "repositories/data-access" layer required by
 * the spec's API design). Services depend on THESE interfaces, never on
 * Mongoose models directly — that's what lets the exact same service code
 * run against either MongoStore (production, apps/api/src/repositories/mongo)
 * or MemoryStore (fast, dependency-free tests, apps/api/src/repositories/memory)
 * without a single `if (isTest)` branch anywhere in business logic.
 */

export type RepoRole = "owner" | "admin" | "maintain" | "write" | "read";

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  displayName: string;
  bio: string;
  website: string;
  location: string;
  avatarUrl: string;
  createdAt: string;
}

export interface RepositoryRecord {
  id: string;
  owner: string; // username of the owner, matches URL routing (:owner/:repo)
  name: string;
  description: string;
  visibility: "public" | "private";
  defaultBranch: string;
  storagePath: string; // filesystem path to this repo's .codeorbit storage
  createdAt: string;
  updatedAt: string;
}

export interface MembershipRecord {
  repositoryId: string;
  userId: string;
  role: RepoRole;
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  createdAt: string;
  expiresAt: string;
}

export interface IssueRecord {
  id: string;
  repositoryId: string;
  number: number;
  title: string;
  body: string;
  authorId: string;
  state: "open" | "closed";
  assigneeIds: string[];
  labels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PullRequestRecord {
  id: string;
  repositoryId: string;
  number: number;
  title: string;
  body: string;
  authorId: string;
  sourceBranch: string;
  targetBranch: string;
  state: "open" | "merged" | "closed";
  createdAt: string;
  updatedAt: string;
  mergeCommitHash?: string;
}

export interface PipelineRecord {
  id: string;
  repositoryId: string;
  commitHash: string;
  branch: string;
  status: "queued" | "running" | "success" | "failed" | "cancelled";
  trigger: "push" | "pull_request";
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  logs?: string;
}

export interface UserStore {
  create(user: Omit<UserRecord, "id" | "createdAt">): Promise<UserRecord>;
  findByUsername(username: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
}

export interface RepositoryStore {
  create(repo: Omit<RepositoryRecord, "id" | "createdAt" | "updatedAt">): Promise<RepositoryRecord>;
  findByOwnerAndName(owner: string, name: string): Promise<RepositoryRecord | null>;
  listByOwner(owner: string): Promise<RepositoryRecord[]>;
  delete(id: string): Promise<void>;
}

export interface MembershipStore {
  add(m: MembershipRecord): Promise<void>;
  getRole(repositoryId: string, userId: string): Promise<RepoRole | null>;
}

export interface SessionStore {
  create(s: Omit<SessionRecord, "id" | "createdAt">): Promise<SessionRecord>;
  findByHash(refreshTokenHash: string): Promise<SessionRecord | null>;
  findByUserAndHash(userId: string, refreshTokenHash: string): Promise<SessionRecord | null>;
  revoke(id: string): Promise<void>;
}

export interface IssueStore {
  create(issue: Omit<IssueRecord, "id" | "number" | "createdAt" | "updatedAt">): Promise<IssueRecord>;
  listByRepository(repositoryId: string): Promise<IssueRecord[]>;
  findByRepositoryAndNumber(repositoryId: string, number: number): Promise<IssueRecord | null>;
  update(id: string, patch: Partial<IssueRecord>): Promise<IssueRecord | null>;
}

export interface PullRequestStore {
  create(
    pr: Omit<PullRequestRecord, "id" | "number" | "createdAt" | "updatedAt" | "state">,
  ): Promise<PullRequestRecord>;
  listByRepository(repositoryId: string): Promise<PullRequestRecord[]>;
  findByRepositoryAndNumber(repositoryId: string, number: number): Promise<PullRequestRecord | null>;
  update(id: string, patch: Partial<PullRequestRecord>): Promise<PullRequestRecord | null>;
}

export interface PipelineStore {
  create(p: Omit<PipelineRecord, "id" | "createdAt">): Promise<PipelineRecord>;
  listByRepository(repositoryId: string): Promise<PipelineRecord[]>;
  update(id: string, patch: Partial<PipelineRecord>): Promise<PipelineRecord | null>;
  findById(id: string): Promise<PipelineRecord | null>;
}

/** Bundled so services/routes can take one `stores` object instead of
 * seven separate constructor parameters. */
export interface Stores {
  users: UserStore;
  repositories: RepositoryStore;
  memberships: MembershipStore;
  sessions: SessionStore;
  issues: IssueStore;
  pullRequests: PullRequestStore;
  pipelines: PipelineStore;
}
