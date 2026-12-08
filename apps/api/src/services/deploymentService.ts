import type {
  Stores,
  RepositoryRecord,
  DeploymentProjectRecord,
  DeploymentRecord,
  DeploymentConfigRecord,
  DeploymentEnvironment,
  DeploymentLogRecord,
  DeploymentArtifactRecord,
} from "../repositories/interfaces.js";
import { encryptSecret, decryptSecret } from "./secretEncryption.js";
import { randomUUID } from "node:crypto";
import { resolveTxt } from "node:dns/promises";

export class DeploymentError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export interface CreateDeploymentInput {
  projectName: string;
  commitHash: string;
  branch: string;
  environment: DeploymentEnvironment;
  config: DeploymentConfigRecord;
}

export type EnqueueDeploymentFn = (
  deployment: DeploymentRecord,
  project: DeploymentProjectRecord,
  repository: RepositoryRecord,
) => Promise<void> | void;

function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63);
}

export function createDeploymentService(stores: Stores, enqueueDeployment: EnqueueDeploymentFn = () => undefined) {
  let secretEncryptionKey: string | undefined;

  function configureSecretEncryption(key: string): void {
    secretEncryptionKey = key;
  }

  function requireSecretKey(): string {
    if (!secretEncryptionKey) throw new DeploymentError("Secret encryption is not configured.", "SECRET_ENCRYPTION_NOT_CONFIGURED", 500);
    return secretEncryptionKey;
  }

  async function createDeployment(
    repository: RepositoryRecord,
    input: CreateDeploymentInput,
  ): Promise<{ project: DeploymentProjectRecord; deployment: DeploymentRecord }> {
    let project = await stores.deploymentProjects.findByRepositoryAndName(repository.id, input.projectName);
    if (!project) {
      project = await stores.deploymentProjects.create({
        repositoryId: repository.id,
        name: input.projectName,
        slug: slugify(input.projectName),
        framework: input.config.framework,
        config: input.config,
      });
    } else {
      project =
        (await stores.deploymentProjects.update(project.id, {
          framework: input.config.framework,
          config: input.config,
        })) ?? project;
    }

    const deployment = await stores.deployments.create({
      projectId: project.id,
      repositoryId: repository.id,
      commitHash: input.commitHash,
      branch: input.branch,
      environment: input.environment,
      status: "queued",
      config: input.config,
    });
    await enqueueDeployment(deployment, project, repository);
    return { project, deployment };
  }

  async function listDeployments(repository: RepositoryRecord): Promise<DeploymentRecord[]> {
    return stores.deployments.listByRepository(repository.id);
  }

  async function getDeployment(repository: RepositoryRecord, deploymentId: string): Promise<DeploymentRecord> {
    const deployment = await stores.deployments.findById(deploymentId);
    if (!deployment || deployment.repositoryId !== repository.id) {
      throw new DeploymentError("Deployment not found.", "DEPLOYMENT_NOT_FOUND", 404);
    }
    return deployment;
  }

  async function listProjects(repository: RepositoryRecord): Promise<DeploymentProjectRecord[]> {
    return stores.deploymentProjects.findByRepository(repository.id);
  }

  async function getProject(
    repository: RepositoryRecord,
    projectName: string,
  ): Promise<DeploymentProjectRecord> {
    const project = await stores.deploymentProjects.findByRepositoryAndName(repository.id, projectName);
    if (!project) throw new DeploymentError("Deployment project not found.", "DEPLOYMENT_PROJECT_NOT_FOUND", 404);
    return project;
  }

  async function setEnvironmentVariable(
    repository: RepositoryRecord,
    projectName: string,
    environment: DeploymentEnvironment,
    key: string,
    value: string,
  ): Promise<void> {
    const project = await getProject(repository, projectName);
    if (!/^[A-Z_][A-Z0-9_]{0,255}$/i.test(key)) {
      throw new DeploymentError("Environment variable names must match [A-Z_][A-Z0-9_]*.", "INVALID_ENVIRONMENT_KEY", 400);
    }
    if (value.length > 16384) {
      throw new DeploymentError("Environment variable values may not exceed 16384 characters.", "ENVIRONMENT_VALUE_TOO_LARGE", 400);
    }
    const encrypted = encryptSecret(value, requireSecretKey());
    await stores.deploymentEnvironmentVariables.upsert({
      projectId: project.id,
      environment,
      key: key.toUpperCase(),
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.tag,
    });
  }

  async function listEnvironmentVariables(
    repository: RepositoryRecord,
    projectName: string,
    environment: DeploymentEnvironment,
  ): Promise<{ key: string; updated: boolean }[]> {
    const project = await getProject(repository, projectName);
    const variables = await stores.deploymentEnvironmentVariables.list(project.id, environment);
    return variables
      .map((variable) => ({ key: variable.key, updated: true }))
      .sort((a, b) => a.key.localeCompare(b.key));
  }

  async function removeEnvironmentVariable(
    repository: RepositoryRecord,
    projectName: string,
    environment: DeploymentEnvironment,
    key: string,
  ): Promise<void> {
    const project = await getProject(repository, projectName);
    await stores.deploymentEnvironmentVariables.remove(project.id, environment, key.toUpperCase());
  }

  async function listLogs(repository: RepositoryRecord, deploymentId: string): Promise<DeploymentLogRecord[]> {
    await getDeployment(repository, deploymentId);
    return stores.deploymentLogs.list(deploymentId);
  }

  async function listArtifacts(repository: RepositoryRecord, deploymentId: string): Promise<DeploymentArtifactRecord[]> {
    await getDeployment(repository, deploymentId);
    return stores.deploymentArtifacts.list(deploymentId);
  }

  async function rollbackDeployment(
    repository: RepositoryRecord,
    deploymentId: string,
  ): Promise<{ project: DeploymentProjectRecord; deployment: DeploymentRecord }> {
    const target = await getDeployment(repository, deploymentId);
    const project = await stores.deploymentProjects.findByRepositoryAndName(
      repository.id,
      (await stores.deploymentProjects.findByRepository(repository.id)).find((item) => item.id === target.projectId)?.name ?? "",
    );
    if (!project) throw new DeploymentError("Deployment project not found.", "DEPLOYMENT_PROJECT_NOT_FOUND", 404);
    const rollback = await stores.deployments.create({
      projectId: project.id,
      repositoryId: repository.id,
      commitHash: target.commitHash,
      branch: target.branch,
      environment: target.environment,
      status: "queued",
      config: target.config,
    });
    await enqueueDeployment(rollback, project, repository);
    return { project, deployment: rollback };
  }

  async function cancelDeployment(repository: RepositoryRecord, deploymentId: string): Promise<DeploymentRecord> {
    const deployment = await getDeployment(repository, deploymentId);
    if (deployment.status === "succeeded" || deployment.status === "running") {
      throw new DeploymentError("Running deployments must be rolled back or stopped by the runtime manager.", "DEPLOYMENT_CANNOT_CANCEL", 409);
    }
    const updated = await stores.deployments.update(deploymentId, {
      status: "cancelled",
      finishedAt: new Date().toISOString(),
    });
    if (!updated) throw new DeploymentError("Deployment not found.", "DEPLOYMENT_NOT_FOUND", 404);
    const project = (await stores.deploymentProjects.findByRepository(repository.id))
      .find((item) => item.id === updated.projectId);
    if (project) await enqueueDeployment(updated, project, repository);
    return updated;
  }

  async function restartDeployment(
    repository: RepositoryRecord,
    deploymentId: string,
  ): Promise<{ project: DeploymentProjectRecord; deployment: DeploymentRecord }> {
    const target = await getDeployment(repository, deploymentId);
    const project = (await stores.deploymentProjects.findByRepository(repository.id))
      .find((item) => item.id === target.projectId);
    if (!project) throw new DeploymentError("Deployment project not found.", "DEPLOYMENT_PROJECT_NOT_FOUND", 404);
    const restart = await stores.deployments.create({
      projectId: project.id,
      repositoryId: repository.id,
      commitHash: target.commitHash,
      branch: target.branch,
      environment: target.environment,
      status: "queued",
      config: target.config,
    });
    await enqueueDeployment(restart, project, repository);
    return { project, deployment: restart };
  }

  async function addDomain(
    repository: RepositoryRecord,
    projectName: string,
    domain: string,
  ) {
    const project = await getProject(repository, projectName);
    const normalized = domain.trim().toLowerCase();
    if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(normalized)) {
      throw new DeploymentError("Invalid custom domain.", "INVALID_DOMAIN", 400);
    }
    const existing = await stores.domains.findByProjectAndDomain(project.id, normalized);
    if (existing) return existing;
    return stores.domains.create({
      projectId: project.id,
      domain: normalized,
      verified: false,
      verificationToken: `codeorbit-verification=${randomUUID()}`,
    });
  }

  async function listDomains(repository: RepositoryRecord, projectName: string) {
    const project = await getProject(repository, projectName);
    return stores.domains.listByProject(project.id);
  }

  async function verifyDomain(repository: RepositoryRecord, projectName: string, domainId: string) {
    const project = await getProject(repository, projectName);
    const domains = await stores.domains.listByProject(project.id);
    const domain = domains.find((item) => item.id === domainId);
    if (!domain) throw new DeploymentError("Domain not found.", "DOMAIN_NOT_FOUND", 404);
    const recordName = `_codeorbit.${domain.domain}`;
    const records = await resolveTxt(recordName).catch(() => [] as string[][]);
    const flattened = records.flat().join("");
    const verified = flattened.includes(domain.verificationToken);
    return (await stores.domains.update(domain.id, { verified })) ?? domain;
  }

  async function removeDomain(repository: RepositoryRecord, projectName: string, domainId: string) {
    await getProject(repository, projectName);
    await stores.domains.delete(domainId);
  }

  function decryptForAuthorizedWorker(
    projectId: string,
    environment: DeploymentEnvironment,
  ): Promise<Record<string, string>> {
    return stores.deploymentEnvironmentVariables.list(projectId, environment).then((variables) => {
      const values: Record<string, string> = {};
      for (const variable of variables) {
        values[variable.key] = decryptSecret(
          variable.ciphertext,
          variable.iv,
          variable.authTag,
          requireSecretKey(),
        );
      }
      return values;
    });
  }

  return {
    configureSecretEncryption,
    createDeployment,
    listDeployments,
    getDeployment,
    listProjects,
    getProject,
    setEnvironmentVariable,
    listEnvironmentVariables,
    removeEnvironmentVariable,
    listLogs,
    listArtifacts,
    decryptForAuthorizedWorker,
    rollbackDeployment,
    cancelDeployment,
    restartDeployment,
    addDomain,
    listDomains,
    verifyDomain,
    removeDomain,
  };
}

export type DeploymentService = ReturnType<typeof createDeploymentService>;
