"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type CommitSummary, type RepositorySummary } from "@/lib/api";

export default function CommitDetailPage() {
  const { username, repo, sha } = useParams<{ username: string; repo: string; sha: string }>();
  const { session } = useAuth();
  const [commit, setCommit] = useState<CommitSummary | null>(null);
  const [repository, setRepository] = useState<RepositorySummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    Promise.all([
      api.getRepo(String(username), String(repo), session?.accessToken),
      api.listBranches(String(username), String(repo), session?.accessToken),
    ])
      .then(async ([repoInfo, branches]) => {
        const history = await Promise.all(
          branches.map((branch) =>
            api.listCommits(String(username), String(repo), branch.name, session?.accessToken),
          ),
        );
        if (!active) return;
        setRepository(repoInfo);
        setCommit(history.flat().find((item) => item.hash.startsWith(String(sha))) ?? null);
      })
      .catch(
        (requestError: unknown) =>
          active &&
          setError(requestError instanceof Error ? requestError.message : "Could not load commit."),
      );
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, sha, username]);

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            Commit <code>{String(sha).slice(0, 8)}</code>
          </p>
          <h1>
            {commit?.message.split("\n")[0] ?? (error ? "Commit unavailable" : "Loading commit…")}
          </h1>
          {commit && (
            <p>
              {commit.author.name} committed{" "}
              {new Date(
                commit.author.timestamp < 10_000_000_000
                  ? commit.author.timestamp * 1000
                  : commit.author.timestamp,
              ).toLocaleString()}{" "}
              to{" "}
              <Link href={`/${username}/${repo}`} className="text-link">
                {repo}
              </Link>
            </p>
          )}
        </div>
        <Link href={`/${username}/${repo}/commits`} className="btn btn-secondary btn-sm">
          ← Commits
        </Link>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {commit && (
        <>
          <div className="metric-grid commit-metadata-grid">
            <div className="metric">
              <strong className="mono commit-sha">{commit.hash.slice(0, 12)}</strong>
              <span>commit SHA</span>
            </div>
            <div className="metric">
              <strong className="mono commit-sha">{commit.tree.slice(0, 12)}</strong>
              <span>tree SHA</span>
            </div>
            <div className="metric">
              <strong>{commit.parent ? commit.parent.slice(0, 8) : "—"}</strong>
              <span>parent commit</span>
            </div>
            <div className="metric">
              <strong>{repository?.defaultBranch ?? "—"}</strong>
              <span>default branch</span>
            </div>
          </div>
          <div className="empty commit-diff-unavailable">
            <strong>Commit diff is not available from the API yet</strong>
            The API provides commit history and repository contents, but does not yet expose a
            commit-diff endpoint.
            <Link href={`/${username}/${repo}`} className="text-link">
              Browse repository files →
            </Link>
          </div>
        </>
      )}
      {!commit && !error && <div className="empty">Loading commit details…</div>}
    </>
  );
}
