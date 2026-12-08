import type {
  Stores,
  UserStore,
  UserRecord,
  UserPreferencesStore,
  UserPreferencesRecord,
  ProjectBoardStore,
  ProjectBoardRecord,
  PackageEntryStore,
  PackageEntryRecord,
  SshKeyStore,
  SshKeyRecord,
  PersonalAccessTokenStore,
  PersonalAccessTokenRecord,
  RepositoryStore,
  RepositoryRecord,
  MembershipStore,
  MembershipRecord,
  RepoRole,
  SessionStore,
  SessionRecord,
  IssueStore,
  IssueRecord,
  IssueCommentStore,
  IssueCommentRecord,
  PullRequestStore,
  PullRequestRecord,
  PullRequestReviewStore,
  PullRequestReviewRecord,
  PipelineStore,
  PipelineRecord,
  DeploymentProjectStore,
  DeploymentProjectRecord,
  DeploymentStore,
  DeploymentRecord,
  DeploymentEnvironmentVariableStore,
  DeploymentEnvironmentVariableRecord,
  DeploymentLogStore,
  DeploymentLogRecord,
  DeploymentArtifactStore,
  DeploymentArtifactRecord,
  DomainStore,
  DomainRecord,
  ManagedDatabaseStore,
  ManagedDatabaseRecord,
} from "../interfaces.js";
import {
  UserModel,
  RepositoryModel,
  RepositoryMemberModel,
  SessionModel,
  IssueModel,
  IssueCommentModel,
  PullRequestModel,
  PullRequestReviewModel,
  UserPreferencesModel,
  ProjectBoardModel,
  PackageEntryModel,
  SshKeyModel,
  PersonalAccessTokenModel,
  PipelineModel,
  DeploymentProjectModel,
  DeploymentModel,
  DeploymentEnvironmentVariableModel,
  DeploymentLogModel,
  DeploymentArtifactModel,
  DomainModel,
  ManagedDatabaseModel,
} from "@codeorbit/shared";

/**
 * MongoDB-backed implementations of the same store interfaces the
 * in-memory versions implement. This is the production data-access layer;
 * everything above it (services, routes) is completely unaware whether
 * it's talking to MongoDB or an in-memory Map.
 */

class MongoUserStore implements UserStore {
  async create(user: Omit<UserRecord, "id" | "createdAt">): Promise<UserRecord> {
    const doc = await UserModel.create(user);
    return toUserRecord(doc);
  }
  async findByUsername(username: string): Promise<UserRecord | null> {
    const doc = await UserModel.findOne({ username });
    return doc ? toUserRecord(doc) : null;
  }
  async findByEmail(email: string): Promise<UserRecord | null> {
    const doc = await UserModel.findOne({ email });
    return doc ? toUserRecord(doc) : null;
  }
  async findById(id: string): Promise<UserRecord | null> {
    const doc = await UserModel.findById(id);
    return doc ? toUserRecord(doc) : null;
  }

  async update(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    const doc = await UserModel.findByIdAndUpdate(id, patch, { new: true, runValidators: true });
    return doc ? toUserRecord(doc) : null;
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toUserRecord(doc: any): UserRecord {
  return {
    id: doc._id.toString(),
    username: doc.username,
    email: doc.email,
    passwordHash: doc.passwordHash,
    displayName: doc.displayName ?? "",
    bio: doc.bio ?? "",
    website: doc.website ?? "",
    location: doc.location ?? "",
    avatarUrl: doc.avatarUrl ?? "",
    company: doc.company ?? "",
    pronouns: doc.pronouns ?? "",
    status: doc.status ?? "",
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoUserPreferencesStore implements UserPreferencesStore {
  async getByUserId(userId: string): Promise<UserPreferencesRecord | null> {
    const doc = await UserPreferencesModel.findOne({ userId });
    return doc ? toUserPreferencesRecord(doc) : null;
  }

  async upsert(preferences: UserPreferencesRecord): Promise<UserPreferencesRecord> {
    const doc = await UserPreferencesModel.findOneAndUpdate(
      { userId: preferences.userId },
      preferences,
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    return toUserPreferencesRecord(doc);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toUserPreferencesRecord(doc: any): UserPreferencesRecord {
  return {
    userId: doc.userId.toString(),
    appearance: doc.appearance,
    emailNotifications: doc.emailNotifications,
    productUpdates: doc.productUpdates,
    mentions: doc.mentions,
  };
}

class MongoProjectBoardStore implements ProjectBoardStore {
  async create(project: Omit<ProjectBoardRecord, "id" | "createdAt" | "updatedAt">): Promise<ProjectBoardRecord> {
    return toProjectBoardRecord(await ProjectBoardModel.create(project));
  }

  async listByUser(userId: string): Promise<ProjectBoardRecord[]> {
    return (await ProjectBoardModel.find({ userId }).sort({ updatedAt: -1 })).map(toProjectBoardRecord);
  }

  async findByIdAndUser(id: string, userId: string): Promise<ProjectBoardRecord | null> {
    const doc = await ProjectBoardModel.findOne({ _id: id, userId });
    return doc ? toProjectBoardRecord(doc) : null;
  }

  async update(id: string, userId: string, patch: Partial<ProjectBoardRecord>): Promise<ProjectBoardRecord | null> {
    const doc = await ProjectBoardModel.findOneAndUpdate({ _id: id, userId }, patch, {
      new: true,
      runValidators: true,
    });
    return doc ? toProjectBoardRecord(doc) : null;
  }

  async delete(id: string, userId: string): Promise<void> {
    await ProjectBoardModel.findOneAndDelete({ _id: id, userId });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toProjectBoardRecord(doc: any): ProjectBoardRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    title: doc.title,
    description: doc.description ?? "",
    status: doc.status,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoPackageEntryStore implements PackageEntryStore {
  async create(entry: Omit<PackageEntryRecord, "id" | "createdAt" | "updatedAt">): Promise<PackageEntryRecord> {
    return toPackageEntryRecord(await PackageEntryModel.create(entry));
  }

  async listByUser(userId: string): Promise<PackageEntryRecord[]> {
    return (await PackageEntryModel.find({ userId }).sort({ updatedAt: -1 })).map(toPackageEntryRecord);
  }

  async findByIdAndUser(id: string, userId: string): Promise<PackageEntryRecord | null> {
    const doc = await PackageEntryModel.findOne({ _id: id, userId });
    return doc ? toPackageEntryRecord(doc) : null;
  }

  async update(id: string, userId: string, patch: Partial<PackageEntryRecord>): Promise<PackageEntryRecord | null> {
    const doc = await PackageEntryModel.findOneAndUpdate({ _id: id, userId }, patch, {
      new: true,
      runValidators: true,
    });
    return doc ? toPackageEntryRecord(doc) : null;
  }

  async delete(id: string, userId: string): Promise<void> {
    await PackageEntryModel.findOneAndDelete({ _id: id, userId });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPackageEntryRecord(doc: any): PackageEntryRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    name: doc.name,
    description: doc.description ?? "",
    ecosystem: doc.ecosystem,
    version: doc.version,
    visibility: doc.visibility,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoSshKeyStore implements SshKeyStore {
  async create(key: Omit<SshKeyRecord, "id" | "createdAt">): Promise<SshKeyRecord> {
    return toSshKeyRecord(await SshKeyModel.create(key));
  }

  async listByUser(userId: string): Promise<SshKeyRecord[]> {
    return (await SshKeyModel.find({ userId }).sort({ createdAt: -1 })).map(toSshKeyRecord);
  }

  async findByFingerprint(userId: string, fingerprint: string): Promise<SshKeyRecord | null> {
    const doc = await SshKeyModel.findOne({ userId, fingerprint });
    return doc ? toSshKeyRecord(doc) : null;
  }

  async delete(id: string, userId: string): Promise<void> {
    await SshKeyModel.findOneAndDelete({ _id: id, userId });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toSshKeyRecord(doc: any): SshKeyRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    title: doc.title,
    publicKey: doc.publicKey,
    fingerprint: doc.fingerprint,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoPersonalAccessTokenStore implements PersonalAccessTokenStore {
  async create(token: Omit<PersonalAccessTokenRecord, "id" | "createdAt">): Promise<PersonalAccessTokenRecord> {
    return toPersonalAccessTokenRecord(await PersonalAccessTokenModel.create(token));
  }

  async findByHash(tokenHash: string): Promise<PersonalAccessTokenRecord | null> {
    const doc = await PersonalAccessTokenModel.findOne({ tokenHash });
    return doc ? toPersonalAccessTokenRecord(doc) : null;
  }

  async listByUser(userId: string): Promise<PersonalAccessTokenRecord[]> {
    return (await PersonalAccessTokenModel.find({ userId }).sort({ createdAt: -1 })).map(toPersonalAccessTokenRecord);
  }

  async delete(id: string, userId: string): Promise<void> {
    await PersonalAccessTokenModel.findOneAndDelete({ _id: id, userId });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPersonalAccessTokenRecord(doc: any): PersonalAccessTokenRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    name: doc.name,
    scopes: doc.scopes,
    tokenHash: doc.tokenHash,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoRepositoryStore implements RepositoryStore {
  async create(
    repo: Omit<RepositoryRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<RepositoryRecord> {
    const doc = await RepositoryModel.create(repo);
    return toRepoRecord(doc);
  }
  async findByOwnerAndName(owner: string, name: string): Promise<RepositoryRecord | null> {
    const doc = await RepositoryModel.findOne({ owner, name });
    return doc ? toRepoRecord(doc) : null;
  }
  async listByOwner(owner: string): Promise<RepositoryRecord[]> {
    const docs = await RepositoryModel.find({ owner });
    return docs.map(toRepoRecord);
  }
  async delete(id: string): Promise<void> {
    await RepositoryModel.findByIdAndDelete(id);
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRepoRecord(doc: any): RepositoryRecord {
  return {
    id: doc._id.toString(),
    owner: doc.owner,
    name: doc.name,
    description: doc.description ?? "",
    visibility: doc.visibility,
    defaultBranch: doc.defaultBranch,
    storagePath: doc.storagePath,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoMembershipStore implements MembershipStore {
  async add(m: MembershipRecord): Promise<void> {
    await RepositoryMemberModel.create(m);
  }
  async getRole(repositoryId: string, userId: string): Promise<RepoRole | null> {
    const doc = await RepositoryMemberModel.findOne({ repositoryId, userId });
    return (doc?.role as RepoRole) ?? null;
  }
}

class MongoSessionStore implements SessionStore {
  async create(s: Omit<SessionRecord, "id" | "createdAt">): Promise<SessionRecord> {
    const doc = await SessionModel.create(s);
    return {
      id: doc._id.toString(),
      userId: s.userId,
      refreshTokenHash: s.refreshTokenHash,
      createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
      expiresAt: s.expiresAt,
    };
  }
  async findByHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    const doc = await SessionModel.findOne({ refreshTokenHash });
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      refreshTokenHash: doc.refreshTokenHash,
      createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
      expiresAt: doc.expiresAt.toISOString(),
    };
  }
  async findByUserAndHash(userId: string, refreshTokenHash: string): Promise<SessionRecord | null> {
    const doc = await SessionModel.findOne({ userId, refreshTokenHash });
    if (!doc) return null;
    return {
      id: doc._id.toString(),
      userId: doc.userId.toString(),
      refreshTokenHash: doc.refreshTokenHash,
      createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
      expiresAt: doc.expiresAt.toISOString(),
    };
  }
  async revoke(id: string): Promise<void> {
    await SessionModel.findByIdAndDelete(id);
  }
}

class MongoIssueStore implements IssueStore {
  async create(
    issue: Omit<IssueRecord, "id" | "number" | "createdAt" | "updatedAt">,
  ): Promise<IssueRecord> {
    const count = await IssueModel.countDocuments({ repositoryId: issue.repositoryId });
    const doc = await IssueModel.create({ ...issue, number: count + 1 });
    return toIssueRecord(doc);
  }
  async listByRepository(repositoryId: string): Promise<IssueRecord[]> {
    const docs = await IssueModel.find({ repositoryId }).sort({ number: -1 });
    return docs.map(toIssueRecord);
  }
  async findByRepositoryAndNumber(repositoryId: string, number: number): Promise<IssueRecord | null> {
    const doc = await IssueModel.findOne({ repositoryId, number });
    return doc ? toIssueRecord(doc) : null;
  }
  async update(id: string, patch: Partial<IssueRecord>): Promise<IssueRecord | null> {
    const doc = await IssueModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toIssueRecord(doc) : null;
  }
}

class MongoIssueCommentStore implements IssueCommentStore {
  async create(comment: Omit<IssueCommentRecord, "id" | "createdAt">): Promise<IssueCommentRecord> {
    return toIssueCommentRecord(await IssueCommentModel.create(comment));
  }

  async listByIssue(issueId: string): Promise<IssueCommentRecord[]> {
    return (await IssueCommentModel.find({ issueId }).sort({ createdAt: 1 })).map(toIssueCommentRecord);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toIssueCommentRecord(doc: any): IssueCommentRecord {
  return {
    id: doc._id.toString(),
    issueId: doc.issueId.toString(),
    authorId: doc.authorId.toString(),
    body: doc.body,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toIssueRecord(doc: any): IssueRecord {
  return {
    id: doc._id.toString(),
    repositoryId: doc.repositoryId.toString(),
    number: doc.number,
    title: doc.title,
    body: doc.body ?? "",
    authorId: doc.authorId.toString(),
    state: doc.state,
    assigneeIds: (doc.assigneeIds ?? []).map((a: unknown) => String(a)),
    labels: doc.labels ?? [],
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoPullRequestStore implements PullRequestStore {
  async create(
    pr: Omit<PullRequestRecord, "id" | "number" | "createdAt" | "updatedAt" | "state">,
  ): Promise<PullRequestRecord> {
    const count = await PullRequestModel.countDocuments({ repositoryId: pr.repositoryId });
    const doc = await PullRequestModel.create({ ...pr, number: count + 1, state: "open" });
    return toPrRecord(doc);
  }

  async listByRepository(repositoryId: string): Promise<PullRequestRecord[]> {
    const docs = await PullRequestModel.find({ repositoryId }).sort({ number: -1 });
    return docs.map(toPrRecord);
  }
  async findByRepositoryAndNumber(
    repositoryId: string,
    number: number,
  ): Promise<PullRequestRecord | null> {
    const doc = await PullRequestModel.findOne({ repositoryId, number });
    return doc ? toPrRecord(doc) : null;
  }
  async update(id: string, patch: Partial<PullRequestRecord>): Promise<PullRequestRecord | null> {
    const doc = await PullRequestModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toPrRecord(doc) : null;
  }
}

class MongoPullRequestReviewStore implements PullRequestReviewStore {
  async create(review: Omit<PullRequestReviewRecord, "id" | "createdAt">): Promise<PullRequestReviewRecord> {
    return toPullRequestReviewRecord(await PullRequestReviewModel.create(review));
  }

  async listByPullRequest(pullRequestId: string): Promise<PullRequestReviewRecord[]> {
    return (await PullRequestReviewModel.find({ pullRequestId }).sort({ createdAt: 1 })).map(
      toPullRequestReviewRecord,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPullRequestReviewRecord(doc: any): PullRequestReviewRecord {
  return {
    id: doc._id.toString(),
    pullRequestId: doc.pullRequestId.toString(),
    reviewerId: doc.reviewerId.toString(),
    state: doc.state,
    body: doc.body ?? "",
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPrRecord(doc: any): PullRequestRecord {
  return {
    id: doc._id.toString(),
    repositoryId: doc.repositoryId.toString(),
    number: doc.number,
    title: doc.title,
    body: doc.body ?? "",
    authorId: doc.authorId.toString(),
    sourceBranch: doc.sourceBranch,
    targetBranch: doc.targetBranch,
    state: doc.state,
    mergeCommitHash: doc.mergeCommitHash,
    previewDeploymentId: doc.previewDeploymentId,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoPipelineStore implements PipelineStore {
  async create(p: Omit<PipelineRecord, "id" | "createdAt">): Promise<PipelineRecord> {
    const doc = await PipelineModel.create(p);
    return toPipelineRecord(doc);
  }
  async listByRepository(repositoryId: string): Promise<PipelineRecord[]> {
    const docs = await PipelineModel.find({ repositoryId }).sort({ createdAt: -1 });
    return docs.map(toPipelineRecord);
  }
  async update(id: string, patch: Partial<PipelineRecord>): Promise<PipelineRecord | null> {
    const doc = await PipelineModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toPipelineRecord(doc) : null;
  }
  async findById(id: string): Promise<PipelineRecord | null> {
    const doc = await PipelineModel.findById(id);
    return doc ? toPipelineRecord(doc) : null;
  }
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toPipelineRecord(doc: any): PipelineRecord {
  return {
    id: doc._id.toString(),
    repositoryId: doc.repositoryId.toString(),
    commitHash: doc.commitHash,
    branch: doc.branch,
    status: doc.status,
    trigger: doc.trigger,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    startedAt: doc.startedAt?.toISOString?.(),
    finishedAt: doc.finishedAt?.toISOString?.(),
  };
}

class MongoDeploymentProjectStore implements DeploymentProjectStore {
  async create(
    project: Omit<DeploymentProjectRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<DeploymentProjectRecord> {
    const doc = await DeploymentProjectModel.create(project);
    return toDeploymentProjectRecord(doc);
  }

  async findByRepositoryAndName(repositoryId: string, name: string): Promise<DeploymentProjectRecord | null> {
    const doc = await DeploymentProjectModel.findOne({ repositoryId, name });
    return doc ? toDeploymentProjectRecord(doc) : null;
  }

  async findByRepository(repositoryId: string): Promise<DeploymentProjectRecord[]> {
    const docs = await DeploymentProjectModel.find({ repositoryId }).sort({ createdAt: -1 });
    return docs.map(toDeploymentProjectRecord);
  }

  async update(id: string, patch: Partial<DeploymentProjectRecord>): Promise<DeploymentProjectRecord | null> {
    const doc = await DeploymentProjectModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toDeploymentProjectRecord(doc) : null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDeploymentProjectRecord(doc: any): DeploymentProjectRecord {
  return {
    id: doc._id.toString(),
    repositoryId: doc.repositoryId.toString(),
    name: doc.name,
    slug: doc.slug,
    framework: doc.framework,
    config: {
      framework: doc.config.framework,
      rootDirectory: doc.config.rootDirectory ?? ".",
      installCommand: doc.config.installCommand ?? "",
      buildCommand: doc.config.buildCommand ?? "",
      startCommand: doc.config.startCommand ?? "",
      outputDirectory: doc.config.outputDirectory ?? ".",
      nodeVersion: doc.config.nodeVersion ?? "22",
      environment: doc.config.environment,
    },
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoDeploymentStore implements DeploymentStore {
  async create(deployment: Omit<DeploymentRecord, "id" | "createdAt">): Promise<DeploymentRecord> {
    const doc = await DeploymentModel.create(deployment);
    return toDeploymentRecord(doc);
  }

  async listByRepository(repositoryId: string): Promise<DeploymentRecord[]> {
    const docs = await DeploymentModel.find({ repositoryId }).sort({ createdAt: -1 });
    return docs.map(toDeploymentRecord);
  }

  async listByProject(projectId: string): Promise<DeploymentRecord[]> {
    const docs = await DeploymentModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toDeploymentRecord);
  }

  async findById(id: string): Promise<DeploymentRecord | null> {
    const doc = await DeploymentModel.findById(id);
    return doc ? toDeploymentRecord(doc) : null;
  }

  async update(id: string, patch: Partial<DeploymentRecord>): Promise<DeploymentRecord | null> {
    const doc = await DeploymentModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toDeploymentRecord(doc) : null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDeploymentRecord(doc: any): DeploymentRecord {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    repositoryId: doc.repositoryId.toString(),
    commitHash: doc.commitHash,
    branch: doc.branch,
    environment: doc.environment,
    status: doc.status,
    config: {
      framework: doc.config.framework,
      rootDirectory: doc.config.rootDirectory ?? ".",
      installCommand: doc.config.installCommand ?? "",
      buildCommand: doc.config.buildCommand ?? "",
      startCommand: doc.config.startCommand ?? "",
      outputDirectory: doc.config.outputDirectory ?? ".",
      nodeVersion: doc.config.nodeVersion ?? "22",
      environment: doc.config.environment,
    },
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    startedAt: doc.startedAt?.toISOString?.(),
    finishedAt: doc.finishedAt?.toISOString?.(),
    liveUrl: doc.liveUrl,
    runtimeContainerId: doc.runtimeContainerId,
  };
}

class MongoDeploymentEnvironmentVariableStore implements DeploymentEnvironmentVariableStore {
  async upsert(
    variable: Omit<DeploymentEnvironmentVariableRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<DeploymentEnvironmentVariableRecord> {
    const doc = await DeploymentEnvironmentVariableModel.findOneAndUpdate(
      { projectId: variable.projectId, environment: variable.environment, key: variable.key },
      variable,
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return toDeploymentEnvironmentVariableRecord(doc);
  }

  async list(
    projectId: string,
    environment: DeploymentEnvironmentVariableRecord["environment"],
  ): Promise<DeploymentEnvironmentVariableRecord[]> {
    const docs = await DeploymentEnvironmentVariableModel.find({ projectId, environment }).sort({ key: 1 });
    return docs.map(toDeploymentEnvironmentVariableRecord);
  }

  async find(
    projectId: string,
    environment: DeploymentEnvironmentVariableRecord["environment"],
    key: string,
  ): Promise<DeploymentEnvironmentVariableRecord | null> {
    const doc = await DeploymentEnvironmentVariableModel.findOne({ projectId, environment, key });
    return doc ? toDeploymentEnvironmentVariableRecord(doc) : null;
  }

  async remove(
    projectId: string,
    environment: DeploymentEnvironmentVariableRecord["environment"],
    key: string,
  ): Promise<void> {
    await DeploymentEnvironmentVariableModel.findOneAndDelete({ projectId, environment, key });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDeploymentEnvironmentVariableRecord(doc: any): DeploymentEnvironmentVariableRecord {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    environment: doc.environment,
    key: doc.key,
    ciphertext: doc.ciphertext,
    iv: doc.iv,
    authTag: doc.authTag,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoDeploymentLogStore implements DeploymentLogStore {
  async append(
    deploymentId: string,
    stream: DeploymentLogRecord["stream"],
    content: string,
  ): Promise<DeploymentLogRecord> {
    const doc = await DeploymentLogModel.create({ deploymentId, stream, content });
    return toDeploymentLogRecord(doc);
  }

  async list(deploymentId: string): Promise<DeploymentLogRecord[]> {
    const docs = await DeploymentLogModel.find({ deploymentId }).sort({ createdAt: 1 });
    return docs.map(toDeploymentLogRecord);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDeploymentLogRecord(doc: any): DeploymentLogRecord {
  return {
    id: doc._id.toString(),
    deploymentId: doc.deploymentId.toString(),
    stream: doc.stream,
    content: doc.content,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoDeploymentArtifactStore implements DeploymentArtifactStore {
  async create(
    artifact: Omit<DeploymentArtifactRecord, "id" | "createdAt">,
  ): Promise<DeploymentArtifactRecord> {
    const doc = await DeploymentArtifactModel.create(artifact);
    return toDeploymentArtifactRecord(doc);
  }

  async list(deploymentId: string): Promise<DeploymentArtifactRecord[]> {
    const docs = await DeploymentArtifactModel.find({ deploymentId }).sort({ createdAt: -1 });
    return docs.map(toDeploymentArtifactRecord);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDeploymentArtifactRecord(doc: any): DeploymentArtifactRecord {
  return {
    id: doc._id.toString(),
    deploymentId: doc.deploymentId.toString(),
    name: doc.name,
    type: doc.type,
    reference: doc.reference,
    sizeBytes: doc.sizeBytes,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoDomainStore implements DomainStore {
  async create(domain: Omit<DomainRecord, "id" | "createdAt" | "updatedAt">): Promise<DomainRecord> {
    const doc = await DomainModel.create(domain);
    return toDomainRecord(doc);
  }

  async listByProject(projectId: string): Promise<DomainRecord[]> {
    const docs = await DomainModel.find({ projectId }).sort({ createdAt: -1 });
    return docs.map(toDomainRecord);
  }

  async findByProjectAndDomain(projectId: string, domain: string): Promise<DomainRecord | null> {
    const doc = await DomainModel.findOne({ projectId, domain: domain.toLowerCase() });
    return doc ? toDomainRecord(doc) : null;
  }

  async update(id: string, patch: Partial<DomainRecord>): Promise<DomainRecord | null> {
    const doc = await DomainModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toDomainRecord(doc) : null;
  }

  async delete(id: string): Promise<void> {
    await DomainModel.findByIdAndDelete(id);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toDomainRecord(doc: any): DomainRecord {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    domain: doc.domain,
    verified: doc.verified ?? false,
    verificationToken: doc.verificationToken,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

class MongoManagedDatabaseStore implements ManagedDatabaseStore {
  async create(database: Omit<ManagedDatabaseRecord, "id" | "createdAt" | "updatedAt">): Promise<ManagedDatabaseRecord> {
    const doc = await ManagedDatabaseModel.create(database);
    return toManagedDatabaseRecord(doc);
  }

  async listByRepository(repositoryId: string): Promise<ManagedDatabaseRecord[]> {
    const docs = await ManagedDatabaseModel.find({ repositoryId }).sort({ createdAt: -1 });
    return docs.map(toManagedDatabaseRecord);
  }

  async findById(id: string): Promise<ManagedDatabaseRecord | null> {
    const doc = await ManagedDatabaseModel.findById(id);
    return doc ? toManagedDatabaseRecord(doc) : null;
  }

  async update(id: string, patch: Partial<ManagedDatabaseRecord>): Promise<ManagedDatabaseRecord | null> {
    const doc = await ManagedDatabaseModel.findByIdAndUpdate(id, patch, { new: true });
    return doc ? toManagedDatabaseRecord(doc) : null;
  }

  async delete(id: string): Promise<void> {
    await ManagedDatabaseModel.findByIdAndDelete(id);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toManagedDatabaseRecord(doc: any): ManagedDatabaseRecord {
  return {
    id: doc._id.toString(),
    projectId: doc.projectId.toString(),
    repositoryId: doc.repositoryId.toString(),
    environment: doc.environment,
    name: doc.name,
    engine: doc.engine,
    status: doc.status,
    host: doc.host,
    port: doc.port,
    databaseName: doc.databaseName,
    username: doc.username,
    ciphertext: doc.ciphertext,
    iv: doc.iv,
    authTag: doc.authTag,
    containerId: doc.containerId,
    createdAt: doc.createdAt?.toISOString?.() ?? new Date().toISOString(),
    updatedAt: doc.updatedAt?.toISOString?.() ?? new Date().toISOString(),
  };
}

export function createMongoStores(): Stores {
  return {
    users: new MongoUserStore(),
    userPreferences: new MongoUserPreferencesStore(),
    projectBoards: new MongoProjectBoardStore(),
    packages: new MongoPackageEntryStore(),
    sshKeys: new MongoSshKeyStore(),
    personalAccessTokens: new MongoPersonalAccessTokenStore(),
    repositories: new MongoRepositoryStore(),
    memberships: new MongoMembershipStore(),
    sessions: new MongoSessionStore(),
    issues: new MongoIssueStore(),
    issueComments: new MongoIssueCommentStore(),
    pullRequests: new MongoPullRequestStore(),
    pullRequestReviews: new MongoPullRequestReviewStore(),
    pipelines: new MongoPipelineStore(),
    deploymentProjects: new MongoDeploymentProjectStore(),
    deployments: new MongoDeploymentStore(),
    deploymentEnvironmentVariables: new MongoDeploymentEnvironmentVariableStore(),
    deploymentLogs: new MongoDeploymentLogStore(),
    deploymentArtifacts: new MongoDeploymentArtifactStore(),
    domains: new MongoDomainStore(),
    managedDatabases: new MongoManagedDatabaseStore(),
  };
}
