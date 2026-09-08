import type {
  Stores,
  UserStore,
  UserRecord,
  RepositoryStore,
  RepositoryRecord,
  MembershipStore,
  MembershipRecord,
  RepoRole,
  SessionStore,
  SessionRecord,
  IssueStore,
  IssueRecord,
  PullRequestStore,
  PullRequestRecord,
  PipelineStore,
  PipelineRecord,
} from "../interfaces.js";
import {
  UserModel,
  RepositoryModel,
  RepositoryMemberModel,
  SessionModel,
  IssueModel,
  PullRequestModel,
  PipelineModel,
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

export function createMongoStores(): Stores {
  return {
    users: new MongoUserStore(),
    repositories: new MongoRepositoryStore(),
    memberships: new MongoMembershipStore(),
    sessions: new MongoSessionStore(),
    issues: new MongoIssueStore(),
    pullRequests: new MongoPullRequestStore(),
    pipelines: new MongoPipelineStore(),
  };
}
