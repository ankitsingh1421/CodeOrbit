"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type BranchSummary, type CommitSummary } from "@/lib/api";

function commitDate(timestamp: number) {
  const milliseconds = timestamp < 10_000_000_000 ? timestamp * 1000 : timestamp;
  return new Date(milliseconds);
}

function dateLabel(date: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString();
}

export default function CommitsPage() {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const { session } = useAuth();
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [branch, setBranch] = useState("main");
  const [commits, setCommits] = useState<CommitSummary[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const base = `/${username}/${repo}`;

  useEffect(() => {
    let active = true;
    setError("");
    Promise.all([
      api.getRepo(String(username), String(repo), session?.accessToken),
      api.listBranches(String(username), String(repo), session?.accessToken),
    ])
      .then(([repository, result]) => {
        if (!active) return;
        setBranches(result);
        setBranch(
          result.find((item) => item.name === repository.defaultBranch)?.name ??
            repository.defaultBranch,
        );
      })
      .catch(
        (requestError: unknown) =>
          active &&
          setError(
            requestError instanceof Error ? requestError.message : "Could not load branches.",
          ),
      );
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  useEffect(() => {
    let active = true;
    setError("");
    api
      .listCommits(String(username), String(repo), branch, session?.accessToken)
      .then((result) => active && setCommits(result))
      .catch(
        (requestError: unknown) =>
          active &&
          setError(
            requestError instanceof Error ? requestError.message : "Could not load commits.",
          ),
      );
    return () => {
      active = false;
    };
  }, [branch, repo, session?.accessToken, username]);

  const grouped = commits.reduce<Record<string, CommitSummary[]>>((groups, commit) => {
    const label = dateLabel(commitDate(commit.author.timestamp));
    groups[label] = [...(groups[label] ?? []), commit];
    return groups;
  }, {});

  async function copySha(sha: string) {
    try {
      await navigator.clipboard.writeText(sha);
      setNotice("Commit SHA copied.");
    } catch {
      setNotice("Clipboard access is unavailable. Select the SHA to copy it.");
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Project history</p>
          <h1>Commits</h1>
          <p>Changes recorded on {branch}.</p>
        </div>
        <Link href={base} className="btn btn-secondary btn-sm">
          ← Back to code
        </Link>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <div className="list-card">
        <div className="list-row" style={{ background: "var(--bg-elevated)" }}>
          <span className="small">
            <strong>{branch}</strong> · {commits.length} commits
          </span>
          <label className="sr-only" htmlFor="commit-branch">
            Select branch
          </label>
          <select
            id="commit-branch"
            className="select"
            style={{ width: "auto" }}
            value={branch}
            onChange={(event) => setBranch(event.target.value)}
            disabled={!branches.length}
          >
            {branches.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        {Object.entries(grouped).map(([label, items]) => (
          <section key={label}>
            <div className="commit-group-label">
              <p className="eyebrow">{label}</p>
            </div>
            {items.map((commit) => (
              <div className="list-row" key={commit.hash}>
                <div className="row gap-3">
                  <span className="activity-dot">↗</span>
                  <div>
                    <Link className="issue-title" href={`${base}/commit/${commit.hash}`}>
                      {commit.message.split("\n")[0]}
                    </Link>
                    <p className="small muted" style={{ margin: "3px 0 0" }}>
                      {commit.author.name} · {commitDate(commit.author.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="row gap-2">
                  <Link className="mono small text-link" href={`${base}/commit/${commit.hash}`}>
                    {commit.hash.slice(0, 8)}
                  </Link>
                  <button className="btn btn-secondary btn-sm" onClick={() => copySha(commit.hash)}>
                    Copy SHA
                  </button>
                </div>
              </div>
            ))}
          </section>
        ))}
        {!error && commits.length === 0 && (
          <div className="empty">
            <strong>No commits on this branch</strong>
            Push a commit with the Orbit CLI to start the repository history.
          </div>
        )}
      </div>
    </>
  );
}
