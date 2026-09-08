import { add } from "@codeorbit/git-engine";
import { green } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function addCommand(targets: string[]): Promise<void> {
  const paths = await requireRepository();
  if (targets.length === 0) {
    fail("Nothing specified, nothing added.\nHint: use 'orbit add .' to add all files.");
  }
  try {
    const staged = await add(paths, targets);
    if (staged.length === 0) {
      console.log("No files matched.");
      return;
    }
    for (const file of staged) {
      console.log(green(`add '${file}'`));
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
