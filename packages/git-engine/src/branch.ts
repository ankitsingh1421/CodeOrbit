import type { RepoPaths } from "./repository.js";
import { currentBranch, listBranches, readBranchRef, writeBranchRef, deleteBranchRef, resolveHead } from "./refs.js";

export async function createBranch(paths: RepoPaths, name: string): Promise<void> {
  const existing = await readBranchRef(paths.codeorbitDir, name);
  if (existing) {
    throw new Error(`fatal: branch '${name}' already exists`);
  }
  const head = await resolveHead(paths.codeorbitDir);
  if (!head) {
    throw new Error("fatal: cannot create a branch before the first commit");
  }
  await writeBranchRef(paths.codeorbitDir, name, head);
}

export async function deleteBranch(paths: RepoPaths, name: string): Promise<void> {
  const active = await currentBranch(paths.codeorbitDir);
  if (active === name) {
    throw new Error(`fatal: cannot delete branch '${name}' — it is currently checked out`);
  }
  const existing = await readBranchRef(paths.codeorbitDir, name);
  if (!existing) {
    throw new Error(`fatal: branch '${name}' not found`);
  }
  await deleteBranchRef(paths.codeorbitDir, name);
}

export interface BranchListEntry {
  name: string;
  hash: string;
  current: boolean;
}

export async function listBranchesWithHead(paths: RepoPaths): Promise<BranchListEntry[]> {
  const names = await listBranches(paths.codeorbitDir);
  const active = await currentBranch(paths.codeorbitDir);
  const out: BranchListEntry[] = [];
  for (const name of names) {
    const hash = await readBranchRef(paths.codeorbitDir, name);
    out.push({ name, hash: hash ?? "", current: name === active });
  }
  return out;
}
