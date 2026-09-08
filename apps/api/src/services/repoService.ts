import path from "node:path";
import { rm } from "node:fs/promises";
import { initRepository, repoPaths, type RepoPaths } from "@codeorbit/git-engine";
import type { Stores, RepositoryRecord, RepoRole } from "../repositories/interfaces.js";
import type { Env } from "../config/env.js";

export class RepoError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const REPO_NAME_RE = /^[a-zA-Z0-9_.-]{1,100}$/;

/** Role hierarchy for authorization checks — index = privilege level. */
const ROLE_RANK: Record<RepoRole, number> = {
  read: 0,
  write: 1,
  maintain: 2,
  admin: 3,
  owner: 4,
};

export function createRepoService(stores: Stores, env: Env) {
  function storagePathFor(owner: string, name: string): string {
    // path.join + a strict name regex is our path-traversal defense: no
    // "..", "/", or null bytes can ever reach the filesystem layer,
    // because REPO_NAME_RE (checked in createRepository) rejects them
    // before this function is ever called with untrusted input.
    return path.resolve(env.storageRoot, "repos", owner, name);
  }

  async function createRepository(
    ownerUsername: string,
    ownerId: string,
    input: { name: string; description?: string; visibility?: "public" | "private" },
  ): Promise<RepositoryRecord> {
    if (!REPO_NAME_RE.test(input.name)) {
      throw new RepoError(
        "Repository name may only contain letters, numbers, '.', '_', '-'.",
        "INVALID_REPO_NAME",
        400,
      );
    }
    const existing = await stores.repositories.findByOwnerAndName(ownerUsername, input.name);
    if (existing) {
      throw new RepoError("A repository with this name already exists.", "REPO_EXISTS", 409);
    }

    const storagePath = storagePathFor(ownerUsername, input.name);
    await initRepository(storagePath);

    const repo = await stores.repositories.create({
      owner: ownerUsername,
      name: input.name,
      description: input.description ?? "",
      visibility: input.visibility ?? "public",
      defaultBranch: "main",
      storagePath,
    });

    await stores.memberships.add({ repositoryId: repo.id, userId: ownerId, role: "owner" });
    return repo;
  }

  async function getRepository(owner: string, name: string): Promise<RepositoryRecord> {
    const repo = await stores.repositories.findByOwnerAndName(owner, name);
    if (!repo) throw new RepoError("Repository not found.", "REPOSITORY_NOT_FOUND", 404);
    return repo;
  }

  async function deleteRepository(repo: RepositoryRecord): Promise<void> {
    await stores.repositories.delete(repo.id);
    await rm(repo.storagePath, { recursive: true, force: true });
  }

  /**
   * Authorization: public repos are readable by anyone (including
   * anonymous requests, userId === null); everything else requires an
   * explicit membership role at or above `required`. This is the
   * `repositoryAccess` middleware's core logic, extracted here so it's
   * unit-testable without spinning up Express.
   */
  async function checkAccess(
    repo: RepositoryRecord,
    userId: string | null,
    required: RepoRole,
    username: string | null = null,
  ): Promise<boolean> {
    if (repo.visibility === "public" && required === "read") return true;
    if (!userId) return false;
    if (repo.owner === username) return ROLE_RANK.owner >= ROLE_RANK[required];
    const role = await stores.memberships.getRole(repo.id, userId);
    if (!role) return false;
    return ROLE_RANK[role] >= ROLE_RANK[required];
  }

  function engineRepoPaths(repo: RepositoryRecord): RepoPaths {
    return repoPaths(repo.storagePath);
  }

  async function listRepositories(
    ownerUsername: string,
    requesterId: string | null,
  ): Promise<RepositoryRecord[]> {
    const all = await stores.repositories.listByOwner(ownerUsername);
    const visible: RepositoryRecord[] = [];
    for (const repo of all) {
      if (await checkAccess(repo, requesterId, "read")) visible.push(repo);
    }
    return visible;
  }

  return {
    createRepository,
    getRepository,
    deleteRepository,
    checkAccess,
    engineRepoPaths,
    listRepositories,
  };
}

export type RepoService = ReturnType<typeof createRepoService>;
