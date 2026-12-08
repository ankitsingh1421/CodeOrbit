import { readConfig } from "@codeorbit/git-engine";
import { requireRepository, fail } from "../utils/context.js";
import { loadCredentials } from "../utils/credentials.js";
import { cyan, gray } from "../utils/colors.js";

function repositoryFromRemoteUrl(url: string): { owner: string; name: string } | null {
  const match = url.match(/\/api\/repos\/([^/]+)\/([^/?#]+)\/?$/);
  if (!match) return null;
  return { owner: decodeURIComponent(match[1]), name: decodeURIComponent(match[2]) };
}

async function deploymentEndpoint(): Promise<{ credentials: NonNullable<Awaited<ReturnType<typeof loadCredentials>>>; endpoint: string }> {
  const credentials = await loadCredentials();
  if (!credentials) fail("fatal: not logged in. Run 'orbit login' first.");
  const paths = await requireRepository();
  const orbitConfig = await readConfig(paths);
  const origin = orbitConfig.remotes.origin;
  if (!origin) fail("fatal: no 'origin' remote configured.");
  const repo = repositoryFromRemoteUrl(origin.url);
  if (!repo) fail("fatal: origin is not a CodeOrbit repository URL.");
  return {
    credentials,
    endpoint: `${credentials.baseUrl}/api/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/deployments`,
  };
}

export async function deploymentsListCommand(): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(endpoint, {
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const deployments = await res.json() as {
    id: string;
    status: string;
    environment: string;
    commitHash: string;
    liveUrl?: string;
  }[];
  if (deployments.length === 0) {
    console.log("No deployment revisions.");
    return;
  }
  for (const deployment of deployments) {
    console.log(`${cyan(deployment.id)} ${deployment.status} ${deployment.environment} ${deployment.commitHash.slice(0, 8)} ${deployment.liveUrl ?? gray("(no live URL)")}`);
  }
}

export async function deploymentsLogsCommand(deploymentId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/${encodeURIComponent(deploymentId)}/logs`, {
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const logs = await res.json() as { stream: string; content: string; createdAt: string }[];
  for (const log of logs) console.log(`[${log.stream}] ${log.content}`);
}

export async function deploymentsRollbackCommand(deploymentId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/${encodeURIComponent(deploymentId)}/rollback`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const result = await res.json() as { deployment: { id: string } };
  console.log(cyan(`Queued rollback revision ${result.deployment.id}`));
}

export async function deploymentsCancelCommand(deploymentId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/${encodeURIComponent(deploymentId)}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  console.log(cyan(`Cancelled deployment ${deploymentId}`));
}

export async function deploymentsRestartCommand(deploymentId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/${encodeURIComponent(deploymentId)}/restart`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const result = await res.json() as { deployment: { id: string } };
  console.log(cyan(`Queued restart revision ${result.deployment.id}`));
}

export async function domainsListCommand(projectName: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/projects/${encodeURIComponent(projectName)}/domains`, {
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const domains = await res.json() as { id: string; domain: string; verified: boolean; verificationToken: string }[];
  for (const domain of domains) {
    console.log(`${cyan(domain.domain)} ${domain.verified ? "verified" : "pending"} ${domain.verificationToken}`);
  }
}

export async function domainsAddCommand(projectName: string, domainName: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/projects/${encodeURIComponent(projectName)}/domains`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${credentials.accessToken}` },
    body: JSON.stringify({ domain: domainName }),
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const domain = await res.json() as { domain: string; verificationToken: string };
  console.log(cyan(`Created domain ${domain.domain}`));
  console.log(`Add TXT record: ${domain.verificationToken}`);
}

export async function domainsVerifyCommand(projectName: string, domainId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/projects/${encodeURIComponent(projectName)}/domains/${encodeURIComponent(domainId)}/verify`, {
    method: "POST",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const domain = await res.json() as { domain: string; verified: boolean };
  console.log(cyan(`${domain.domain}: ${domain.verified ? "verified" : "verification TXT record not found"}`));
}

export async function domainsRemoveCommand(projectName: string, domainId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/projects/${encodeURIComponent(projectName)}/domains/${encodeURIComponent(domainId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  console.log(cyan(`Removed domain ${domainId}`));
}

export async function monitorCommand(deploymentId: string): Promise<void> {
  const creds = await loadCredentials();
  if (!creds) fail("fatal: not logged in. Run 'orbit login' first.");
  const base = `${creds.baseUrl}/api/monitoring/deployments/${encodeURIComponent(deploymentId)}`;
  const headers = { Authorization: `Bearer ${creds.accessToken}` };
  const [statusRes, healthRes, metricsRes] = await Promise.all([
    fetch(`${base}/status`, { headers }),
    fetch(`${base}/health`, { headers }),
    fetch(`${base}/metrics`, { headers }),
  ]);
  if (!statusRes.ok) fail(`fatal: ${statusRes.status} ${statusRes.statusText}`);
  const status = await statusRes.json() as { status: string; liveUrl?: string };
  const health = await healthRes.json() as { healthy: boolean; checkedAt: string }[];
  const metrics = await metricsRes.json() as { cpuPercent: number | null; memoryBytes: number | null; collectedAt: string }[];
  console.log(cyan(`Status: ${status.status}`));
  if (status.liveUrl) console.log(`URL: ${status.liveUrl}`);
  console.log(`Health checks: ${health.length}`);
  if (health[0]) console.log(`Latest health: ${health[0].healthy ? "healthy" : "unhealthy"} (${health[0].checkedAt})`);
  if (metrics[0]) console.log(`Latest metrics: CPU ${metrics[0].cpuPercent ?? "unavailable"}%, memory ${metrics[0].memoryBytes ?? "unavailable"} bytes`);
  else console.log("Latest metrics: unavailable");
}

export async function deploymentsOpenCommand(deploymentId: string): Promise<void> {
  const { credentials, endpoint } = await deploymentEndpoint();
  const res = await fetch(`${endpoint}/${encodeURIComponent(deploymentId)}`, {
    headers: { Authorization: `Bearer ${credentials.accessToken}` },
  });
  if (!res.ok) fail(`fatal: ${res.status} ${res.statusText}`);
  const deployment = await res.json() as { liveUrl?: string };
  if (!deployment.liveUrl) fail("fatal: deployment has no live URL.");
  const liveUrl = new URL(deployment.liveUrl);
  const serverUrl = new URL(credentials.baseUrl);
  if (
    liveUrl.hostname === "host.docker.internal" &&
    (serverUrl.hostname === "localhost" || serverUrl.hostname === "127.0.0.1")
  ) {
    liveUrl.hostname = "localhost";
  }
  console.log(liveUrl.toString());
}
