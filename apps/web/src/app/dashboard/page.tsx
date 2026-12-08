"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type RepositorySummary } from "@/lib/api";

export default function DashboardPage() {
  const [query, setQuery] = useState("");
  const { session, loading } = useAuth();
  const username = session?.user.username ?? "";
  const [repositories, setRepositories] = useState<RepositorySummary[]>([]);
  const [requestError, setRequestError] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    if (!session) {
      setRepositories([]);
      setLoaded(!loading);
      return () => {
        active = false;
      };
    }
    setLoaded(false);
    setRequestError("");
    api
      .listRepos(username, session.accessToken)
      .then((result) => {
        if (active) setRepositories(result);
      })
      .catch((error: unknown) => {
        if (active)
          setRequestError(error instanceof Error ? error.message : "Could not load repositories.");
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [loading, session, username]);

  const repos = useMemo(
    () =>
      repositories.filter((repo) =>
        `${repo.name} ${repo.description}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [query, repositories],
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Your workspace</p>
          <h1>Good morning, {session?.user.displayName || username || "developer"}</h1>
          <p>Your repositories are ready when you are.</p>
        </div>
        <Link href="/new" className="btn btn-primary">
          ＋ New repository
        </Link>
      </div>
      {loading ? (
        <div className="empty" role="status">
          Loading your workspace…
        </div>
      ) : !session ? (
        <div className="empty">
          <strong>Sign in to see your workspace</strong>
          Your repositories and activity will appear here after you connect your CodeOrbit account.
          <Link href="/login" className="btn btn-primary">
            Sign in
          </Link>
        </div>
      ) : (
        <>
          {requestError && (
            <p className="notice" role="alert">
              Could not load repositories: {requestError}
            </p>
          )}
          {!loaded && (
            <p className="small muted" role="status">
              Loading repositories…
            </p>
          )}
          <div className="dashboard-grid">
            <aside className="dashboard-sidebar">
              <div className="side-heading">
                <span>Your repositories</span>
                <Link href="/new" className="text-link">
                  ＋
                </Link>
              </div>
              <input
                className="field repo-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find a repository..."
                aria-label="Find a repository"
              />
              {repos.map((repo) => (
                <Link className="mini-repo" href={`/${repo.owner}/${repo.name}`} key={repo.name}>
                  <span className="repo-monogram">{repo.name.slice(0, 1).toUpperCase()}</span>
                  <span>{repo.name}</span>
                </Link>
              ))}
              <Link href="/new" className="mini-repo muted">
                ＋ Create repository
              </Link>
            </aside>

            <section>
              <div className="card dash-section">
                <div className="dash-section-head">
                  <h2 className="section-title">Recent activity</h2>
                </div>
                <p className="small muted">
                  Activity history will appear here when the API exposes an activity feed.
                </p>
              </div>
              <div className="dash-section-head">
                <h2 className="section-title">
                  Your repositories <span className="tab-count">{repos.length}</span>
                </h2>
                <Link href="/new" className="text-link small">
                  ＋ New repository
                </Link>
              </div>
              <div className="list-card">
                {repos.slice(0, 4).map((repo) => (
                  <div className="list-row" key={repo.name}>
                    <div className="row gap-3">
                      <span className="repo-monogram">{repo.name.slice(0, 1).toUpperCase()}</span>
                      <div>
                        <Link href={`/${repo.owner}/${repo.name}`} className="issue-title">
                          {repo.name}
                        </Link>
                        <p className="small muted" style={{ margin: "3px 0 0" }}>
                          {repo.description}
                        </p>
                        <div className="row gap-3" style={{ marginTop: 7 }}>
                          <span className="tiny muted">
                            <i
                              style={{
                                display: "inline-block",
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: "var(--brand-primary)",
                                marginRight: 5,
                              }}
                            />
                            {repo.visibility === "public"
                              ? "Public repository"
                              : "Private repository"}
                          </span>
                          <span className="tiny muted">
                            Updated {new Date(repo.updatedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="pill">{repo.visibility}</span>
                  </div>
                ))}
                {loaded && !requestError && !repos.length && (
                  <div className="empty">
                    <strong>No repositories yet</strong>
                    Create a repository to start building.
                    <Link href="/new" className="btn btn-primary">
                      Create repository
                    </Link>
                  </div>
                )}
              </div>
            </section>

            <aside className="dashboard-aside">
              <div className="card dash-section">
                <div className="dash-section-head">
                  <h2 className="section-title">Quick start</h2>
                  <span className="pill pill-green">Orbit CLI</span>
                </div>
                <p className="small muted">Connect a local project to CodeOrbit.</p>
                <div className="starter">
                  <span className="tiny muted">Already have a project?</span>
                  <code>
                    orbit remote add origin
                    <br />
                    https://codeorbit.dev/{username}/project
                  </code>
                </div>
                <Link href="/new" className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>
                  Create your first repository
                </Link>
              </div>
              <div className="card dash-section">
                <h2 className="section-title">Your week</h2>
                <p className="small muted" style={{ margin: "6px 0 15px" }}>
                  Keep your momentum going.
                </p>
                <div className="row gap-3">
                  <span style={{ fontSize: 24, fontWeight: 750 }}>—</span>
                  <span className="small muted">
                    contribution data
                    <br />
                    is not available yet
                  </span>
                </div>
                <Link
                  href={`/${username}`}
                  className="text-link small"
                  style={{ display: "inline-block", marginTop: 14 }}
                >
                  View your profile →
                </Link>
              </div>
            </aside>
          </div>
        </>
      )}
    </>
  );
}
