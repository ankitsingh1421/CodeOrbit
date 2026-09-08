export type DiffOp = { type: "equal" | "add" | "remove"; line: string };

/**
 * Line-level diff using the classic dynamic-programming Longest Common
 * Subsequence (LCS) algorithm: build an (n+1) x (m+1) table of LCS lengths,
 * then walk it backwards to emit equal/add/remove operations.
 *
 * O(n*m) time and space — perfectly fine for the file sizes a college
 * project needs to diff, and it's the textbook algorithm every course
 * covers, which makes it an easy thing to explain and derive on a
 * whiteboard in an interview (as opposed to Git's real Myers-diff, which
 * is faster but far more involved to explain from scratch).
 */
export function diffLines(oldText: string, newText: string): DiffOp[] {
  const a = oldText.length ? oldText.split("\n") : [];
  const b = newText.length ? newText.split("\n") : [];
  const n = a.length;
  const m = b.length;

  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: "equal", line: a[i] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      ops.push({ type: "remove", line: a[i] });
      i++;
    } else {
      ops.push({ type: "add", line: b[j] });
      j++;
    }
  }
  while (i < n) ops.push({ type: "remove", line: a[i++] });
  while (j < m) ops.push({ type: "add", line: b[j++] });

  return ops;
}

/** Renders diff ops as a compact unified-diff-style string ("+"/"-"/" "
 * prefixed lines) — enough to be readable in a terminal without pulling in
 * a full unified-diff-with-hunk-headers implementation. */
export function formatDiff(ops: DiffOp[]): string {
  return ops
    .map((op) => {
      const prefix = op.type === "add" ? "+" : op.type === "remove" ? "-" : " ";
      return `${prefix}${op.line}`;
    })
    .join("\n");
}
