"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, ApiError, type IssueSummary } from "@/lib/api";

export default function IssuesPage() {
  const { session } = useAuth();
  const params = useParams<{ username: string; repo: string }>();
  const [issues, setIssues] = useState<IssueSummary[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function refresh() {
    api.listIssues(params.username, params.repo, session?.accessToken).then(setIssues);
  }

  useEffect(refresh, [params.username, params.repo, session?.accessToken]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.createIssue(params.username, params.repo, { title, body }, session.accessToken);
      setTitle("");
      setBody("");
      setShowCreate(false);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-ink">Issues</h2>
        {session && (
          <button onClick={() => setShowCreate((v) => !v)} className="btn-primary">
            New issue
          </button>
        )}
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="card mt-4 flex flex-col gap-3 p-4">
          <input
            className="input"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
          <textarea
            className="input min-h-24"
            placeholder="Describe the issue…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          {error && <p className="text-sm text-coral">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary w-fit disabled:opacity-60"
          >
            {submitting ? "Submitting…" : "Submit issue"}
          </button>
        </form>
      )}

      <div className="mt-4 flex flex-col divide-y divide-border rounded-lg border border-border">
        {issues === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {issues?.length === 0 && <p className="p-4 text-sm text-ink-muted">No issues yet.</p>}
        {issues?.map((issue) => (
          <div key={issue.id} className="flex items-center gap-3 p-4">
              <span className={issue.state === "open" ? "badge-open" : "badge-closed"}>
                {issue.state}
              </span>
              <div>
                <p className="text-sm text-ink">{issue.title}</p>
                <p className="font-mono text-xs text-ink-muted">#{issue.number}</p>
              </div>
          </div>
        ))}
      </div>
    </div>
  );
}
