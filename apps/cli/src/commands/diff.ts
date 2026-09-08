import { diffWorkingVsIndex, diffStagedVsHead, diffAgainstCommit, formatDiff } from "@codeorbit/git-engine";
import { green, red, gray, cyan } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";

function printFileDiffs(diffs: { path: string; ops: { type: string; line: string }[] }[]): void {
  if (diffs.length === 0) {
    console.log(gray("No differences."));
    return;
  }
  for (const file of diffs) {
    console.log(cyan(`diff --orbit a/${file.path} b/${file.path}`));
    const rendered = formatDiff(file.ops as never);
    for (const line of rendered.split("\n")) {
      if (line.startsWith("+")) console.log(green(line));
      else if (line.startsWith("-")) console.log(red(line));
      else console.log(gray(line));
    }
  }
}

export async function diffCommand(ref: string | undefined, options: { staged?: boolean }): Promise<void> {
  const paths = await requireRepository();
  try {
    if (options.staged) {
      printFileDiffs(await diffStagedVsHead(paths));
    } else if (ref) {
      printFileDiffs(await diffAgainstCommit(paths, ref));
    } else {
      printFileDiffs(await diffWorkingVsIndex(paths));
    }
  } catch (err) {
    fail((err as Error).message);
  }
}
