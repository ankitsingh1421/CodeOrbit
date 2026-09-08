"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, ApiError, type PullRequestSummary } from "@/lib/api";

export default function PullsPage() {
  const { session } = useAuth();
  const params = useParams<{ username: string; repo: string }>();
  const [pulls, setPulls] = useState<PullRequestSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mergingId, setMergingId] = useState<string | null>(null);

  function refresh() {
    api.listPulls(params.username, params.repo, session?.accessToken).then(setPulls);
  }

  useEffect(refresh, [params.username, params.repo, session?.accessToken]);

  async function handleMerge(pr: PullRequestSummary) {
    if (!session) return;
    setMergingId(pr.id);
    setError(null);
    try {
      await api.mergePull(params.username, params.repo, pr.number, session.accessToken);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Merge failed.");
    } finally {
      setMergingId(null);
    }
  }

  return (
    <div>
      <h2 className="text-lg font-medium text-ink">Pull Requests</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Created via <code>orbit push</code> + the API — this project&apos;s CLI focuses on the Git
        engine, so PRs are opened from here once both branches are pushed.
      </p>

      {error && <p className="mt-3 text-sm text-coral">{error}</p>}

      <div className="mt-4 flex flex-col divide-y divide-border rounded-lg border border-border">
        {pulls === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {pulls?.length === 0 && <p className="p-4 text-sm text-ink-muted">No pull requests yet.</p>}
        {pulls?.map((pr) => (
          <div key={pr.id} className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span
                className={
                  pr.state === "open"
                    ? "badge-open"
                    : pr.state === "merged"
                      ? "badge-merged"
                      : "badge-closed"
                }
              >
                {pr.state}
              </span>
              <div>
                <p className="text-sm text-ink">{pr.title}</p>
                <p className="font-mono text-xs text-ink-muted">
                  #{pr.number} · {pr.sourceBranch} → {pr.targetBranch}
                </p>
              </div>
            </div>
            {pr.state === "open" && session && (
              <button
                onClick={() => handleMerge(pr)}
                disabled={mergingId === pr.id}
                className="btn-primary disabled:opacity-60"
              >
                {mergingId === pr.id ? "Merging…" : "Merge"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
