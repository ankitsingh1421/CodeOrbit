import { randomUUID } from "node:crypto";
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

/**
 * In-memory implementations of every store interface — no database
 * required. Used by the API's test suite (see src/__tests__) so route and
 * service logic can be verified quickly and deterministically, and also
 * usable for local demos without standing up MongoDB.
 *
 * This is a legitimate architectural pattern (the "repository pattern"),
 * not a testing shortcut bolted on afterward: services never import these
 * or the Mongo equivalents directly, they receive a `Stores` object.
 */

class MemoryUserStore implements UserStore {
  private byId = new Map<string, UserRecord>();

  async create(user: Omit<UserRecord, "id" | "createdAt">): Promise<UserRecord> {
    const record: UserRecord = { ...user, id: randomUUID(), createdAt: new Date().toISOString() };
    this.byId.set(record.id, record);
    return record;
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    for (const u of this.byId.values()) if (u.username === username) return u;
    return null;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    for (const u of this.byId.values()) if (u.email === email) return u;
    return null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    return this.byId.get(id) ?? null;
  }
}

class MemoryRepositoryStore implements RepositoryStore {
  private byId = new Map<string, RepositoryRecord>();

  async create(
    repo: Omit<RepositoryRecord, "id" | "createdAt" | "updatedAt">,
  ): Promise<RepositoryRecord> {
    const now = new Date().toISOString();
    const record: RepositoryRecord = { ...repo, id: randomUUID(), createdAt: now, updatedAt: now };
    this.byId.set(record.id, record);
    return record;
  }

  async findByOwnerAndName(owner: string, name: string): Promise<RepositoryRecord | null> {
    for (const r of this.byId.values()) if (r.owner === owner && r.name === name) return r;
    return null;
  }

  async listByOwner(owner: string): Promise<RepositoryRecord[]> {
    return [...this.byId.values()].filter((r) => r.owner === owner);
  }

  async delete(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

class MemoryMembershipStore implements MembershipStore {
  private roles = new Map<string, RepoRole>(); // key: `${repoId}:${userId}`

  async add(m: MembershipRecord): Promise<void> {
    this.roles.set(`${m.repositoryId}:${m.userId}`, m.role);
  }

  async getRole(repositoryId: string, userId: string): Promise<RepoRole | null> {
    return this.roles.get(`${repositoryId}:${userId}`) ?? null;
  }
}

class MemorySessionStore implements SessionStore {
  private byId = new Map<string, SessionRecord>();

  async create(s: Omit<SessionRecord, "id" | "createdAt">): Promise<SessionRecord> {
    const record: SessionRecord = { ...s, id: randomUUID(), createdAt: new Date().toISOString() };
    this.byId.set(record.id, record);
    return record;
  }

  async findByHash(refreshTokenHash: string): Promise<SessionRecord | null> {
    for (const s of this.byId.values()) {
      if (s.refreshTokenHash === refreshTokenHash) return s;
    }
    return null;
  }

  async findByUserAndHash(userId: string, refreshTokenHash: string): Promise<SessionRecord | null> {
    for (const s of this.byId.values()) {
      if (s.userId === userId && s.refreshTokenHash === refreshTokenHash) return s;
    }
    return null;
  }

  async revoke(id: string): Promise<void> {
    this.byId.delete(id);
  }
}

class MemoryIssueStore implements IssueStore {
  private byId = new Map<string, IssueRecord>();
  private nextNumber = new Map<string, number>();

  async create(
    issue: Omit<IssueRecord, "id" | "number" | "createdAt" | "updatedAt">,
  ): Promise<IssueRecord> {
    const now = new Date().toISOString();
    const number = (this.nextNumber.get(issue.repositoryId) ?? 0) + 1;
    this.nextNumber.set(issue.repositoryId, number);
    const record: IssueRecord = { ...issue, id: randomUUID(), number, createdAt: now, updatedAt: now };
    this.byId.set(record.id, record);
    return record;
  }

  async listByRepository(repositoryId: string): Promise<IssueRecord[]> {
    return [...this.byId.values()]
      .filter((i) => i.repositoryId === repositoryId)
      .sort((a, b) => b.number - a.number);
  }

  async findByRepositoryAndNumber(repositoryId: string, number: number): Promise<IssueRecord | null> {
    for (const i of this.byId.values()) {
      if (i.repositoryId === repositoryId && i.number === number) return i;
    }
    return null;
  }

  async update(id: string, patch: Partial<IssueRecord>): Promise<IssueRecord | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.byId.set(id, updated);
    return updated;
  }
}

class MemoryPullRequestStore implements PullRequestStore {
  private byId = new Map<string, PullRequestRecord>();
  private nextNumber = new Map<string, number>();

  async create(
    pr: Omit<PullRequestRecord, "id" | "number" | "createdAt" | "updatedAt" | "state">,
  ): Promise<PullRequestRecord> {
    const now = new Date().toISOString();
    const number = (this.nextNumber.get(pr.repositoryId) ?? 0) + 1;
    this.nextNumber.set(pr.repositoryId, number);
    const record: PullRequestRecord = {
      ...pr,
      id: randomUUID(),
      number,
      state: "open",
      createdAt: now,
      updatedAt: now,
    };
    this.byId.set(record.id, record);
    return record;
  }

  async listByRepository(repositoryId: string): Promise<PullRequestRecord[]> {
    return [...this.byId.values()]
      .filter((p) => p.repositoryId === repositoryId)
      .sort((a, b) => b.number - a.number);
  }

  async findByRepositoryAndNumber(
    repositoryId: string,
    number: number,
  ): Promise<PullRequestRecord | null> {
    for (const p of this.byId.values()) {
      if (p.repositoryId === repositoryId && p.number === number) return p;
    }
    return null;
  }

  async update(id: string, patch: Partial<PullRequestRecord>): Promise<PullRequestRecord | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.byId.set(id, updated);
    return updated;
  }
}

class MemoryPipelineStore implements PipelineStore {
  private byId = new Map<string, PipelineRecord>();

  async create(p: Omit<PipelineRecord, "id" | "createdAt">): Promise<PipelineRecord> {
    const record: PipelineRecord = { ...p, id: randomUUID(), createdAt: new Date().toISOString() };
    this.byId.set(record.id, record);
    return record;
  }

  async listByRepository(repositoryId: string): Promise<PipelineRecord[]> {
    return [...this.byId.values()].filter((p) => p.repositoryId === repositoryId);
  }

  async update(id: string, patch: Partial<PipelineRecord>): Promise<PipelineRecord | null> {
    const existing = this.byId.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch };
    this.byId.set(id, updated);
    return updated;
  }

  async findById(id: string): Promise<PipelineRecord | null> {
    return this.byId.get(id) ?? null;
  }
}

export function createMemoryStores(): Stores {
  return {
    users: new MemoryUserStore(),
    repositories: new MemoryRepositoryStore(),
    memberships: new MemoryMembershipStore(),
    sessions: new MemorySessionStore(),
    issues: new MemoryIssueStore(),
    pullRequests: new MemoryPullRequestStore(),
    pipelines: new MemoryPipelineStore(),
  };
}
