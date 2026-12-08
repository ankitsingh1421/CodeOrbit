import { createInterface } from "node:readline";
import { saveCredentials, loadCredentials, clearCredentials } from "../utils/credentials.js";
import { green, cyan, red, gray } from "../utils/colors.js";
import { fail } from "../utils/context.js";

/**
 * Reads exactly two lines (username, password) from stdin.
 *
 * NOTE on why this isn't `readline/promises`' `rl.question()` called
 * twice: that pattern silently breaks against piped/non-TTY stdin (e.g.
 * `printf "user\npass\n" | orbit login`, or any CI environment). Once
 * stdin reaches EOF, a second `question()` call on the same interface
 * never resolves — Node has nothing left to do, so the process exits
 * (successfully, no error!) with the second prompt's promise silently
 * abandoned. This is a real, reproducible Node.js readline/promises
 * limitation (confirmed with `node --trace-warnings` showing "unsettled
 * top-level await" against readline internals), not a hypothetical edge
 * case — an early version of this function shipped with exactly that bug.
 * Reading via the interface's async iterator instead (one line per
 * iteration) handles both interactive TTY input and piped/EOF-terminated
 * input identically and correctly.
 */
async function readTwoLines(prompt1: string, prompt2: string): Promise<[string, string]> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  const lines: string[] = [];
  process.stdout.write(prompt1);
  try {
    for await (const line of rl) {
      lines.push(line.trim());
      if (lines.length === 1) process.stdout.write(prompt2);
      if (lines.length === 2) break;
    }
  } finally {
    rl.close();
  }
  process.stdout.write("\n");
  return [lines[0] ?? "", lines[1] ?? ""];
}

export async function loginCommand(options: { server?: string }): Promise<void> {
  const baseUrl =
    options.server ??
    process.env.CODEORBIT_API_URL ??
    process.env.API_BASE_URL ??
    "http://localhost:4000";
  console.log(cyan(`Logging in to ${baseUrl}`));

  // Real masked-input (no echoed characters) needs raw-mode TTY handling
  // that isn't reliably available in every terminal/CI context; this
  // accepts plain visible input, documented as a known limitation
  // (production CLIs typically use a library like `prompts` for this).
  const [username, password] = await readTwoLines("Username or email: ", "Password: ");

  try {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login: username, password }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      fail(`fatal: login failed — ${body?.error?.message ?? res.statusText}`);
    }
    const data = (await res.json()) as {
      accessToken: string;
      refreshToken: string;
      user: { username: string };
    };
    await saveCredentials({
      baseUrl,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      username: data.user.username,
    });
    console.log(green(`Logged in as ${data.user.username}`));
  } catch (err) {
    fail(`fatal: could not reach ${baseUrl}: ${(err as Error).message}`);
  }
}

export async function logoutCommand(): Promise<void> {
  await clearCredentials();
  console.log(green("Logged out."));
}

export async function whoamiCommand(): Promise<void> {
  const creds = await loadCredentials();
  if (!creds) {
    console.log(red("Not logged in. Run 'orbit login' first."));
    return;
  }
  console.log(`${creds.username} ${gray(`(${creds.baseUrl})`)}`);
}
