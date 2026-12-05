"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, ApiError, type RepositorySummary } from "@/lib/api";

export default function DashboardPage() {
  const { session, loading } = useAuth();
  const router = useRouter();
  const [repos, setRepos] = useState<RepositorySummary[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (!loading && !session) router.push("/login");
  }, [loading, session, router]);

  useEffect(() => {
    if (session) {
      let active = true;
      const refresh = () =>
        api.listRepos(session.user.username, session.accessToken).then((next) => active && setRepos(next));
      refresh();
      const interval = window.setInterval(refresh, 15_000);
      return () => {
        active = false;
        window.clearInterval(interval);
      };
    }
  }, [session]);

  if (!session) return null;

  return (
    <div className="product-page">
      <div className="product-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h1>Dashboard</h1>
          <p>Keep your projects, activity, and releases in orbit.</p>
        </div>
        <button onClick={() => setShowCreate((v) => !v)} className="btn-primary">
          + New repository
        </button>
      </div>

      {showCreate && (
        <CreateRepoForm
          token={session.accessToken}
          onCreated={(repo) => {
            setRepos((prev) => [repo, ...(prev ?? [])]);
            setShowCreate(false);
          }}
        />
      )}

      <div className="product-panel mt-6 flex flex-col divide-y divide-border">
        {repos === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {repos?.length === 0 && (
          <p className="p-4 text-sm text-ink-muted">No repositories yet — create your first one above.</p>
        )}
        {repos?.map((repo) => (
          <Link
            key={repo.id}
            href={`/${repo.owner}/${repo.name}`}
            className="flex items-center justify-between p-5 no-underline hover:bg-surface"
          >
            <div>
              <p className="font-mono text-sm text-cyan">
                {repo.owner}/{repo.name}
              </p>
              {repo.description && <p className="mt-1 text-sm text-ink-muted">{repo.description}</p>}
            </div>
            <span className="badge bg-surface2 text-ink-muted">{repo.visibility}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function CreateRepoForm({
  token,
  onCreated,
}: {
  token: string;
  onCreated: (repo: RepositorySummary) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const repo = await api.createRepo({ name, description, visibility }, token);
      onCreated(repo);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card mt-4 flex flex-col gap-3 p-4">
      <div>
        <label className="mb-1 block text-sm text-ink-muted">Repository name</label>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </div>
      <div>
        <label className="mb-1 block text-sm text-ink-muted">Description (optional)</label>
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="flex gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={visibility === "public"}
            onChange={() => setVisibility("public")}
          />
          Public
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={visibility === "private"}
            onChange={() => setVisibility("private")}
          />
          Private
        </label>
      </div>
      {error && <p className="text-sm text-coral">{error}</p>}
      <button type="submit" disabled={submitting} className="btn-primary w-fit disabled:opacity-60">
        {submitting ? "Creating…" : "Create repository"}
      </button>
    </form>
  );
}
