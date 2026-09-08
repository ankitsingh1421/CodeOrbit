"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { api, type RepositorySummary } from "@/lib/api";

export default function ProfilePage() {
  const { session } = useAuth();
  const params = useParams<{ username: string }>();
  const [repos, setRepos] = useState<RepositorySummary[] | null>(null);

  useEffect(() => {
    api.listRepos(params.username, session?.accessToken).then(setRepos);
  }, [params.username, session?.accessToken]);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">{params.username}</h1>

      <h2 className="mb-3 mt-8 text-sm font-medium uppercase tracking-wide text-ink-muted">
        Repositories
      </h2>
      <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
        {repos === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {repos?.length === 0 && <p className="p-4 text-sm text-ink-muted">No repositories yet.</p>}
        {repos?.map((repo) => (
          <Link
            key={repo.id}
            href={`/${repo.owner}/${repo.name}`}
            className="flex items-center justify-between p-4 no-underline hover:bg-surface"
          >
            <div>
              <p className="font-mono text-sm text-amber">{repo.name}</p>
              {repo.description && <p className="mt-1 text-sm text-ink-muted">{repo.description}</p>}
            </div>
            <span className="badge bg-surface2 text-ink-muted">{repo.visibility}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
