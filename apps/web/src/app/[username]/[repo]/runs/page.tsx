"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type PipelineSummary } from "@/lib/api";

const icon: Record<PipelineSummary["status"], string> = {
  success: "✓",
  running: "◌",
  failed: "×",
  queued: "◷",
  cancelled: "—",
};
const color: Record<PipelineSummary["status"], string> = {
  success: "var(--status-success)",
  running: "var(--blue)",
  failed: "var(--red)",
  queued: "var(--yellow)",
  cancelled: "var(--text-muted)",
};

export default function RunsPage() {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const { session } = useAuth();
  const [filter, setFilter] = useState("All runs");
  const [runs, setRuns] = useState<PipelineSummary[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .listPipelines(String(username), String(repo), session?.accessToken)
      .then((result) => active && setRuns(result))
      .catch(
        (requestError: unknown) =>
          active &&
          setError(
            requestError instanceof Error ? requestError.message : "Could not load workflow runs.",
          ),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  const visibleRuns = useMemo(
    () => runs.filter((run) => filter === "All runs" || run.status === filter.toLowerCase()),
    [filter, runs],
  );

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Automated workflows</p>
          <h1>Actions</h1>
          <p>Builds and checks triggered by activity in this repository.</p>
        </div>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <div className="list-card">
        <div className="filter-row issue-filters">
          <select
            className="select"
            style={{ width: "auto" }}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option>All runs</option>
            <option>Success</option>
            <option>Failed</option>
            <option>Running</option>
            <option>Queued</option>
            <option>Cancelled</option>
          </select>
          <span className="small muted" style={{ marginLeft: "auto" }}>
            {runs.length} workflow runs
          </span>
        </div>
        {loading ? (
          <div className="empty" role="status">
            Loading workflow runs…
          </div>
        ) : (
          visibleRuns.map((run) => (
            <details className="list-row workflow-run" key={run.id}>
              <summary className="row between workflow-run-summary">
                <div className="row gap-3">
                  <span style={{ color: color[run.status], fontSize: 20 }}>{icon[run.status]}</span>
                  <div>
                    <strong className="issue-title">
                      {run.trigger === "push" ? "Push workflow" : "Pull request workflow"}
                    </strong>
                    <p className="small muted" style={{ margin: "4px 0 0" }}>
                      {run.branch} · {new Date(run.createdAt).toLocaleString()} ·{" "}
                      <code>{run.commitHash.slice(0, 8)}</code>
                    </p>
                  </div>
                </div>
                <span
                  className={`pill ${run.status === "success" ? "pill-green" : run.status === "failed" ? "pill-red" : run.status === "running" ? "pill-blue" : ""}`}
                >
                  {run.status}
                </span>
              </summary>
              <div className="workflow-run-details">
                <p className="small muted">
                  {run.startedAt && `Started ${new Date(run.startedAt).toLocaleString()}`}
                  {run.finishedAt && ` · Finished ${new Date(run.finishedAt).toLocaleString()}`}
                </p>
                {run.logs ? (
                  <pre className="code-block workflow-log">{run.logs}</pre>
                ) : (
                  <p className="small muted">No logs have been recorded for this run.</p>
                )}
                <Link
                  href={`/${username}/${repo}/commit/${run.commitHash}`}
                  className="text-link small"
                >
                  View triggering commit →
                </Link>
              </div>
            </details>
          ))
        )}
        {!loading && !error && !visibleRuns.length && (
          <div className="empty">
            <strong>No workflow runs</strong>
            Push a commit with the Orbit CLI to trigger a pipeline.
          </div>
        )}
      </div>
    </>
  );
}
