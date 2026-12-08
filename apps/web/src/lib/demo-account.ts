const SESSION_KEY = "codeorbit.session";

export type DemoProfile = {
  username: string;
  displayName: string;
  email: string;
  bio: string;
  location: string;
  website: string;
  company: string;
  pronouns: string;
  status: string;
};

type StoredSession = {
  user?: {
    username?: string;
    email?: string;
    displayName?: string;
    bio?: string;
    location?: string;
    website?: string;
  };
};

export type DemoProjectStatus = "Planned" | "In progress" | "Done";
export type DemoProject = {
  id: string;
  title: string;
  description: string;
  status: DemoProjectStatus;
  updated: string;
};
export type DemoPackage = {
  id: string;
  name: string;
  description: string;
  ecosystem: "npm" | "Container";
  version: string;
  visibility: "Public" | "Private";
  published: string;
};

function readList<T>(key: string) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) ?? "[]") as unknown;
    return Array.isArray(stored) ? (stored as T[]) : [];
  } catch {
    window.localStorage.removeItem(key);
    return [];
  }
}

function defaultName(username: string) {
  return username
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function readDemoUsername() {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(SESSION_KEY) ?? "null",
    ) as StoredSession | null;
    return stored?.user?.username ?? "";
  } catch {
    window.localStorage.removeItem(SESSION_KEY);
    return "";
  }
}

export function readDemoProfile(username: string): DemoProfile {
  try {
    const session = JSON.parse(
      window.localStorage.getItem(SESSION_KEY) ?? "null",
    ) as StoredSession | null;
    const user = session?.user?.username === username ? session.user : null;
    const fallback: DemoProfile = {
      username,
      displayName: user?.displayName || defaultName(username),
      email: user?.email ?? "",
      bio: user?.bio ?? "",
      location: user?.location ?? "",
      website: user?.website ?? "",
      company: "",
      pronouns: "",
      status: "",
    };
    const saved = window.localStorage.getItem(`codeorbit.profile/${username}`);
    return saved
      ? { ...fallback, ...(JSON.parse(saved) as Partial<DemoProfile>), username }
      : fallback;
  } catch {
    window.localStorage.removeItem(`codeorbit.profile/${username}`);
    return {
      username,
      displayName: defaultName(username),
      email: "",
      bio: "",
      location: "",
      website: "",
      company: "",
      pronouns: "",
      status: "",
    };
  }
}

export function saveDemoProfile(profile: DemoProfile) {
  window.localStorage.setItem(`codeorbit.profile/${profile.username}`, JSON.stringify(profile));
}

export function readDemoProjects(username: string) {
  return readList<DemoProject>(`codeorbit.projects/${username}`);
}

export function saveDemoProjects(username: string, projects: DemoProject[]) {
  window.localStorage.setItem(`codeorbit.projects/${username}`, JSON.stringify(projects));
}

export function readDemoPackages(username: string) {
  return readList<DemoPackage>(`codeorbit.packages/${username}`);
}

export function saveDemoPackages(username: string, packages: DemoPackage[]) {
  window.localStorage.setItem(`codeorbit.packages/${username}`, JSON.stringify(packages));
}
