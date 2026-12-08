import { readDeployConfig } from "@codeorbit/config";
import { currentBranch, resolveHead } from "@codeorbit/git-engine";
import { green, cyan } from "../utils/colors.js";
import { requireRepository, fail } from "../utils/context.js";
import { loadCredentials } from "../utils/credentials.js";
import { readConfig } from "@codeorbit/git-engine";
import { RemoteClient } from "../remote/client.js";

interface DeploymentApiResponse {
  project: { name: string; framework: string };
  deployment: { id: string; status: string; environment: string };
}

function repositoryFromRemoteUrl(url: string): { owner: string; name: string } | null {
  const match = url.match(/\/api\/repos\/([^/]+)\/([^/?#]+)\/?$/);
  if (!match) return null;
  return { owner: decodeURIComponent(match[1]), name: decodeURIComponent(match[2]) };
}

export async function deployCommand(
  projectName: string,
  options: { environment?: string; rootDirectory?: string; branch?: string },
): Promise<void> {
  const creds = await loadCredentials();
  if (!creds) {
    fail("fatal: not logged in. Run 'orbit login' first.");
  }

  const paths = await requireRepository();
  const commitHash = await resolveHead(paths.codeorbitDir);
  if (!commitHash) {
    fail("fatal: cannot deploy before the first commit.");
  }
  const branch = options.branch ?? await currentBranch(paths.codeorbitDir);
  if (!branch) {
    fail("fatal: detached HEAD cannot be deployed. Check out a branch first.");
  }

  const orbitConfig = await readConfig(paths);
  const origin = orbitConfig.remotes.origin;
  if (!origin) {
    fail("fatal: no 'origin' remote configured. Use 'orbit remote add origin <url>' first.");
  }
  const remoteRepo = repositoryFromRemoteUrl(origin.url);
  if (!remoteRepo) {
    fail("fatal: origin is not a CodeOrbit repository URL.");
  }

  // Deployments are built from the server's object store. Ensure the
  // requested commit has been pushed before creating a deployment, otherwise
  // the worker can only fail later with an opaque missing-object error.
  try {
    const refs = await new RemoteClient(origin.url).getRefs();
    if (refs.branches[branch] !== commitHash) {
      fail(`fatal: commit ${commitHash.slice(0, 8)} is not pushed to origin/${branch}. Run 'orbit push origin ${branch}' before deploying.`);
    }
  } catch (err) {
    fail(`fatal: could not verify origin/${branch}: ${(err as Error).message}`);
  }

  const environment = options.environment === "development" || options.environment === "preview"
    ? options.environment
    : "production";

  let config;
  try {
    config = await readDeployConfig(paths.workdir, environment, {
      rootDirectory: options.rootDirectory,
    });
  } catch (err) {
    fail(`fatal: ${(err as Error).message}`);
  }

  const endpoint = `${creds.baseUrl}/api/repos/${encodeURIComponent(remoteRepo.owner)}/${encodeURIComponent(remoteRepo.name)}/deployments`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${creds.accessToken}`,
      },
      body: JSON.stringify({
        projectName,
        commitHash,
        branch,
        environment,
        config,
      }),
    });

    const body = await res.json().catch(() => ({})) as DeploymentApiResponse & {
      success?: false;
      error?: { message?: string };
    };
    if (!res.ok) {
      fail(`fatal: deployment rejected — ${body.error?.message ?? res.statusText}`);
    }

    console.log(green(`Queued deployment ${body.deployment.id}`));
    console.log(`Project: ${cyan(body.project.name)} (${body.project.framework})`);
    console.log(`Environment: ${body.deployment.environment}`);
    console.log("The deployment worker will build and start the application. Check progress with 'orbit deployments list'.");
  } catch (err) {
    fail(`fatal: could not reach ${creds.baseUrl}: ${(err as Error).message}`);
  }
}
