"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, type BranchSummary, type TreeEntry, type CommitSummary } from "@/lib/api";

export default function RepoCodePage() {
  const { session } = useAuth();
  const params = useParams<{ username: string; repo: string }>();
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [branch, setBranch] = useState<string>("main");
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<TreeEntry[] | null>(null);
  const [readme, setReadme] = useState<string | null>(null);
  const [openFile, setOpenFile] = useState<{ path: string; content: string } | null>(null);
  const [commits, setCommits] = useState<CommitSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);

  const token = session?.accessToken;

  useEffect(() => {
    api
      .listBranches(params.username, params.repo, token)
      .then((b) => {
        setBranches(b);
        if (b.length && !b.find((x) => x.name === branch)) setBranch(b[0].name);
      })
      .catch((e) => setError(e.message));
  }, [params.username, params.repo, token]);

  useEffect(() => {
    if (!branch) return;
    let active = true;
    const refresh = () => {
      api
        .getTree(params.username, params.repo, branch, currentPath, token)
        .then((res) => {
          if (active) {
            setEntries(res.entries);
            setLastSynced(new Date());
          }
        })
        .catch((e) => active && setError(e.message));
      api.listCommits(params.username, params.repo, branch, token).then(setCommits).catch(() => undefined);
    };
    setOpenFile(null);
    refresh();
    const interval = window.setInterval(refresh, 10_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [branch, currentPath, params.repo, params.username, token]);

  useEffect(() => {
    if (!branch || currentPath) return;
    api
      .getBlob(params.username, params.repo, branch, "README.md", token)
      .then((res) => setReadme(res.content))
      .catch(() => setReadme(null));
  }, [branch, currentPath]);

  function openEntry(entry: TreeEntry) {
    const fullPath = currentPath ? `${currentPath}/${entry.name}` : entry.name;
    if (entry.type === "tree") {
      setCurrentPath(fullPath);
      return;
    }
    api
      .getBlob(params.username, params.repo, branch, fullPath, token)
      .then((res) => setOpenFile({ path: fullPath, content: res.content }))
      .catch((e) => setError(e.message));
  }

  if (error) return <p className="text-sm text-coral">{error}</p>;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={branch}
          onChange={(e) => {
            setBranch(e.target.value);
            setCurrentPath("");
          }}
          className="input w-auto font-mono text-sm"
        >
          {branches.length === 0 && <option>main</option>}
          {branches.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name}
            </option>
          ))}
        </select>
        <span className="text-xs text-ink-muted">
          {lastSynced ? `Live · synced ${lastSynced.toLocaleTimeString()}` : "Connecting…"}
        </span>

        {currentPath && (
          <nav className="font-mono text-sm text-ink-muted">
            <button onClick={() => setCurrentPath("")} className="text-amber hover:underline">
              root
            </button>
            {" / "}
            {currentPath}
          </nav>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
        <div>
          <div className="card overflow-hidden">
            {entries === null && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
            {entries?.length === 0 && (
              <p className="p-4 text-sm text-ink-muted">This repository is empty — push some code!</p>
            )}
            {entries && entries.length > 0 && (
              <table className="w-full text-sm">
                <tbody>
                  {[...entries]
                    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "tree" ? -1 : 1))
                    .map((entry) => (
                      <tr
                        key={entry.name}
                        onClick={() => openEntry(entry)}
                        className="cursor-pointer border-t border-border first:border-t-0 hover:bg-surface2"
                      >
                        <td className="flex items-center gap-2 px-4 py-2 font-mono">
                          <span className="text-ink-muted">{entry.type === "tree" ? "📁" : "📄"}</span>
                          {entry.name}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>

          {openFile && (
            <div className="card mt-4 overflow-hidden">
              <div className="border-b border-border px-4 py-2 font-mono text-xs text-ink-muted">
                {openFile.path}
              </div>
              <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-ink">
                <code>{openFile.content}</code>
              </pre>
            </div>
          )}

          {!openFile && readme && !currentPath && (
            <div className="card mt-4 p-6">
              <p className="mb-3 font-mono text-xs uppercase tracking-wide text-ink-muted">README.md</p>
              <pre className="whitespace-pre-wrap text-sm text-ink">{readme}</pre>
            </div>
          )}
        </div>

        <div>
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-ink-muted">
            Commit history
          </h2>
          {commits.length === 0 && <p className="text-sm text-ink-muted">No commits yet.</p>}
          <div className="orbit-track">
            {commits.map((c) => (
              <div key={c.hash} className="orbit-node pb-5">
                <p className="text-sm text-ink">{c.message.split("\n")[0]}</p>
                <p className="mt-1 font-mono text-xs text-ink-muted">
                  {c.hash.slice(0, 8)} · {c.author.name} ·{" "}
                  {new Date(c.author.timestamp * 1000).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
