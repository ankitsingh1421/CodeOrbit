import { log } from "@codeorbit/git-engine";
import { yellow, gray } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

export async function logCommand(options: { oneline?: boolean }): Promise<void> {
  const paths = await requireRepository();
  try {
    const entries = await log(paths);
    if (entries.length === 0) {
      console.log(gray("No commits yet."));
      return;
    }

    if (options.oneline) {
      for (const entry of entries) {
        const firstLine = entry.data.message.split("\n")[0];
        console.log(`${yellow(entry.hash.slice(0, 8))} ${firstLine}`);
      }
      return;
    }

    for (const entry of entries) {
      console.log(yellow(`commit ${entry.hash}`));
      if (entry.data.parent2) {
        console.log(gray(`Merge: ${entry.data.parent?.slice(0, 8)} ${entry.data.parent2.slice(0, 8)}`));
      }
      console.log(`Author: ${entry.data.author.name} <${entry.data.author.email}>`);
      console.log(`Date:   ${new Date(entry.data.author.timestamp * 1000).toString()}`);
      console.log();
      for (const line of entry.data.message.split("\n")) {
        console.log(`    ${line}`);
      }
      console.log();
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
