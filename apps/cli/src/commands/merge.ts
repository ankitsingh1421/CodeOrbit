import { merge } from "@codeorbit/git-engine";
import { green, yellow, red, gray } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

declare const console: { log(message?: unknown, ...optionalParams: unknown[]): void };
declare const process: { exitCode?: number };

export async function mergeCommand(branch: string): Promise<void> {
  const paths = await requireRepository();
  try {
    const result = await merge(paths, branch);

    switch (result.kind) {
      case "up-to-date":
        console.log(gray("Already up to date."));
        break;
      case "fast-forward":
        console.log(green(`Fast-forward merge to ${result.commitHash?.slice(0, 8)}`));
        break;
      case "merged":
        console.log(green(`Merge made (3-way): ${result.commitHash?.slice(0, 8)}`));
        break;
      case "conflict":
        console.log(red("Automatic merge failed; fix conflicts and then commit the result."));
        console.log(yellow("Unmerged paths:"));
        for (const f of result.conflicts ?? []) {
          console.log(red(`\tboth modified:   ${f}`));
        }
        console.log(gray('\nAfter resolving: orbit add <file>  then  orbit commit -m "Resolve merge conflict"'));
        process.exitCode = 1;
        break;
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
