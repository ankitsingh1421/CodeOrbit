"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type RepositorySummary } from "@/lib/api";
import { readDemoProfile, type DemoProfile } from "@/lib/demo-account";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [profile, setProfile] = useState<DemoProfile | null>(null);
  const [repos, setRepos] = useState<RepositorySummary[]>([]);
  const [dragged, setDragged] = useState<string | null>(null);
  const [active, setActive] = useState("Overview");
  const [profileError, setProfileError] = useState("");
  const [loadingRepos, setLoadingRepos] = useState(true);
  const { session } = useAuth();
  const isOwnProfile = session?.user.username === username;

  useEffect(() => {
    const currentUsername = String(username);
    setProfile(isOwnProfile ? readDemoProfile(currentUsername) : null);
    let order: string[] = [];
    try {
      order = JSON.parse(
        window.localStorage.getItem(`codeorbit.pinned/${currentUsername}`) ?? "[]",
      ) as string[];
    } catch {
      window.localStorage.removeItem(`codeorbit.pinned/${currentUsername}`);
    }
    setLoadingRepos(true);
    setProfileError("");
    api
      .listRepos(currentUsername, session?.accessToken)
      .then((repositories) => {
        const ranks = new Map(order.map((name, index) => [name, index]));
        setRepos(
          [...repositories].sort(
            (left, right) =>
              (ranks.get(left.name) ?? Number.MAX_SAFE_INTEGER) -
              (ranks.get(right.name) ?? Number.MAX_SAFE_INTEGER),
          ),
        );
      })
      .catch((error: unknown) =>
        setProfileError(error instanceof Error ? error.message : "Could not load repositories."),
      )
      .finally(() => setLoadingRepos(false));
  }, [isOwnProfile, session?.accessToken, username]);

  function reorder(target: string) {
    if (!dragged || dragged === target) return;
    setRepos((items) => {
      const next = [...items];
      const from = next.findIndex((item) => item.name === dragged);
      const to = next.findIndex((item) => item.name === target);
      if (from < 0 || to < 0) return items;
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      window.localStorage.setItem(
        `codeorbit.pinned/${String(username)}`,
        JSON.stringify(next.map((item) => item.name)),
      );
      return next;
    });
    setDragged(null);
  }

  const tabs = ["Overview", "Repositories", "Projects", "Packages"];
  const visibleRepos = active === "Overview" ? repos.slice(0, 4) : repos;

  return (
    <>
      <div className="profile-header">
        <span className="avatar avatar-lg">
          {(profile?.displayName || String(username))
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()}
        </span>
        <div className="profile-header-info">
          <h1>{profile?.displayName || username}</h1>
          <p className="muted">@{username}</p>
          <p>{profile?.bio || "Add a short bio to tell people what you’re working on."}</p>
          {profile?.status && <span className="pill pill-green">● {profile.status}</span>}
          <div className="profile-details">
            {profile?.company && <span>▣ {profile.company}</span>}
            {profile?.location && <span>⌖ {profile.location}</span>}
            {profile?.website && (
              <a href={profile.website} target="_blank" rel="noreferrer">
                ↗ {profile.website.replace(/^https?:\/\//, "")}
              </a>
            )}
            {profile?.pronouns && <span>{profile.pronouns}</span>}
          </div>
        </div>
        {isOwnProfile && (
          <Link href="/settings?section=Profile" className="btn btn-secondary btn-sm">
            Edit profile
          </Link>
        )}
      </div>

      <nav className="tabs" aria-label="Profile sections">
        {tabs.map((item) => (
          <button
            key={item}
            className={`tab${active === item ? " tab-active" : ""}`}
            onClick={() => setActive(item)}
          >
            {item}
            {item === "Repositories" && <span className="tab-count">{repos.length}</span>}
          </button>
        ))}
      </nav>

      {profileError && (
        <p className="notice" role="alert">
          Could not load repositories: {profileError}
        </p>
      )}
      {active === "Projects" || active === "Packages" ? (
        <section className="card profile-collection-prompt">
          <div>
            <h2>{active}</h2>
            <p>
              {active === "Projects"
                ? "Plan and track work across repositories."
                : "Explore and manage packages published to your workspace."}
            </p>
          </div>
          <Link href={`/${username}/${active.toLowerCase()}`} className="btn btn-primary">
            Open {active.toLowerCase()} →
          </Link>
        </section>
      ) : (
        <div className="activity-layout">
          <section>
            <div className="row between" style={{ marginBottom: 11 }}>
              <h2 className="section-title">
                {active === "Overview" ? "Pinned repositories" : "Repositories"}
              </h2>
              {active === "Overview" && <span className="tiny muted">Drag to reorder</span>}
            </div>
            {loadingRepos ? (
              <p className="small muted" role="status">
                Loading repositories…
              </p>
            ) : visibleRepos.length ? (
              <div className="feature-grid profile-repo-grid">
                {visibleRepos.map((repo) => (
                  <article
                    key={repo.name}
                    className="feature-card"
                    draggable={active === "Overview"}
                    onDragStart={() => setDragged(repo.name)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => reorder(repo.name)}
                  >
                    <div className="row between">
                      <Link href={`/${username}/${repo.name}`} className="issue-title">
                        {repo.name}
                      </Link>
                      <span className="pill">
                        {repo.visibility === "public" ? "Public" : "Private"}
                      </span>
                    </div>
                    <p className="small muted" style={{ margin: "9px 0 16px" }}>
                      {repo.description || "No description provided."}
                    </p>
                    <div className="row gap-3 tiny muted">
                      <span>◷ Updated {new Date(repo.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="empty">
                <strong>No repositories yet</strong>
                {profileError || "Create a repository to start building."}
                {isOwnProfile && (
                  <Link href="/new" className="btn btn-primary">
                    Create repository
                  </Link>
                )}
              </div>
            )}
            {active === "Overview" && (
              <section className="card dash-section profile-activity-card">
                <div className="dash-section-head">
                  <div>
                    <h2 className="section-title">Contribution activity</h2>
                    <p className="small muted">
                      Contribution history is not available from the API yet.
                    </p>
                  </div>
                </div>
              </section>
            )}
          </section>
          <aside className="repo-side">
            <section>
              <h3>About</h3>
              <p>{profile?.bio || "No bio added yet."}</p>
              {!profile?.company && !profile?.location && !profile?.website && (
                <p className="small muted">Profile details can be added in Settings.</p>
              )}
              {isOwnProfile && (
                <Link href="/settings?section=Profile" className="text-link">
                  Edit profile details →
                </Link>
              )}
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
