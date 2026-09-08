import { checkout } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function checkoutCommand(
  target: string,
  options: { b?: boolean; force?: boolean },
): Promise<void> {
  const paths = await requireRepository();
  try {
    await checkout(paths, target, { createNew: options.b, force: options.force });
    if (options.b) {
      console.log(green(`Switched to a new branch '${target}'`));
    } else {
      console.log(cyan(`Switched to branch '${target}'`));
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
