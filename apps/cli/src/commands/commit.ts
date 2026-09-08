import { commit } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { requireRepository, resolveIdentity, fail } from "../utils/context.js";

export async function commitCommand(message: string | undefined): Promise<void> {
  const paths = await requireRepository();
  if (!message) {
    fail("fatal: no commit message provided.\nHint: use orbit commit -m \"message\"");
  }
  try {
    const hash = await commit(paths, { message, author: resolveIdentity() });
    console.log(green(`[commit ${hash.slice(0, 8)}] ${message}`));
    console.log(cyan(`  ${hash}`));
  } catch (err) {
    fail((err as Error).message);
  }
}
