"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, type PipelineSummary, type DeploymentSummary } from "@/lib/api";

const STATUS_STYLES: Record<PipelineSummary["status"], string> = {
  queued: "bg-surface2 text-ink-muted",
  running: "bg-cyan/10 text-cyan",
  success: "bg-cyan/10 text-cyan",
  failed: "bg-coral/10 text-coral",
  cancelled: "bg-surface2 text-ink-muted",
};

export default function ActionsPage() {
  const { session } = useAuth();
  const params = useParams<{ username: string; repo: string }>();
  const [pipelines, setPipelines] = useState<PipelineSummary[] | null>(null);
  const [deployments, setDeployments] = useState<DeploymentSummary[] | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      api
        .listPipelines(params.username, params.repo, session?.accessToken)
        .then((next) => active && setPipelines(next));
    refresh();
    const refreshDeployments = () =>
      session?.accessToken
        ? api
            .listDeployments(params.username, params.repo, session.accessToken)
            .then((next) => active && setDeployments(next))
        : Promise.resolve();
    refreshDeployments();
    const intervalDeployments = window.setInterval(refreshDeployments, 5_000);
    const interval = window.setInterval(refresh, 5_000);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.clearInterval(intervalDeployments);
    };
  }, [params.username, params.repo, session?.accessToken]);

  return (
    <div>
      <h2 className="text-lg font-medium text-ink">Actions</h2>
      <p className="mt-1 text-sm text-ink-muted">
        CI runs triggered on every push, driven by a <code>.codeorbit.yml</code> in the repository
        root.
      </p>

      <div className="mt-4 flex flex-col divide-y divide-border rounded-lg border border-border">
        {pipelines === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {pipelines?.length === 0 && (
          <p className="p-4 text-sm text-ink-muted">
            No pipeline runs yet — push a commit to trigger one.
          </p>
        )}
        {pipelines?.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-4">
            <div>
              <p className="font-mono text-sm text-ink">{p.commitHash.slice(0, 8)}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {p.branch} · {p.trigger} · {new Date(p.createdAt).toLocaleString()}
              </p>
            </div>

            <h2 className="mt-8 text-lg font-medium text-ink">Deployments</h2>
            <p className="mt-1 text-sm text-ink-muted">
              Deployment revisions are shown only for authenticated repository owners and collaborators.
            </p>
            <div className="mt-4 flex flex-col divide-y divide-border rounded-lg border border-border">
              {deployments === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
              {deployments?.length === 0 && (
                <p className="p-4 text-sm text-ink-muted">No deployment revisions yet.</p>
              )}
              {deployments?.map((deployment) => (
                <div key={deployment.id} className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-mono text-sm text-ink">{deployment.commitHash.slice(0, 8)}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {deployment.environment} · {deployment.branch} · {new Date(deployment.createdAt).toLocaleString()}
                    </p>
                    {deployment.liveUrl && (
                      <a className="mt-1 block text-xs text-cyan" href={deployment.liveUrl} target="_blank" rel="noreferrer">
                        {deployment.liveUrl}
                      </a>
                    )}
                  </div>
                  <span className="badge bg-surface2 text-ink-muted">{deployment.status}</span>
                </div>
              ))}
            </div>
            <span className={`badge ${STATUS_STYLES[p.status]}`}>{p.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
