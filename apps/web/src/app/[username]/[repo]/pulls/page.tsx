"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type BranchSummary, type PullRequestSummary } from "@/lib/api";

export default function PullRequestsPage() {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const { session } = useAuth();
  const [filter, setFilter] = useState<"open" | "closed">("open");
  const [pulls, setPulls] = useState<PullRequestSummary[]>([]);
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sourceBranch, setSourceBranch] = useState("");
  const [targetBranch, setTargetBranch] = useState("main");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      api.listPulls(String(username), String(repo), session?.accessToken),
      api.listBranches(String(username), String(repo), session?.accessToken),
    ])
      .then(([pullList, branchList]) => {
        if (!active) return;
        setPulls(pullList);
        setBranches(branchList);
        setTargetBranch(
          branchList.find((item) => item.name === "main")?.name ?? branchList[0]?.name ?? "",
        );
        setSourceBranch(branchList.find((item) => item.name !== "main")?.name ?? "");
      })
      .catch(
        (requestError: unknown) =>
          active &&
          setError(
            requestError instanceof Error ? requestError.message : "Could not load pull requests.",
          ),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  const visiblePulls = useMemo(
    () =>
      pulls.filter((pull) => (filter === "open" ? pull.state === "open" : pull.state !== "open")),
    [filter, pulls],
  );
  const openCount = pulls.filter((pull) => pull.state === "open").length;
  const closedCount = pulls.length - openCount;

  async function createPull(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) {
      setError("Sign in to open a pull request.");
      return;
    }
    if (!sourceBranch || !targetBranch) {
      setError("This repository needs at least two branches before you can open a pull request.");
      return;
    }
    try {
      const pull = await api.createPull(
        String(username),
        String(repo),
        { title: title.trim(), body: body.trim(), sourceBranch, targetBranch },
        session.accessToken,
      );
      setPulls((current) => [pull, ...current]);
      setTitle("");
      setBody("");
      setCreateOpen(false);
      setFilter("open");
      setError("");
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not create pull request.",
      );
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Build together</p>
          <h1>Pull requests</h1>
          <p>Review proposed changes and keep good ideas moving.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          ＋ New pull request
        </button>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <div className="list-card">
        <div className="filter-row issue-filters">
          <button
            className={`btn btn-sm ${filter === "open" ? "btn-secondary" : "btn-quiet"}`}
            onClick={() => setFilter("open")}
          >
            ◉ Open <span className="tab-count">{openCount}</span>
          </button>
          <button
            className={`btn btn-sm ${filter === "closed" ? "btn-secondary" : "btn-quiet"}`}
            onClick={() => setFilter("closed")}
          >
            ✓ Closed <span className="tab-count">{closedCount}</span>
          </button>
          <span className="small muted" style={{ marginLeft: "auto" }}>
            Sort: Newest first
          </span>
        </div>
        {loading ? (
          <div className="empty" role="status">
            Loading pull requests…
          </div>
        ) : (
          visiblePulls.map((pull) => (
            <div className="list-row" key={pull.id}>
              <div className="row gap-3">
                <span className="pull-state-icon" aria-hidden="true">
                  {pull.state === "merged" ? "⑂" : pull.state === "open" ? "⇄" : "×"}
                </span>
                <div>
                  <Link className="issue-title" href={`/${username}/${repo}/pulls/${pull.number}`}>
                    {pull.title}
                  </Link>
                  <p className="small muted" style={{ margin: "4px 0 0" }}>
                    #{pull.number} {pull.sourceBranch} → {pull.targetBranch} · opened{" "}
                    {new Date(pull.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <span
                className={`pill ${pull.state === "merged" ? "pill-purple" : pull.state === "open" ? "pill-green" : ""}`}
              >
                {pull.state}
              </span>
            </div>
          ))
        )}
        {!loading && !visiblePulls.length && (
          <div className="empty">
            <strong>No {filter} pull requests</strong>
            Open a pull request to propose changes from one branch to another.
          </div>
        )}
      </div>
      {createOpen && (
        <div className="modal-backdrop" role="presentation" onClick={() => setCreateOpen(false)}>
          <form
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-pull-title"
            onSubmit={createPull}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="row between">
              <h2 id="create-pull-title">Open a pull request</h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close dialog"
                onClick={() => setCreateOpen(false)}
              >
                ×
              </button>
            </div>
            <p>Propose merging a branch into the target branch.</p>
            <label className="label" htmlFor="pull-title">
              Title
            </label>
            <input
              id="pull-title"
              className="field"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
            <label className="label" htmlFor="pull-body">
              Description
            </label>
            <textarea
              id="pull-body"
              className="textarea"
              rows={4}
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            <div className="pull-branch-fields">
              <div>
                <label className="label" htmlFor="pull-source">
                  Compare
                </label>
                <select
                  id="pull-source"
                  className="select"
                  value={sourceBranch}
                  onChange={(event) => setSourceBranch(event.target.value)}
                >
                  {branches
                    .filter((item) => item.name !== targetBranch)
                    .map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="pull-target">
                  Base
                </label>
                <select
                  id="pull-target"
                  className="select"
                  value={targetBranch}
                  onChange={(event) => setTargetBranch(event.target.value)}
                >
                  {branches
                    .filter((item) => item.name !== sourceBranch)
                    .map((item) => (
                      <option key={item.name} value={item.name}>
                        {item.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            {!session && <p className="help">Sign in to create a pull request.</p>}
            <div className="row between" style={{ marginTop: 16 }}>
              <span className="small muted">This request will be saved by the CodeOrbit API.</span>
              <button className="btn btn-primary" type="submit" disabled={!session}>
                Create pull request
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
