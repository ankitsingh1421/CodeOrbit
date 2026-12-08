"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type IssueSummary } from "@/lib/api";

export default function IssuesPage() {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const { session } = useAuth();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<"open" | "closed">("open");
  const [sort, setSort] = useState("Newest");
  const [allIssues, setAllIssues] = useState<IssueSummary[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .listIssues(String(username), String(repo), session?.accessToken)
      .then((issues) => active && setAllIssues(issues))
      .catch(
        (requestError: unknown) =>
          active &&
          setError(requestError instanceof Error ? requestError.message : "Could not load issues."),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  const issues = useMemo(() => {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    return allIssues
      .filter((issue) => {
        if (issue.state !== state) return false;
        return tokens.every((token) => {
          if (token.startsWith("is:")) return issue.state === token.slice(3);
          if (token.startsWith("label:"))
            return (issue.labels ?? []).some((label) => label.includes(token.slice(6)));
          if (token.startsWith("author:"))
            return (issue.authorId ?? "").toLowerCase().includes(token.slice(7));
          return `${issue.title} ${issue.body} ${(issue.labels ?? []).join(" ")}`
            .toLowerCase()
            .includes(token);
        });
      })
      .sort((a, b) =>
        sort === "Oldest"
          ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
  }, [allIssues, query, sort, state]);

  const openCount = allIssues.filter((issue) => issue.state === "open").length;
  const closedCount = allIssues.length - openCount;

  async function createIssue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      setError("Sign in to open an issue.");
      return;
    }
    try {
      const issue = await api.createIssue(
        String(username),
        String(repo),
        { title: newTitle.trim(), body: newBody.trim() },
        session.accessToken,
      );
      setAllIssues((current) => [issue, ...current]);
      setQuery("");
      setState("open");
      setNewTitle("");
      setNewBody("");
      setCreateOpen(false);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create issue.");
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Talk through the work</p>
          <h1>Issues</h1>
          <p>Questions, ideas, and bugs — ready for the team.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          ＋ New issue
        </button>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <div className="metric-grid">
        <div className="metric">
          <strong>{openCount}</strong>
          <span>open issues</span>
        </div>
        <div className="metric">
          <strong>{closedCount}</strong>
          <span>closed issues</span>
        </div>
        <div className="metric">
          <strong>
            {allIssues.filter((issue) => (issue.labels ?? []).includes("bug")).length}
          </strong>
          <span>labeled bug</span>
        </div>
        <div className="metric">
          <strong>{allIssues.filter((issue) => issue.authorId === session?.user.id).length}</strong>
          <span>opened by you</span>
        </div>
      </div>
      <div className="list-card">
        <div className="filter-row issue-filters">
          <div className="row gap-1">
            <button
              className={`btn btn-sm ${state === "open" ? "btn-secondary" : "btn-quiet"}`}
              onClick={() => setState("open")}
            >
              ◉ Open <span className="tab-count">{openCount}</span>
            </button>
            <button
              className={`btn btn-sm ${state === "closed" ? "btn-secondary" : "btn-quiet"}`}
              onClick={() => setState("closed")}
            >
              ✓ Closed <span className="tab-count">{closedCount}</span>
            </button>
          </div>
          <input
            id="issue-search"
            className="field filter-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={`is:open label:bug author:${username}`}
            aria-label="Filter issues"
          />
          <select
            className="select"
            style={{ width: "auto" }}
            value={sort}
            onChange={(event) => setSort(event.target.value)}
            aria-label="Sort issues"
          >
            <option>Newest</option>
            <option>Oldest</option>
          </select>
        </div>
        {createOpen && (
          <div className="modal-backdrop" role="presentation" onClick={() => setCreateOpen(false)}>
            <form
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-issue-title"
              onSubmit={createIssue}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="row between">
                <h2 id="create-issue-title">Open a new issue</h2>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Close dialog"
                  onClick={() => setCreateOpen(false)}
                >
                  ×
                </button>
              </div>
              <p>Share a question, bug, or idea with the project.</p>
              <label className="label" htmlFor="new-issue-title">
                Title
              </label>
              <input
                id="new-issue-title"
                className="field"
                value={newTitle}
                onChange={(event) => setNewTitle(event.target.value)}
                placeholder="A short, clear title"
                required
              />
              <label className="label" htmlFor="new-issue-body">
                Description
              </label>
              <textarea
                id="new-issue-body"
                className="textarea"
                rows={5}
                value={newBody}
                onChange={(event) => setNewBody(event.target.value)}
                placeholder="Add any details that will help others understand..."
              />
              <div className="row between" style={{ marginTop: 16 }}>
                <span className="small muted">
                  {session
                    ? `Opening issue as @${session.user.username}`
                    : "Sign in to open an issue."}
                </span>
                <button className="btn btn-primary" type="submit" disabled={!session}>
                  Create issue
                </button>
              </div>
            </form>
          </div>
        )}
        {loading ? (
          <div className="empty" role="status">
            Loading issues…
          </div>
        ) : (
          issues.map((issue) => (
            <div className="list-row" key={issue.id}>
              <div className="row gap-3">
                <span className={`activity-dot ${issue.state === "closed" ? "pill-purple" : ""}`}>
                  {issue.state === "open" ? "◉" : "✓"}
                </span>
                <div>
                  <Link
                    className="issue-title"
                    href={`/${username}/${repo}/issues/${issue.number}`}
                  >
                    {issue.title}
                  </Link>
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    #{issue.number} opened by{" "}
                    {issue.authorId === session?.user.id ? username : "a contributor"}{" "}
                    {new Date(issue.createdAt).toLocaleString()}
                  </p>
                  {!!issue.labels?.length && (
                    <div className="row gap-2" style={{ marginTop: 7 }}>
                      {issue.labels.map((label) => (
                        <span className="pill" key={label}>
                          {label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
        {!loading && !error && !issues.length && (
          <div className="empty">
            <strong>No {state} issues</strong>
            {query ? "Try changing the filter." : "Create an issue to start a discussion."}
          </div>
        )}
      </div>
    </>
  );
}
