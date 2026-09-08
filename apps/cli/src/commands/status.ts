import { status, currentBranch, isMerging } from "@codeorbit/git-engine";
import { green, red, cyan, gray } from "../utils/colors.js";
import { requireRepository } from "../utils/context.js";

/**
 * Renders `orbit status` in a layout deliberately close to real Git's, so
 * the concepts (staged vs unstaged vs untracked) read the same way.
 */
export async function statusCommand(): Promise<void> {
  const paths = await requireRepository();
  const branch = await currentBranch(paths.codeorbitDir);
  const merging = await isMerging(paths);
  const s = await status(paths);

  console.log(cyan(`On branch ${branch ?? "(detached HEAD)"}`));
  if (merging) {
    console.log(red("You have unmerged paths."));
    console.log(gray("  (fix conflicts and run \"orbit add <file>\" then \"orbit commit\")"));
  }
  console.log();

  const hasStaged =
    s.staged.added.length || s.staged.modified.length || s.staged.deleted.length;
  if (hasStaged) {
    console.log("Changes to be committed:");
    for (const f of s.staged.added) console.log(green(`\tnew file:   ${f}`));
    for (const f of s.staged.modified) console.log(green(`\tmodified:   ${f}`));
    for (const f of s.staged.deleted) console.log(green(`\tdeleted:    ${f}`));
    console.log();
  }

  const hasNotStaged = s.notStaged.modified.length || s.notStaged.deleted.length;
  if (hasNotStaged) {
    console.log("Changes not staged for commit:");
    for (const f of s.notStaged.modified) console.log(red(`\tmodified:   ${f}`));
    for (const f of s.notStaged.deleted) console.log(red(`\tdeleted:    ${f}`));
    console.log();
  }

  if (s.untracked.length) {
    console.log("Untracked files:");
    for (const f of s.untracked) console.log(red(`\t${f}`));
    console.log();
  }

  if (s.isClean) {
    console.log(green("nothing to commit, working tree clean"));
  }
}
