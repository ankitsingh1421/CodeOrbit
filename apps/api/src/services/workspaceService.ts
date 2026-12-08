import type { PackageEntryRecord, ProjectBoardRecord, Stores } from "../repositories/interfaces.js";

export class WorkspaceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const projectStatuses: ProjectBoardRecord["status"][] = ["Planned", "In progress", "Done"];
const ecosystems: PackageEntryRecord["ecosystem"][] = ["npm", "Container"];
const visibilities: PackageEntryRecord["visibility"][] = ["Public", "Private"];

function requireTitle(value: string) {
  const title = value.trim();
  if (!title || title.length > 100) {
    throw new WorkspaceError("Project name must be between 1 and 100 characters.", "INVALID_PROJECT", 400);
  }
  return title;
}

export function createWorkspaceService(stores: Stores) {
  async function listProjects(userId: string) {
    return stores.projectBoards.listByUser(userId);
  }

  async function createProject(
    userId: string,
    input: { title: string; description?: string; status?: ProjectBoardRecord["status"] },
  ) {
    if (input.status && !projectStatuses.includes(input.status)) {
      throw new WorkspaceError("Unknown project status.", "INVALID_PROJECT_STATUS", 400);
    }
    return stores.projectBoards.create({
      userId,
      title: requireTitle(input.title),
      description: (input.description ?? "").trim().slice(0, 500),
      status: input.status ?? "Planned",
    });
  }

  async function updateProject(
    userId: string,
    id: string,
    patch: Partial<Pick<ProjectBoardRecord, "title" | "description" | "status">>,
  ) {
    const current = await stores.projectBoards.findByIdAndUser(id, userId);
    if (!current) throw new WorkspaceError("Project not found.", "PROJECT_NOT_FOUND", 404);
    if (patch.status && !projectStatuses.includes(patch.status)) {
      throw new WorkspaceError("Unknown project status.", "INVALID_PROJECT_STATUS", 400);
    }
    const updated = await stores.projectBoards.update(id, userId, {
      ...(patch.title !== undefined ? { title: requireTitle(patch.title) } : {}),
      ...(patch.description !== undefined ? { description: patch.description.trim().slice(0, 500) } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
    });
    if (!updated) throw new WorkspaceError("Project not found.", "PROJECT_NOT_FOUND", 404);
    return updated;
  }

  async function deleteProject(userId: string, id: string) {
    const project = await stores.projectBoards.findByIdAndUser(id, userId);
    if (!project) throw new WorkspaceError("Project not found.", "PROJECT_NOT_FOUND", 404);
    await stores.projectBoards.delete(id, userId);
  }

  async function listPackages(userId: string) {
    return stores.packages.listByUser(userId);
  }

  async function listPublicPackages(username: string) {
    const user = await stores.users.findByUsername(username);
    if (!user) throw new WorkspaceError("User not found.", "USER_NOT_FOUND", 404);
    return (await stores.packages.listByUser(user.id)).filter((entry) => entry.visibility === "Public");
  }

  async function createPackage(
    userId: string,
    input: Omit<PackageEntryRecord, "id" | "userId" | "createdAt" | "updatedAt">,
  ) {
    return stores.packages.create({ userId, ...validatePackage(input) });
  }

  async function updatePackage(
    userId: string,
    id: string,
    patch: Partial<Omit<PackageEntryRecord, "id" | "userId" | "createdAt" | "updatedAt">>,
  ) {
    const current = await stores.packages.findByIdAndUser(id, userId);
    if (!current) throw new WorkspaceError("Package entry not found.", "PACKAGE_NOT_FOUND", 404);
    const updated = await stores.packages.update(id, userId, validatePackage({ ...current, ...patch }));
    if (!updated) throw new WorkspaceError("Package entry not found.", "PACKAGE_NOT_FOUND", 404);
    return updated;
  }

  async function deletePackage(userId: string, id: string) {
    const entry = await stores.packages.findByIdAndUser(id, userId);
    if (!entry) throw new WorkspaceError("Package entry not found.", "PACKAGE_NOT_FOUND", 404);
    await stores.packages.delete(id, userId);
  }

  async function listPublicProjects(username: string) {
    const user = await stores.users.findByUsername(username);
    if (!user) throw new WorkspaceError("User not found.", "USER_NOT_FOUND", 404);
    return stores.projectBoards.listByUser(user.id);
  }

  function validatePackage(input: Partial<Omit<PackageEntryRecord, "id" | "userId" | "createdAt" | "updatedAt">>) {
    const name = input.name?.trim();
    const version = input.version?.trim();
    if (
      !name ||
      name.length > 100 ||
      !version ||
      !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version) ||
      !input.ecosystem ||
      !ecosystems.includes(input.ecosystem) ||
      !input.visibility ||
      !visibilities.includes(input.visibility)
    ) {
      throw new WorkspaceError("Provide a valid package name, version, ecosystem, and visibility.", "INVALID_PACKAGE", 400);
    }
    return {
      name,
      version,
      ecosystem: input.ecosystem,
      visibility: input.visibility,
      description: (input.description ?? "").trim().slice(0, 500),
    };
  }

  return {
    listProjects,
    listPublicProjects,
    createProject,
    updateProject,
    deleteProject,
    listPackages,
    listPublicPackages,
    createPackage,
    updatePackage,
    deletePackage,
  };
}

export type WorkspaceService = ReturnType<typeof createWorkspaceService>;
