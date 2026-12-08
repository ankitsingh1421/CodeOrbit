import { createHash, randomBytes } from "node:crypto";
import type {
  AccessTokenScope,
  Stores,
  UserPreferencesRecord,
  UserRecord,
} from "../repositories/interfaces.js";

export class AccountError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

const defaultPreferences = (userId: string): UserPreferencesRecord => ({
  userId,
  appearance: "dark",
  emailNotifications: true,
  productUpdates: false,
  mentions: true,
});

function publicProfile(user: UserRecord) {
  const { id, username, displayName, bio, website, location, avatarUrl, company, pronouns, status, createdAt } =
    user;
  return { id, username, displayName, bio, website, location, avatarUrl, company, pronouns, status, createdAt };
}

function safeKey(key: Awaited<ReturnType<Stores["sshKeys"]["create"]>>) {
  const { id, title, fingerprint, createdAt } = key;
  return { id, title, fingerprint, createdAt };
}

function safeToken(token: Awaited<ReturnType<Stores["personalAccessTokens"]["create"]>>) {
  const { id, name, scopes, createdAt } = token;
  return { id, name, scopes, createdAt };
}

export function createAccountService(stores: Stores) {
  async function getPublicProfile(username: string) {
    const user = await stores.users.findByUsername(username);
    if (!user) throw new AccountError("User not found.", "USER_NOT_FOUND", 404);
    return publicProfile(user);
  }

  async function getOwnProfile(userId: string) {
    const user = await stores.users.findById(userId);
    if (!user) throw new AccountError("User not found.", "USER_NOT_FOUND", 404);
    return { ...publicProfile(user), email: user.email };
  }

  async function updateProfile(userId: string, patch: Partial<UserRecord>) {
    const updated = await stores.users.update(userId, patch);
    if (!updated) throw new AccountError("User not found.", "USER_NOT_FOUND", 404);
    return { ...publicProfile(updated), email: updated.email };
  }

  async function getPreferences(userId: string) {
    return (await stores.userPreferences.getByUserId(userId)) ?? defaultPreferences(userId);
  }

  async function updatePreferences(
    userId: string,
    patch: Partial<Omit<UserPreferencesRecord, "userId">>,
  ) {
    const current = await getPreferences(userId);
    return stores.userPreferences.upsert({ ...current, ...patch, userId });
  }

  async function listSshKeys(userId: string) {
    return (await stores.sshKeys.listByUser(userId)).map(safeKey);
  }

  async function addSshKey(userId: string, title: string, publicKey: string) {
    const normalizedTitle = title.trim();
    const normalizedKey = publicKey.trim().replace(/\s+/g, " ");
    const [algorithm, encoded] = normalizedKey.split(" ");
    if (
      !normalizedTitle ||
      normalizedTitle.length > 80 ||
      !algorithm ||
      !encoded ||
      !["ssh-ed25519", "ssh-rsa", "ecdsa-sha2-nistp256", "ecdsa-sha2-nistp384", "ecdsa-sha2-nistp521"].includes(
        algorithm,
      )
    ) {
      throw new AccountError("Enter a supported SSH public key and a title.", "INVALID_SSH_KEY", 400);
    }

    const keyBytes = Buffer.from(encoded, "base64");
    const canonical = keyBytes.toString("base64").replace(/=+$/, "");
    if (
      keyBytes.length < 32 ||
      canonical !== encoded.replace(/=+$/, "") ||
      keyBytes.readUInt32BE(0) !== algorithm.length ||
      keyBytes.subarray(4, 4 + algorithm.length).toString("ascii") !== algorithm
    ) {
      throw new AccountError("The SSH public key is malformed.", "INVALID_SSH_KEY", 400);
    }

    const fingerprint = `SHA256:${createHash("sha256").update(keyBytes).digest("base64").replace(/=+$/, "")}`;
    if (await stores.sshKeys.findByFingerprint(userId, fingerprint)) {
      throw new AccountError("This SSH key is already registered.", "SSH_KEY_EXISTS", 409);
    }

    const key = await stores.sshKeys.create({
      userId,
      title: normalizedTitle,
      publicKey: normalizedKey,
      fingerprint,
    });
    return safeKey(key);
  }

  async function deleteSshKey(userId: string, id: string) {
    await stores.sshKeys.delete(id, userId);
  }

  async function listPersonalAccessTokens(userId: string) {
    return (await stores.personalAccessTokens.listByUser(userId)).map(safeToken);
  }

  async function createPersonalAccessToken(
    userId: string,
    name: string,
    scopes: AccessTokenScope[],
  ) {
    const normalizedName = name.trim();
    const allowedScopes = new Set<AccessTokenScope>(["repo", "read:user"]);
    const uniqueScopes = [...new Set(scopes)];
    if (
      !normalizedName ||
      normalizedName.length > 60 ||
      uniqueScopes.length === 0 ||
      uniqueScopes.some((scope) => !allowedScopes.has(scope))
    ) {
      throw new AccountError("Provide a name and at least one supported token permission.", "INVALID_TOKEN_INPUT", 400);
    }

    const token = `co_${randomBytes(32).toString("hex")}`;
    const record = await stores.personalAccessTokens.create({
      userId,
      name: normalizedName,
      scopes: uniqueScopes,
      tokenHash: createHash("sha256").update(token).digest("hex"),
    });
    return { ...safeToken(record), token };
  }

  async function revokePersonalAccessToken(userId: string, id: string) {
    await stores.personalAccessTokens.delete(id, userId);
  }

  return {
    getPublicProfile,
    getOwnProfile,
    updateProfile,
    getPreferences,
    updatePreferences,
    listSshKeys,
    addSshKey,
    deleteSshKey,
    listPersonalAccessTokens,
    createPersonalAccessToken,
    revokePersonalAccessToken,
  };
}

export type AccountService = ReturnType<typeof createAccountService>;
