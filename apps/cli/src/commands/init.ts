import { initRepository } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { fail } from "../utils/context.js";

export async function initCommand(): Promise<void> {
  try {
    const paths = await initRepository(process.cwd());
    console.log(green(`Initialized empty CodeOrbit repository in ${paths.codeorbitDir}`));
    console.log(cyan("Default branch: main"));
  } catch (err) {
    fail((err as Error).message);
  }
}
