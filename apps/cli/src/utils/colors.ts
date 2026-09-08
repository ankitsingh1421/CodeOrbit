/**
 * Minimal ANSI color helper — no dependency needed for a handful of SGR
 * codes. Kept in the CLI (not the engine) because coloring is a
 * presentation concern; the engine returns plain data structures and knows
 * nothing about terminals.
 */
const CODES = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
  bold: "\x1b[1m",
};

function wrap(code: string, text: string): string {
  // Respect NO_COLOR / non-TTY output (e.g. piping to a file or CI logs).
  if (process.env.NO_COLOR || !process.stdout.isTTY) return text;
  return `${code}${text}${CODES.reset}`;
}

export const red = (t: string): string => wrap(CODES.red, t);
export const green = (t: string): string => wrap(CODES.green, t);
export const yellow = (t: string): string => wrap(CODES.yellow, t);
export const cyan = (t: string): string => wrap(CODES.cyan, t);
export const gray = (t: string): string => wrap(CODES.gray, t);
export const bold = (t: string): string => wrap(CODES.bold, t);
