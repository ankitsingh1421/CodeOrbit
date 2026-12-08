/**
 * Thin API client used by every page/component. Centralizing fetch logic
 * here (base URL, auth header, error unwrapping) means components never
 * touch `fetch` directly.
 *
 * KNOWN SIMPLIFICATION: the access token is kept in memory + localStorage
 * (see auth.ts) rather than an httpOnly cookie. An httpOnly cookie is the
 * more secure production pattern (immune to XSS token theft), but it also
 * requires CSRF-token wiring and same-site cookie coordination between
 * this app and the API's origin. For a student project running both apps
 * on localhost, token-in-localStorage keeps the auth flow understandable
 * end-to-end; docs/authentication.md calls out the production upgrade.
 */

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        `Could not reach the CodeOrbit API at ${API_BASE_URL}. Start the API server and make sure its CORS origin includes this web app.`,
        "API_UNREACHABLE",
        0,
      );
    }
    throw error;
  }

  if (res.status === 204) return undefined as T;

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      body?.error?.message ?? res.statusText,
      body?.error?.code ?? "UNKNOWN_ERROR",
      res.status,
    );
  }
  return body as T;
}

export interface UserSummary {
  id: string;
  username: string;
  email?: string;
  displayName: string;
  bio: string;
  createdAt: string;
  website?: string;
  location?: string;
  avatarUrl?: string;
  company?: string;
  pronouns?: string;
  status?: string;
}

export interface UserPreferences {
  userId: string;
  appearance: "light" | "dark";
  emailNotifications: boolean;
  productUpdates: boolean;
  mentions: boolean;
}

export interface ProjectSummary {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: "Planned" | "In progress" | "Done";
  createdAt: string;
  updatedAt: string;
}

export interface PackageSummary {
  id: string;
  userId: string;
  name: string;
  description: string;
  ecosystem: "npm" | "Container";
  version: string;
  visibility: "Public" | "Private";
  createdAt: string;
  updatedAt: string;
}

export interface SshKeySummary {
  id: string;
  title: string;
  fingerprint: string;
  createdAt: string;
}

export interface PersonalAccessTokenSummary {
  id: string;
  name: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt?: string;
}

export interface RepositorySummary {
  id: string;
  owner: string;
  name: string;
  description: string;
  visibility: "public" | "private";
  defaultBranch: string;
  createdAt: string;
  updatedAt: string;
}

export interface BranchSummary {
  name: string;
  hash: string | null;
}

export interface CommitSummary {
  hash: string;
  tree: string;
  parent: string | null;
  parent2?: string | null;
  author: { name: string; email: string; timestamp: number };
  message: string;
}

export interface TreeEntry {
  mode: string;
  type: "blob" | "tree";
  hash: string;
  name: string;
}

export interface IssueSummary {
  id: string;
  number: number;
  title: string;
  body: string;
  state: "open" | "closed";
  authorId?: string;
  labels?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface IssueCommentSummary {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface PullRequestSummary {
  id: string;
  number: number;
  title: string;
  body: string;
  sourceBranch: string;
  targetBranch: string;
  state: "open" | "merged" | "closed";
  authorId?: string;
  mergeCommitHash?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PullRequestReviewSummary {
  id: string;
  pullRequestId: string;
  reviewerId: string;
  state: "approved" | "changes_requested" | "commented";
  body: string;
  createdAt: string;
}

export interface ChangedFileSummary {
  path: string;
  status: "added" | "modified" | "removed";
}

export interface PipelineSummary {
  id: string;
  commitHash: string;
  branch: string;
  status: "queued" | "running" | "success" | "failed" | "cancelled";
  trigger: "push" | "pull_request";
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  logs?: string;
}

export const api = {
  register: (input: { username: string; email: string; password: string }) =>
    request<{ user: UserSummary; accessToken: string; refreshToken: string }>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    ),

  login: (input: { login: string; password: string }) =>
    request<{ user: UserSummary; accessToken: string; refreshToken: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  me: (token: string) => request<{ id: string; username: string }>("/api/auth/me", {}, token),

  getProfile: (username: string) => request<UserSummary>(`/api/users/${encodeURIComponent(username)}`),

  getMyProfile: (token: string) => request<UserSummary>("/api/users/me/profile", {}, token),

  updateProfile: (
    input: {
      displayName: string;
      bio: string;
      website: string;
      location: string;
      company: string;
      pronouns: string;
      status: string;
    },
    token: string,
  ) =>
    request<UserSummary>(
      "/api/users/me/profile",
      { method: "PATCH", body: JSON.stringify(input) },
      token,
    ),

  getPreferences: (token: string) =>
    request<UserPreferences>("/api/users/me/preferences", {}, token),

  updatePreferences: (
    input: Partial<Pick<UserPreferences, "appearance" | "emailNotifications" | "productUpdates" | "mentions">>,
    token: string,
  ) =>
    request<UserPreferences>(
      "/api/users/me/preferences",
      { method: "PATCH", body: JSON.stringify(input) },
      token,
    ),

  listSshKeys: (token: string) => request<SshKeySummary[]>("/api/users/me/ssh-keys", {}, token),

  addSshKey: (input: { title: string; publicKey: string }, token: string) =>
    request<SshKeySummary>(
      "/api/users/me/ssh-keys",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  deleteSshKey: (id: string, token: string) =>
    request<void>(`/api/users/me/ssh-keys/${encodeURIComponent(id)}`, { method: "DELETE" }, token),

  listPersonalAccessTokens: (token: string) =>
    request<PersonalAccessTokenSummary[]>("/api/users/me/tokens", {}, token),

  createPersonalAccessToken: (input: { name: string; scopes: string[] }, token: string) =>
    request<PersonalAccessTokenSummary & { token: string }>(
      "/api/users/me/tokens",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  revokePersonalAccessToken: (id: string, token: string) =>
    request<void>(`/api/users/me/tokens/${encodeURIComponent(id)}`, { method: "DELETE" }, token),

  listProjects: (username: string, token?: string) =>
    request<ProjectSummary[]>(`/api/users/${encodeURIComponent(username)}/projects`, {}, token),

  listMyProjects: (token: string) => request<ProjectSummary[]>("/api/users/me/projects", {}, token),

  createProject: (
    input: { title: string; description?: string; status?: ProjectSummary["status"] },
    token: string,
  ) =>
    request<ProjectSummary>(
      "/api/users/me/projects",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  updateProject: (
    id: string,
    input: { title?: string; description?: string; status?: ProjectSummary["status"] },
    token: string,
  ) =>
    request<ProjectSummary>(
      `/api/users/me/projects/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
      token,
    ),

  deleteProject: (id: string, token: string) =>
    request<void>(`/api/users/me/projects/${encodeURIComponent(id)}`, { method: "DELETE" }, token),

  listPackages: (username: string, token?: string) =>
    request<PackageSummary[]>(`/api/users/${encodeURIComponent(username)}/packages`, {}, token),

  listMyPackages: (token: string) => request<PackageSummary[]>("/api/users/me/packages", {}, token),

  createPackage: (
    input: {
      name: string;
      version: string;
      description?: string;
      ecosystem: PackageSummary["ecosystem"];
      visibility: PackageSummary["visibility"];
    },
    token: string,
  ) =>
    request<PackageSummary>(
      "/api/users/me/packages",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  updatePackage: (
    id: string,
    input: {
      name?: string;
      version?: string;
      description?: string;
      ecosystem?: PackageSummary["ecosystem"];
      visibility?: PackageSummary["visibility"];
    },
    token: string,
  ) =>
    request<PackageSummary>(
      `/api/users/me/packages/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
      token,
    ),

  deletePackage: (id: string, token: string) =>
    request<void>(`/api/users/me/packages/${encodeURIComponent(id)}`, { method: "DELETE" }, token),

  logout: (refreshToken: string, token: string) =>
    request<void>(
      "/api/auth/logout",
      { method: "POST", body: JSON.stringify({ refreshToken }) },
      token,
    ),

  changePassword: (input: { currentPassword: string; newPassword: string }, token: string) =>
    request<void>(
      "/api/auth/change-password",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  listRepos: (owner: string, token?: string) =>
    request<RepositorySummary[]>(`/api/repos/${encodeURIComponent(owner)}`, {}, token),

  createRepo: (
    input: { name: string; description?: string; visibility?: "public" | "private" },
    token: string,
  ) =>
    request<RepositorySummary>(
      "/api/repos",
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  getRepo: (owner: string, repo: string, token?: string) =>
    request<RepositorySummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {},
      token,
    ),

  listBranches: (owner: string, repo: string, token?: string) =>
    request<BranchSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
      {},
      token,
    ),

  listCommits: (owner: string, repo: string, branch: string, token?: string) =>
    request<CommitSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?branch=${encodeURIComponent(branch)}`,
      {},
      token,
    ),

  getTree: (owner: string, repo: string, branch: string, subPath: string, token?: string) =>
    request<{ commitHash: string; entries: TreeEntry[] }>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree/${encodeURIComponent(branch)}${subPath ? `?path=${encodeURIComponent(subPath)}` : ""}`,
      {},
      token,
    ),

  getBlob: (owner: string, repo: string, branch: string, filePath: string, token?: string) =>
    request<{ path: string; hash: string; content: string }>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/blob/${encodeURIComponent(branch)}/${filePath.split("/").map(encodeURIComponent).join("/")}`,
      {},
      token,
    ),

  listIssues: (owner: string, repo: string, token?: string) =>
    request<IssueSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
      {},
      token,
    ),

  getIssue: (owner: string, repo: string, number: number, token?: string) =>
    request<IssueSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${number}`,
      {},
      token,
    ),

  createIssue: (
    owner: string,
    repo: string,
    input: { title: string; body?: string },
    token: string,
  ) =>
    request<IssueSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      token,
    ),

  listIssueComments: (owner: string, repo: string, number: number, token?: string) =>
    request<IssueCommentSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${number}/comments`,
      {},
      token,
    ),

  createIssueComment: (owner: string, repo: string, number: number, body: string, token: string) =>
    request<IssueCommentSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${number}/comments`,
      { method: "POST", body: JSON.stringify({ body }) },
      token,
    ),

  listPulls: (owner: string, repo: string, token?: string) =>
    request<PullRequestSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
      {},
      token,
    ),

  getPull: (owner: string, repo: string, number: number, token?: string) =>
    request<PullRequestSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}`,
      {},
      token,
    ),

  listPullReviews: (owner: string, repo: string, number: number, token?: string) =>
    request<PullRequestReviewSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}/reviews`,
      {},
      token,
    ),

  createPullReview: (
    owner: string,
    repo: string,
    number: number,
    input: { state: PullRequestReviewSummary["state"]; body?: string },
    token: string,
  ) =>
    request<PullRequestReviewSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}/reviews`,
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  listPullFiles: (owner: string, repo: string, number: number, token?: string) =>
    request<ChangedFileSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}/files`,
      {},
      token,
    ),

  createPull: (
    owner: string,
    repo: string,
    input: { title: string; body?: string; sourceBranch: string; targetBranch: string },
    token: string,
  ) =>
    request<PullRequestSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`,
      { method: "POST", body: JSON.stringify(input) },
      token,
    ),

  mergePull: (owner: string, repo: string, number: number, token: string) =>
    request<PullRequestSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}/merge`,
      { method: "POST" },
      token,
    ),

  listPipelines: (owner: string, repo: string, token?: string) =>
    request<PipelineSummary[]>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions`,
      {},
      token,
    ),

  closeIssue: (owner: string, repo: string, number: number, token: string) =>
    request<IssueSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${number}/close`,
      { method: "POST" },
      token,
    ),

  reopenIssue: (owner: string, repo: string, number: number, token: string) =>
    request<IssueSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${number}/reopen`,
      { method: "POST" },
      token,
    ),

  closePull: (owner: string, repo: string, number: number, token: string) =>
    request<PullRequestSummary>(
      `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}/close`,
      { method: "POST" },
      token,
    ),
};
