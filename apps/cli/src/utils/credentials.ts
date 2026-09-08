import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";

/**
 * `orbit login` / `orbit logout` / `orbit whoami` credential storage.
 *
 * Stored at ~/.orbit/credentials.json — deliberately OUTSIDE any repository
 * (never in .codeorbit/config, which could accidentally be pushed/shared)
 * and file-permissioned 0600 so only the current user can read it. This is
 * the CLI equivalent of a browser's httpOnly cookie: the token lives on
 * disk, not in shell history or a dotfile that gets committed.
 */
export interface StoredCredentials {
  baseUrl: string;
  accessToken: string;
  refreshToken: string;
  username: string;
}

function credentialsPath(): string {
  return path.join(homedir(), ".orbit", "credentials.json");
}

export async function saveCredentials(creds: StoredCredentials): Promise<void> {
  const file = credentialsPath();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(creds, null, 2) + "\n", { mode: 0o600 });
}

export async function loadCredentials(): Promise<StoredCredentials | null> {
  try {
    const raw = await readFile(credentialsPath(), "utf8");
    return JSON.parse(raw) as StoredCredentials;
  } catch {
    return null;
  }
}

export async function clearCredentials(): Promise<void> {
  const { rm } = await import("node:fs/promises");
  await rm(credentialsPath(), { force: true });
}
