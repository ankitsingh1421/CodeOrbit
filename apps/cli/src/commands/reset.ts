import { resetMixed, resetFile, resetHard } from "@codeorbit/git-engine";
import { green, yellow } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function resetCommand(
  target: string | undefined,
  options: { hard?: boolean },
): Promise<void> {
  const paths = await requireRepository();
  try {
    if (options.hard) {
      const hash = await resetHard(paths, target);
      console.log(yellow(`HEAD is now at ${hash.slice(0, 8)} (working tree and index reset)`));
      return;
    }
    if (target) {
      await resetFile(paths, target);
      console.log(green(`Unstaged '${target}'`));
      return;
    }
    await resetMixed(paths);
    console.log(green("Unstaged all changes (index reset to HEAD)"));
  } catch (err) {
    fail((err as Error).message);
  }
}
