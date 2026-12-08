"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type IssueSummary } from "@/lib/api";

export default function IssueDetailPage() {
  const { username, repo, number } = useParams<{
    username: string;
    repo: string;
    number: string;
  }>();
  const { session } = useAuth();
  const [issue, setIssue] = useState<IssueSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getIssue(String(username), String(repo), Number(number), session?.accessToken)
      .then((result) => active && setIssue(result))
      .catch(
        (requestError: unknown) =>
          active &&
          setError(requestError instanceof Error ? requestError.message : "Could not load issue."),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [number, repo, session?.accessToken, username]);

  async function toggleState() {
    if (!issue || !session) {
      setError("Sign in to update this issue.");
      return;
    }
    setUpdating(true);
    setError("");
    try {
      const updated =
        issue.state === "open"
          ? await api.closeIssue(String(username), String(repo), issue.number, session.accessToken)
          : await api.reopenIssue(
              String(username),
              String(repo),
              issue.number,
              session.accessToken,
            );
      setIssue(updated);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update issue.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <>
      {loading ? (
        <div className="empty" role="status">
          Loading issue…
        </div>
      ) : !issue ? (
        <div className="empty">
          <strong>Could not load this issue</strong>
          {error || "The issue may not exist or you may not have permission to view it."}
          <Link href={`/${username}/${repo}/issues`} className="btn btn-secondary">
            All issues
          </Link>
        </div>
      ) : (
        <>
          <div className="page-heading">
            <div>
              <p className="eyebrow">Issue #{issue.number}</p>
              <h1>{issue.title}</h1>
              <p>
                <span className={`pill ${issue.state === "open" ? "pill-green" : "pill-purple"}`}>
                  {issue.state}
                </span>{" "}
                &nbsp; opened by{" "}
                {session && issue.authorId === session.user.id
                  ? session.user.username
                  : "a contributor"}{" "}
                {new Date(issue.createdAt).toLocaleString()}
              </p>
            </div>
            <Link href={`/${username}/${repo}/issues`} className="btn btn-secondary btn-sm">
              ← All issues
            </Link>
          </div>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          <div className="activity-layout">
            <section>
              <div className="timeline">
                <article className="timeline-item active">
                  <div className="card-flat issue-thread-card">
                    <div className="row gap-2">
                      <span className="avatar issue-avatar">
                        {session && issue.authorId === session.user.id
                          ? session.user.username.slice(0, 2).toUpperCase()
                          : "CO"}
                      </span>
                      <strong className="small">
                        {session && issue.authorId === session.user.id
                          ? session.user.username
                          : "Contributor"}
                      </strong>
                      <span className="tiny muted">opened this issue</span>
                    </div>
                    <p className="small issue-body">{issue.body || "No description provided."}</p>
                  </div>
                </article>
                <article className="timeline-item">
                  <div className="card-flat issue-thread-card">
                    <strong className="small">Comments</strong>
                    <p className="small muted issue-body">
                      The current API supports issue creation and open/close state, but does not yet
                      provide issue comments.
                    </p>
                  </div>
                </article>
              </div>
            </section>
            <aside className="repo-side">
              <section>
                <h3>Assignees</h3>
                <p className="small muted">Assignee management is not exposed by the API yet.</p>
              </section>
              <section>
                <h3>Labels</h3>
                {issue.labels?.length ? (
                  <div className="row gap-2">
                    {issue.labels.map((label) => (
                      <span className="pill" key={label}>
                        {label}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="small muted">No labels.</p>
                )}
              </section>
              <section>
                <h3>Milestone</h3>
                <p className="small muted">Milestones are not exposed by the API yet.</p>
              </section>
              <button
                className={`btn ${issue.state === "open" ? "btn-secondary" : "btn-primary"}`}
                onClick={toggleState}
                disabled={updating || !session}
              >
                {updating ? "Saving…" : issue.state === "open" ? "Close issue" : "Reopen issue"}
              </button>
              {!session && <p className="help">Sign in to change issue status.</p>}
            </aside>
          </div>
        </>
      )}
    </>
  );
}
