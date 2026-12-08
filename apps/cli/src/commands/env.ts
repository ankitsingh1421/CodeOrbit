import { readConfig } from "@codeorbit/git-engine";
import { requireRepository, fail } from "../utils/context.js";
import { loadCredentials } from "../utils/credentials.js";
import { green, cyan, red } from "../utils/colors.js";

interface ApiError {
  error?: { message?: string };
}

function repositoryFromRemoteUrl(url: string): { owner: string; name: string } | null {
  const match = url.match(/\/api\/repos\/([^/]+)\/([^/?#]+)\/?$/);
  if (!match) return null;
  return { owner: decodeURIComponent(match[1]), name: decodeURIComponent(match[2]) };
}

async function environmentContext(project: string) {
  const creds = await loadCredentials();
  if (!creds) fail("fatal: not logged in. Run 'orbit login' first.");

  const paths = await requireRepository();
  const orbitConfig = await readConfig(paths);
  const origin = orbitConfig.remotes.origin;
  if (!origin) fail("fatal: no 'origin' remote configured.");
  const repo = repositoryFromRemoteUrl(origin.url);
  if (!repo) fail("fatal: origin is not a CodeOrbit repository URL.");
  const base = `${creds.baseUrl}/api/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments/projects/${encodeURIComponent(project)}/env`;
  return { creds, base };
}

async function apiRequest(url: string, creds: Awaited<ReturnType<typeof loadCredentials>>, init: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${creds!.accessToken}`,
      ...init.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as ApiError;
    fail(`fatal: ${body.error?.message ?? res.statusText}`);
  }
  return res;
}

export async function envListCommand(project: string, options: { environment?: string }): Promise<void> {
  const environment = options.environment ?? "production";
  const { creds, base } = await environmentContext(project);
  const res = await apiRequest(`${base}/${encodeURIComponent(environment)}`, creds, { method: "GET" });
  const variables = await res.json() as { key: string }[];
  if (variables.length === 0) {
    console.log("No environment variables configured.");
    return;
  }
  for (const variable of variables) console.log(cyan(variable.key));
}

export async function envSetCommand(project: string, key: string, options: { environment?: string }): Promise<void> {
  const environment = options.environment ?? "production";
  const { creds, base } = await environmentContext(project);
  let variableKey = key;
  let value: string | undefined;
  const equals = key.indexOf("=");
  if (equals >= 0) {
    variableKey = key.slice(0, equals);
    value = key.slice(equals + 1);
  } else {
    value = process.env.ORBIT_ENV_VALUE;
  }
  if (!value) {
    fail("fatal: provide KEY=value or set ORBIT_ENV_VALUE before running this command.");
  }
  await apiRequest(`${base}/${encodeURIComponent(environment)}/${encodeURIComponent(variableKey)}`, creds, {
    method: "PUT",
    body: JSON.stringify({ value }),
  });
  console.log(green(`Set ${variableKey} for ${project} (${environment}).`));
  console.log(red("The value was not printed or stored locally."));
}

export async function envRemoveCommand(project: string, key: string, options: { environment?: string }): Promise<void> {
  const environment = options.environment ?? "production";
  const { creds, base } = await environmentContext(project);
  await apiRequest(`${base}/${encodeURIComponent(environment)}/${encodeURIComponent(key)}`, creds, {
    method: "DELETE",
  });
  console.log(green(`Removed ${key} for ${project} (${environment}).`));
}

export async function envPullCommand(_project: string, _options: { environment?: string }): Promise<void> {
  fail("fatal: environment pull is blocked: the server does not return plaintext values; use an authorized deployment worker.");
}
