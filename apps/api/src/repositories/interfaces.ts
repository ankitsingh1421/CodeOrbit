/**
 * Data-access interfaces (the "repositories/data-access" layer required by
 * the spec's API design). Services depend on THESE interfaces, never on
 * Mongoose models directly — that's what lets the exact same service code
 * run against either MongoStore (production, apps/api/src/repositories/mongo)
 * or MemoryStore (fast, dependency-free tests, apps/api/src/repositories/memory)
 * without a single `if (isTest)` branch anywhere in business logic.
 */

export type RepoRole = "owner" | "admin" | "maintain" | "write" | "read";
export type AccessTokenScope = "repo" | "read:user";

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
  company: string;
  pronouns: string;
  status: string;
  createdAt: string;
}

export interface UserPreferencesRecord {
  userId: string;
  appearance: "dark" | "light";
  emailNotifications: boolean;
  productUpdates: boolean;
  mentions: boolean;
}

export interface ProjectBoardRecord {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: "Planned" | "In progress" | "Done";
  createdAt: string;
  updatedAt: string;
}

export interface PackageEntryRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  ecosystem: "npm" | "Container";
  version: string;
  visibility: "Public" | "Private";
  createdAt: string;
  updatedAt: string;
}

export interface SshKeyRecord {
  id: string;
  userId: string;
  title: string;
  publicKey: string;
  fingerprint: string;
  createdAt: string;
}

export interface PersonalAccessTokenRecord {
  id: string;
  userId: string;
  name: string;
  scopes: AccessTokenScope[];
  tokenHash: string;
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

export interface IssueCommentRecord {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  createdAt: string;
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
  previewDeploymentId?: string;
}

export interface PullRequestReviewRecord {
  id: string;
  pullRequestId: string;
  reviewerId: string;
  state: "approved" | "changes_requested" | "commented";
  body: string;
  createdAt: string;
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
  update(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null>;
}

export interface UserPreferencesStore {
  getByUserId(userId: string): Promise<UserPreferencesRecord | null>;
  upsert(preferences: UserPreferencesRecord): Promise<UserPreferencesRecord>;
}

export interface ProjectBoardStore {
  create(project: Omit<ProjectBoardRecord, "id" | "createdAt" | "updatedAt">): Promise<ProjectBoardRecord>;
  listByUser(userId: string): Promise<ProjectBoardRecord[]>;
  findByIdAndUser(id: string, userId: string): Promise<ProjectBoardRecord | null>;
  update(id: string, userId: string, patch: Partial<ProjectBoardRecord>): Promise<ProjectBoardRecord | null>;
  delete(id: string, userId: string): Promise<void>;
}

export interface PackageEntryStore {
  create(entry: Omit<PackageEntryRecord, "id" | "createdAt" | "updatedAt">): Promise<PackageEntryRecord>;
  listByUser(userId: string): Promise<PackageEntryRecord[]>;
  findByIdAndUser(id: string, userId: string): Promise<PackageEntryRecord | null>;
  update(id: string, userId: string, patch: Partial<PackageEntryRecord>): Promise<PackageEntryRecord | null>;
  delete(id: string, userId: string): Promise<void>;
}

export interface SshKeyStore {
  create(key: Omit<SshKeyRecord, "id" | "createdAt">): Promise<SshKeyRecord>;
  listByUser(userId: string): Promise<SshKeyRecord[]>;
  findByFingerprint(userId: string, fingerprint: string): Promise<SshKeyRecord | null>;
  delete(id: string, userId: string): Promise<void>;
}

export interface PersonalAccessTokenStore {
  create(token: Omit<PersonalAccessTokenRecord, "id" | "createdAt">): Promise<PersonalAccessTokenRecord>;
  findByHash(tokenHash: string): Promise<PersonalAccessTokenRecord | null>;
  listByUser(userId: string): Promise<PersonalAccessTokenRecord[]>;
  delete(id: string, userId: string): Promise<void>;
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

export interface IssueCommentStore {
  create(comment: Omit<IssueCommentRecord, "id" | "createdAt">): Promise<IssueCommentRecord>;
  listByIssue(issueId: string): Promise<IssueCommentRecord[]>;
}

export interface PullRequestStore {
  create(
    pr: Omit<PullRequestRecord, "id" | "number" | "createdAt" | "updatedAt" | "state">,
  ): Promise<PullRequestRecord>;
  listByRepository(repositoryId: string): Promise<PullRequestRecord[]>;
  findByRepositoryAndNumber(repositoryId: string, number: number): Promise<PullRequestRecord | null>;
  update(id: string, patch: Partial<PullRequestRecord>): Promise<PullRequestRecord | null>;
}

export interface PullRequestReviewStore {
  create(review: Omit<PullRequestReviewRecord, "id" | "createdAt">): Promise<PullRequestReviewRecord>;
  listByPullRequest(pullRequestId: string): Promise<PullRequestReviewRecord[]>;
}

export interface PipelineStore {
  create(p: Omit<PipelineRecord, "id" | "createdAt">): Promise<PipelineRecord>;
  listByRepository(repositoryId: string): Promise<PipelineRecord[]>;
  update(id: string, patch: Partial<PipelineRecord>): Promise<PipelineRecord | null>;
  findById(id: string): Promise<PipelineRecord | null>;
}

export type DeploymentFramework =
  | "nextjs"
  | "react"
  | "node"
  | "static"
  | "docker"
  | "python"
  | "vue"
  | "angular"
  | "unknown";
export type DeploymentEnvironment = "development" | "preview" | "production";
export type DeploymentStatus = "queued" | "building" | "running" | "succeeded" | "failed" | "cancelled";

export interface DeploymentConfigRecord {
  framework: DeploymentFramework;
  rootDirectory: string;
  installCommand: string;
  buildCommand: string;
  startCommand: string;
  outputDirectory: string;
  nodeVersion: string;
  environment: DeploymentEnvironment;
}

export interface DeploymentProjectRecord {
  id: string;
  repositoryId: string;
  name: string;
  slug: string;
  framework: DeploymentFramework;
  config: DeploymentConfigRecord;
  createdAt: string;
  updatedAt: string;
}

export interface DeploymentRecord {
  id: string;
  projectId: string;
  repositoryId: string;
  commitHash: string;
  branch: string;
  environment: DeploymentEnvironment;
  status: DeploymentStatus;
  config: DeploymentConfigRecord;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  liveUrl?: string;
  runtimeContainerId?: string;
}

export interface DomainRecord {
  id: string;
  projectId: string;
  domain: string;
  verified: boolean;
  verificationToken: string;
  createdAt: string;
  updatedAt: string;
}

export interface DomainStore {
  create(domain: Omit<DomainRecord, "id" | "createdAt" | "updatedAt">): Promise<DomainRecord>;
  listByProject(projectId: string): Promise<DomainRecord[]>;
  findByProjectAndDomain(projectId: string, domain: string): Promise<DomainRecord | null>;
  update(id: string, patch: Partial<DomainRecord>): Promise<DomainRecord | null>;
  delete(id: string): Promise<void>;
}

export interface ManagedDatabaseRecord {
  id: string;
  projectId: string;
  repositoryId: string;
  environment: DeploymentEnvironment;
  name: string;
  engine: "postgres";
  status: "queued" | "running" | "failed" | "stopped";
  host?: string;
  port?: number;
  databaseName: string;
  username: string;
  ciphertext?: string;
  iv?: string;
  authTag?: string;
  containerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManagedDatabaseStore {
  create(database: Omit<ManagedDatabaseRecord, "id" | "createdAt" | "updatedAt">): Promise<ManagedDatabaseRecord>;
  listByRepository(repositoryId: string): Promise<ManagedDatabaseRecord[]>;
  findById(id: string): Promise<ManagedDatabaseRecord | null>;
  update(id: string, patch: Partial<ManagedDatabaseRecord>): Promise<ManagedDatabaseRecord | null>;
  delete(id: string): Promise<void>;
}

export interface DeploymentProjectStore {
  create(project: Omit<DeploymentProjectRecord, "id" | "createdAt" | "updatedAt">): Promise<DeploymentProjectRecord>;
  findByRepositoryAndName(repositoryId: string, name: string): Promise<DeploymentProjectRecord | null>;
  findByRepository(repositoryId: string): Promise<DeploymentProjectRecord[]>;
  update(id: string, patch: Partial<DeploymentProjectRecord>): Promise<DeploymentProjectRecord | null>;
}

export interface DeploymentStore {
  create(deployment: Omit<DeploymentRecord, "id" | "createdAt">): Promise<DeploymentRecord>;
  listByRepository(repositoryId: string): Promise<DeploymentRecord[]>;
  listByProject(projectId: string): Promise<DeploymentRecord[]>;
  findById(id: string): Promise<DeploymentRecord | null>;
  update(id: string, patch: Partial<DeploymentRecord>): Promise<DeploymentRecord | null>;
}

export interface DeploymentEnvironmentVariableRecord {
  id: string;
  projectId: string;
  environment: DeploymentEnvironment;
  key: string;
  ciphertext: string;
  iv: string;
  authTag: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeploymentEnvironmentVariableStore {
  upsert(
    variable: Omit<DeploymentEnvironmentVariableRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<DeploymentEnvironmentVariableRecord>;
  list(projectId: string, environment: DeploymentEnvironment): Promise<DeploymentEnvironmentVariableRecord[]>;
  find(projectId: string, environment: DeploymentEnvironment, key: string): Promise<DeploymentEnvironmentVariableRecord | null>;
  remove(projectId: string, environment: DeploymentEnvironment, key: string): Promise<void>;
}

export interface DeploymentLogRecord {
  id: string;
  deploymentId: string;
  stream: "stdout" | "stderr" | "system";
  content: string;
  createdAt: string;
}

export interface DeploymentLogStore {
  append(deploymentId: string, stream: DeploymentLogRecord["stream"], content: string): Promise<DeploymentLogRecord>;
  list(deploymentId: string): Promise<DeploymentLogRecord[]>;
}

export interface DeploymentArtifactRecord {
  id: string;
  deploymentId: string;
  name: string;
  type: "image" | "archive" | "directory";
  reference: string;
  sizeBytes: number;
  createdAt: string;
}

export interface DeploymentArtifactStore {
  create(artifact: Omit<DeploymentArtifactRecord, "id" | "createdAt">): Promise<DeploymentArtifactRecord>;
  list(deploymentId: string): Promise<DeploymentArtifactRecord[]>;
}

/** Bundled so services/routes can take one `stores` object instead of
 * seven separate constructor parameters. */
export interface Stores {
  users: UserStore;
  userPreferences: UserPreferencesStore;
  projectBoards: ProjectBoardStore;
  packages: PackageEntryStore;
  sshKeys: SshKeyStore;
  personalAccessTokens: PersonalAccessTokenStore;
  repositories: RepositoryStore;
  memberships: MembershipStore;
  sessions: SessionStore;
  issues: IssueStore;
  issueComments: IssueCommentStore;
  pullRequests: PullRequestStore;
  pullRequestReviews: PullRequestReviewStore;
  pipelines: PipelineStore;
  deploymentProjects: DeploymentProjectStore;
  deployments: DeploymentStore;
  deploymentEnvironmentVariables: DeploymentEnvironmentVariableStore;
  deploymentLogs: DeploymentLogStore;
  deploymentArtifacts: DeploymentArtifactStore;
  domains: DomainStore;
  managedDatabases: ManagedDatabaseStore;
}
