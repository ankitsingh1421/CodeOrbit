import { readConfig } from "@codeorbit/git-engine";
import { requireRepository, fail } from "../utils/context.js";
import { loadCredentials } from "../utils/credentials.js";
import { cyan } from "../utils/colors.js";

async function endpoint(): Promise<{ baseUrl: string; token: string; endpoint: string }> {
  const creds = await loadCredentials();
  if (!creds) fail("fatal: not logged in. Run 'orbit login' first.");
  const paths = await requireRepository();
  const config = await readConfig(paths);
  const origin = config.remotes.origin;
  if (!origin) fail("fatal: no 'origin' remote configured.");
  const match = origin.url.match(/\/api\/repos\/([^/]+)\/([^/?#]+)\/?$/);
  if (!match) fail("fatal: origin is not a CodeOrbit repository URL.");
  const owner = encodeURIComponent(match[1]);
  const repo = encodeURIComponent(match[2]);
  return {
    baseUrl: creds.baseUrl,
    token: creds.accessToken,
    endpoint: `${creds.baseUrl}/api/repos/${owner}/${repo}/databases`,
  };
}

export async function databasesListCommand(): Promise<void> {
  const ctx = await endpoint();
  const res = await fetch(ctx.endpoint, { headers: { Authorization: `Bearer ${ctx.token}` } });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const databases = await res.json() as {
    id: string;
    name: string;
    engine: string;
    status: string;
    environment: string;
    host?: string;
    port?: number;
  }[];
  if (databases.length === 0) {
    console.log("No managed databases.");
    return;
  }
  for (const database of databases) {
    console.log(`${cyan(database.name)} ${database.engine} ${database.status} ${database.environment} ${database.host ?? ""}:${database.port ?? ""}`);
  }
}

export async function databasesCreateCommand(project: string, name: string, options: { environment?: string }): Promise<void> {
  const ctx = await endpoint();
  const res = await fetch(`${ctx.endpoint}/${encodeURIComponent(project)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ctx.token}` },
    body: JSON.stringify({ name, environment: options.environment ?? "production" }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: { message?: string } };
    fail(`fatal: ${body.error?.message ?? res.statusText}`);
  }
  const database = await res.json() as { id: string; status: string };
  console.log(cyan(`Created database ${database.id} (${database.status})`));
}
