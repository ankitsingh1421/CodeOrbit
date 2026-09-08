import { createBranch, deleteBranch, listBranchesWithHead } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function branchCommand(
  name: string | undefined,
  options: { delete?: string },
): Promise<void> {
  const paths = await requireRepository();

  try {
    if (options.delete) {
      await deleteBranch(paths, options.delete);
      console.log(green(`Deleted branch ${options.delete}`));
      return;
    }

    if (name) {
      await createBranch(paths, name);
      console.log(green(`Created branch '${name}'`));
      return;
    }

    // No args -> list branches, current one marked with "*"
    const branches = await listBranchesWithHead(paths);
    if (branches.length === 0) {
      console.log("No branches yet — make your first commit.");
      return;
    }
    for (const b of branches) {
      const marker = b.current ? cyan("* ") : "  ";
      const label = b.current ? green(b.name) : b.name;
      console.log(`${marker}${label}`);
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
