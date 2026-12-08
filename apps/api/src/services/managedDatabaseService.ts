import { randomBytes } from "node:crypto";
import type {
  Stores,
  RepositoryRecord,
  ManagedDatabaseRecord,
  DeploymentEnvironment,
} from "../repositories/interfaces.js";
import { encryptSecret } from "./secretEncryption.js";

export class ManagedDatabaseError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export type EnqueueDatabaseFn = (
  database: ManagedDatabaseRecord,
) => Promise<void> | void;

export function createManagedDatabaseService(
  stores: Stores,
  enqueueDatabase: EnqueueDatabaseFn = () => undefined,
) {
  let secretEncryptionKey: string | undefined;

  function configureSecretEncryption(key: string): void {
    secretEncryptionKey = key;
  }

  async function createDatabase(
    repository: RepositoryRecord,
    projectName: string,
    input: { name: string; environment: DeploymentEnvironment },
  ): Promise<ManagedDatabaseRecord> {
    const project = await stores.deploymentProjects.findByRepositoryAndName(repository.id, projectName);
    if (!project) throw new ManagedDatabaseError("Deployment project not found.", "DEPLOYMENT_PROJECT_NOT_FOUND", 404);
    if (!/^[a-z][a-z0-9-]{2,62}$/.test(input.name)) {
      throw new ManagedDatabaseError("Database name must be 3-63 lowercase letters, digits, or hyphen.", "INVALID_DATABASE_NAME", 400);
    }
    const databaseName = input.name.replace(/-/g, "_");
    const username = `codeorbit_${databaseName.slice(0, 40)}`;
    const password = randomBytes(24).toString("base64url");
    if (!secretEncryptionKey) throw new ManagedDatabaseError("Secret encryption is not configured.", "SECRET_ENCRYPTION_NOT_CONFIGURED", 500);
    const encrypted = encryptSecret(password, secretEncryptionKey);
    const record = await stores.managedDatabases.create({
      projectId: project.id,
      repositoryId: repository.id,
      environment: input.environment,
      name: input.name,
      engine: "postgres",
      status: "queued",
      databaseName,
      username,
      ciphertext: encrypted.ciphertext,
      iv: encrypted.iv,
      authTag: encrypted.tag,
    });
    await enqueueDatabase(record);
    return record;
  }

  async function listDatabases(repository: RepositoryRecord): Promise<ManagedDatabaseRecord[]> {
    return stores.managedDatabases.listByRepository(repository.id);
  }

  async function getDatabase(repository: RepositoryRecord, databaseId: string): Promise<ManagedDatabaseRecord> {
    const database = await stores.managedDatabases.findById(databaseId);
    if (!database || database.repositoryId !== repository.id) {
      throw new ManagedDatabaseError("Database not found.", "DATABASE_NOT_FOUND", 404);
    }
    return database;
  }

  async function deleteDatabase(repository: RepositoryRecord, databaseId: string): Promise<void> {
    const database = await getDatabase(repository, databaseId);
    if (database.containerId) {
      await enqueueDatabase({ ...database, status: "stopped" });
    }
    await stores.managedDatabases.delete(databaseId);
  }

  return { configureSecretEncryption, createDatabase, listDatabases, getDatabase, deleteDatabase };
}

export type ManagedDatabaseService = ReturnType<typeof createManagedDatabaseService>;
