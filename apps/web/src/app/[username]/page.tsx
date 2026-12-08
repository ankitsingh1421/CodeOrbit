"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type RepositorySummary } from "@/lib/api";

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { session } = useAuth();
  const [repositories, setRepositories] = useState<RepositorySummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const isOwnProfile = session?.user.username === username;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .listRepos(String(username), session?.accessToken)
      .then((result) => {
        if (active) setRepositories(result);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error ? requestError.message : "Could not load repositories.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [session?.accessToken, username]);

  return (
    <>
      <div className="profile-header">
        <span className="avatar avatar-lg" aria-hidden="true">
          {String(username).slice(0, 2).toUpperCase()}
        </span>
        <div className="profile-header-info">
          <h1>{username}</h1>
          <p className="muted">@{username}</p>
        </div>
        {isOwnProfile && (
          <Link href="/new" className="btn btn-primary btn-sm">
            Create repository
          </Link>
        )}
      </div>

      <div className="activity-layout">
        <section>
          <div className="row between" style={{ marginBottom: 11 }}>
            <h2 className="section-title">Repositories</h2>
            <span className="tab-count">{repositories.length}</span>
          </div>
          {error && (
            <p className="notice" role="alert">
              Could not load repositories: {error}
            </p>
          )}
          {loading ? (
            <p className="small muted" role="status">
              Loading repositories…
            </p>
          ) : repositories.length ? (
            <div className="feature-grid profile-repo-grid">
              {repositories.map((repository) => (
                <article key={repository.id} className="feature-card">
                  <div className="row between">
                    <Link
                      href={`/${repository.owner}/${repository.name}`}
                      className="issue-title"
                    >
                      {repository.name}
                    </Link>
                    <span className="pill">
                      {repository.visibility === "public" ? "Public" : "Private"}
                    </span>
                  </div>
                  <p className="small muted" style={{ margin: "9px 0 16px" }}>
                    {repository.description || "No description provided."}
                  </p>
                  <p className="tiny muted">
                    Updated {new Date(repository.updatedAt).toLocaleDateString()}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            !error && (
              <div className="empty">
                <strong>No repositories yet</strong>
                {isOwnProfile
                  ? "Create a repository to start building."
                  : "This user has no public repositories."}
                {isOwnProfile && (
                  <Link href="/new" className="btn btn-primary">
                    Create repository
                  </Link>
                )}
              </div>
            )
          )}
        </section>
      </div>
    </>
  );
}
