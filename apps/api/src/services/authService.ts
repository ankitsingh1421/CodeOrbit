import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes, createHash } from "node:crypto";
import type { AccessTokenScope, Stores, UserRecord } from "../repositories/interfaces.js";
import type { Env } from "../config/env.js";

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export interface AccessTokenPayload {
  sub: string; // user id
  username: string;
}

export interface AuthenticatedCredential {
  payload: AccessTokenPayload;
  scopes: AccessTokenScope[] | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

const BCRYPT_ROUNDS = 10;
const USERNAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9-]{2,38}$/;

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sanitizeUser(user: UserRecord) {
  const { passwordHash, ...safe } = user;
  void passwordHash;
  return safe;
}

/**
 * Auth service — register/login/refresh/logout/change-password.
 *
 * Design decisions worth explaining in a viva:
 *   - Passwords are hashed with bcrypt (via bcryptjs — a pure-JS
 *     implementation, chosen over the native `bcrypt` package to avoid a
 *     native-compilation step, same algorithm/cost-factor semantics).
 *   - Access tokens are short-lived signed JWTs (stateless — any request
 *     can be verified without a DB round trip).
 *   - Refresh tokens are NOT JWTs — they're random opaque strings whose
 *     SHA-256 hash is stored server-side in a Session record. This makes
 *     them revocable (logout deletes the session; a stolen refresh token
 *     can be invalidated) in a way a stateless JWT refresh token couldn't
 *     be without a separate blocklist anyway.
 *   - Refresh rotates on every use: the old session is revoked and a new
 *     one issued, which limits the damage window if a refresh token leaks.
 */
export function createAuthService(stores: Stores, env: Env) {
  async function register(input: {
    username: string;
    email: string;
    password: string;
  }): Promise<{ user: ReturnType<typeof sanitizeUser>; tokens: AuthTokens }> {
    const { username, email, password } = input;

    if (!USERNAME_RE.test(username)) {
      throw new AuthError(
        "Username must be 3-39 characters: letters, numbers, hyphens.",
        "INVALID_USERNAME",
        400,
      );
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      throw new AuthError("Invalid email address.", "INVALID_EMAIL", 400);
    }
    if (password.length < 8) {
      throw new AuthError("Password must be at least 8 characters.", "WEAK_PASSWORD", 400);
    }

    if (await stores.users.findByUsername(username)) {
      throw new AuthError("Username is already taken.", "USERNAME_TAKEN", 409);
    }
    if (await stores.users.findByEmail(email)) {
      throw new AuthError("Email is already registered.", "EMAIL_TAKEN", 409);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = await stores.users.create({
      username,
      email,
      passwordHash,
      displayName: username,
      bio: "",
      website: "",
      location: "",
      avatarUrl: "",
      company: "",
      pronouns: "",
      status: "",
    });

    const tokens = await issueTokens(user);
    return { user: sanitizeUser(user), tokens };
  }

  async function login(input: {
    login: string; // username or email
    password: string;
  }): Promise<{ user: ReturnType<typeof sanitizeUser>; tokens: AuthTokens }> {
    const user =
      (await stores.users.findByUsername(input.login)) ??
      (await stores.users.findByEmail(input.login));

    if (!user) {
      throw new AuthError("Invalid credentials.", "INVALID_CREDENTIALS", 401);
    }
    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw new AuthError("Invalid credentials.", "INVALID_CREDENTIALS", 401);
    }

    const tokens = await issueTokens(user);
    return { user: sanitizeUser(user), tokens };
  }

  async function issueTokens(user: UserRecord): Promise<AuthTokens> {
    const payload: AccessTokenPayload = { sub: user.id, username: user.username };
    const accessToken = jwt.sign(payload, env.jwtAccessSecret, {
      expiresIn: env.jwtAccessExpiresIn,
    } as jwt.SignOptions);

    const refreshToken = randomBytes(32).toString("hex");
    const expiresAt = new Date(
      Date.now() + env.jwtRefreshExpiresInDays * 24 * 60 * 60 * 1000,
    ).toISOString();
    await stores.sessions.create({
      userId: user.id,
      refreshTokenHash: hashRefreshToken(refreshToken),
      expiresAt,
    });

    return { accessToken, refreshToken };
  }

  async function refresh(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = hashRefreshToken(refreshToken);
    const session = await stores.sessions.findByHash(tokenHash);
    if (!session) {
      throw new AuthError("Invalid or expired refresh token.", "INVALID_REFRESH_TOKEN", 401);
    }
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      await stores.sessions.revoke(session.id);
      throw new AuthError("Refresh token expired.", "REFRESH_TOKEN_EXPIRED", 401);
    }
    const user = await stores.users.findById(session.userId);
    if (!user) {
      throw new AuthError("User not found.", "USER_NOT_FOUND", 404);
    }

    // Rotate: revoke the used session, issue a fresh pair.
    await stores.sessions.revoke(session.id);
    return issueTokens(user);
  }

  async function logout(userId: string, refreshToken: string): Promise<void> {
    const session = await stores.sessions.findByUserAndHash(userId, hashRefreshToken(refreshToken));
    if (session) await stores.sessions.revoke(session.id);
  }

  async function changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await stores.users.findById(userId);
    if (!user) throw new AuthError("User not found.", "USER_NOT_FOUND", 404);
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new AuthError("Current password is incorrect.", "INVALID_CREDENTIALS", 401);
    if (newPassword.length < 8) {
      throw new AuthError("Password must be at least 8 characters.", "WEAK_PASSWORD", 400);
    }
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await stores.users.update(userId, { passwordHash });
  }

  function verifyAccessToken(token: string): AccessTokenPayload {
    try {
      return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
    } catch {
      throw new AuthError("Invalid or expired access token.", "INVALID_TOKEN", 401);
    }
  }

  async function verifyBearerToken(token: string): Promise<AuthenticatedCredential> {
    try {
      return { payload: verifyAccessToken(token), scopes: null };
    } catch (error) {
      if (!token.startsWith("co_")) throw error;
    }

    const record = await stores.personalAccessTokens.findByHash(hashRefreshToken(token));
    if (!record) {
      throw new AuthError("Invalid or revoked access token.", "INVALID_TOKEN", 401);
    }
    const user = await stores.users.findById(record.userId);
    if (!user) throw new AuthError("User not found.", "USER_NOT_FOUND", 401);
    return {
      payload: { sub: user.id, username: user.username },
      scopes: record.scopes,
    };
  }

  return {
    register,
    login,
    refresh,
    logout,
    changePassword,
    verifyAccessToken,
    verifyBearerToken,
    sanitizeUser,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
