"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  API_BASE_URL,
  api,
  type BranchSummary,
  type CommitSummary,
  type RepositorySummary,
  type TreeEntry,
} from "@/lib/api";

export default function RepoCodePage() {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const { session } = useAuth();
  const [repository, setRepository] = useState<RepositorySummary | null>(null);
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [branch, setBranch] = useState("main");
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [commits, setCommits] = useState<CommitSummary[]>([]);
  const [selectedFile, setSelectedFile] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [readme, setReadme] = useState("");
  const [showClone, setShowClone] = useState(false);
  const [cloneMethod, setCloneMethod] = useState<"HTTPS" | "CLI">("HTTPS");
  const [copied, setCopied] = useState(false);
  const [raw, setRaw] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const cloneUrl = `${API_BASE_URL}/api/repos/${encodeURIComponent(String(username))}/${encodeURIComponent(String(repo))}`;

  useEffect(() => {
    let active = true;
    setRepository(null);
    setError("");
    api
      .getRepo(String(username), String(repo), session?.accessToken)
      .then((result) => {
        if (active) setRepository(result);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error ? requestError.message : "Could not load repository.",
          );
      });
    api
      .listBranches(String(username), String(repo), session?.accessToken)
      .then((result) => {
        if (!active) return;
        setBranches(result);
        if (result.length) setBranch(result[0].name);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error ? requestError.message : "Could not load branches.",
          );
      });
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  useEffect(() => {
    let active = true;
    setSelectedFile("");
    setEntries([]);
    setCommits([]);
    setReadme("");
    setError("");
    Promise.all([
      api.getTree(String(username), String(repo), branch, currentPath, session?.accessToken),
      api.listCommits(String(username), String(repo), branch, session?.accessToken),
    ])
      .then(([tree, history]) => {
        if (!active) return;
        setEntries(tree.entries);
        setCommits(history);
        const readmeEntry =
          currentPath === ""
            ? tree.entries.find(
                (entry) => entry.type === "blob" && entry.name.toLowerCase() === "readme.md",
              )
            : undefined;
        if (readmeEntry) {
          api
            .getBlob(String(username), String(repo), branch, readmeEntry.name, session?.accessToken)
            .then((file) => {
              if (active) setReadme(file.content);
            })
            .catch((requestError: unknown) => {
              if (active)
                setError(
                  requestError instanceof Error ? requestError.message : "Could not load README.",
                );
            });
        }
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load repository files.",
          );
      });
    return () => {
      active = false;
    };
  }, [branch, currentPath, repo, session?.accessToken, username]);

  useEffect(() => {
    if (!selectedFile) return;
    let active = true;
    const filePath = currentPath ? `${currentPath}/${selectedFile}` : selectedFile;
    api
      .getBlob(String(username), String(repo), branch, filePath, session?.accessToken)
      .then((file) => {
        if (active) setFileContent(file.content);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(requestError instanceof Error ? requestError.message : "Could not load file.");
      });
    return () => {
      active = false;
    };
  }, [branch, currentPath, repo, selectedFile, session?.accessToken, username]);

  const latestCommit = commits[0];
  const displayLines = useMemo(() => fileContent.split(/\r?\n/), [fileContent]);
  const pathSegments = currentPath.split("/").filter(Boolean);

  async function copyCloneUrl() {
    const value = cloneMethod === "HTTPS" ? cloneUrl : `orbit clone ${cloneUrl}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setNotice("");
    } catch {
      setNotice(`Clipboard access is unavailable. Copy this command: ${value}`);
    }
  }

  function showBranchHelp() {
    setNotice(
      "Create and push branches with `orbit checkout -b <branch>`; branch creation is not exposed by the API yet.",
    );
  }

  async function copyFile() {
    try {
      await navigator.clipboard.writeText(fileContent);
      setNotice("File copied to clipboard.");
    } catch {
      setNotice("Clipboard access is unavailable. Select the file content to copy it.");
    }
  }

  return (
    <>
      {error && (
        <p role="alert" className="notice">
          Could not load repository data: {error}
        </p>
      )}
      {!repository && !error && (
        <p className="small muted" role="status">
          Loading repository…
        </p>
      )}
      <div className="repo-toolbar">
        <div className="row gap-2">
          <select
            className="select branch-select"
            aria-label="Select branch"
            value={branch}
            onChange={(event) => {
              setBranch(event.target.value);
              setCurrentPath("");
            }}
            disabled={!branches.length}
          >
            {(branches.length
              ? branches
              : [{ name: repository?.defaultBranch ?? "main", hash: null }]
            ).map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
          <button className="btn btn-quiet btn-sm" onClick={showBranchHelp}>
            ＋ New branch
          </button>
        </div>
        <div className="row gap-2">
          <Link href={`/${username}/${repo}/commits`} className="btn btn-secondary btn-sm">
            ◷ <span>History</span>
          </Link>
          <div className="clone-shell">
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setShowClone((current) => !current)}
            >
              Clone <span>⌄</span>
            </button>
            {showClone && (
              <div className="clone-menu">
                <div className="row between">
                  <strong className="small">Clone this repository</strong>
                  <button
                    className="icon-btn"
                    onClick={() => setShowClone(false)}
                    aria-label="Close clone menu"
                  >
                    ×
                  </button>
                </div>
                <p className="tiny muted" style={{ margin: "5px 0 10px" }}>
                  Use the API URL with the Orbit CLI.
                </p>
                <div className="row gap-2">
                  {(["HTTPS", "CLI"] as const).map((method) => (
                    <button
                      key={method}
                      className={`btn btn-sm ${cloneMethod === method ? "btn-secondary" : "btn-quiet"}`}
                      onClick={() => {
                        setCloneMethod(method);
                        setCopied(false);
                      }}
                    >
                      {method === "CLI" ? "Orbit CLI" : method}
                    </button>
                  ))}
                </div>
                <div className="clone-input">
                  <code>{cloneMethod === "HTTPS" ? cloneUrl : `orbit clone ${cloneUrl}`}</code>
                  <button className="btn btn-quiet btn-sm" onClick={copyCloneUrl}>
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                {notice && (
                  <p role="status" className="help">
                    {notice}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {notice && !showClone && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      <div className="split-layout">
        <section>
          {selectedFile ? (
            <div className="list-card">
              <div className="diff-toolbar">
                <div className="row gap-2 small">
                  <button className="btn btn-quiet btn-sm" onClick={() => setSelectedFile("")}>
                    ← Files
                  </button>
                  <span className="mono">
                    {currentPath ? `${currentPath}/${selectedFile}` : selectedFile}
                  </span>
                </div>
                <div className="row gap-2">
                  <button
                    className="btn btn-quiet btn-sm"
                    onClick={() => setRaw((value) => !value)}
                  >
                    {raw ? "Rendered" : "Raw"}
                  </button>
                  <button className="btn btn-quiet btn-sm" onClick={copyFile}>
                    Copy
                  </button>
                </div>
              </div>
              <div className="code-view">
                {displayLines.map((line, index) => (
                  <div className="code-line" key={`${index}-${line}`} id={`L${index + 1}`}>
                    <a
                      href={`#L${index + 1}`}
                      className="line-number"
                      onClick={() =>
                        history.replaceState(
                          null,
                          "",
                          `/${username}/${repo}#${encodeURIComponent(currentPath ? `${currentPath}/${selectedFile}` : selectedFile)}-L${index + 1}`,
                        )
                      }
                    >
                      {index + 1}
                    </a>
                    <span className="line-content">{raw ? line : line}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="list-card">
                <div className="list-row" style={{ background: "var(--bg-elevated)" }}>
                  <div className="row gap-2">
                    <span className="avatar" style={{ width: 30, height: 30 }}>
                      {(session?.user.username ?? String(username)).slice(0, 2).toUpperCase()}
                    </span>
                    <strong className="small">{session?.user.username ?? username}</strong>
                    {latestCommit ? (
                      <Link
                        href={`/${username}/${repo}/commit/${latestCommit.hash}`}
                        className="small muted"
                      >
                        {latestCommit.message.split("\n")[0]}
                      </Link>
                    ) : (
                      <span className="small muted">No commits yet</span>
                    )}
                  </div>
                  {latestCommit && (
                    <Link href={`/${username}/${repo}/commits`} className="mono tiny muted">
                      {latestCommit.hash.slice(0, 8)}
                    </Link>
                  )}
                </div>
                {pathSegments.length > 0 && (
                  <div className="repo-breadcrumbs">
                    <button className="text-link" onClick={() => setCurrentPath("")}>
                      {repo}
                    </button>
                    {pathSegments.map((segment, index) => (
                      <span key={`${index}-${segment}`}>
                        <span className="muted"> / </span>
                        {index === pathSegments.length - 1 ? (
                          <strong>{segment}</strong>
                        ) : (
                          <button
                            className="text-link"
                            onClick={() =>
                              setCurrentPath(pathSegments.slice(0, index + 1).join("/"))
                            }
                          >
                            {segment}
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}
                {entries.length ? (
                  <table className="code-table">
                    <tbody>
                      {entries.map((entry) => (
                        <tr
                          key={entry.name}
                          onClick={() =>
                            entry.type === "tree"
                              ? setCurrentPath(
                                  currentPath ? `${currentPath}/${entry.name}` : entry.name,
                                )
                              : setSelectedFile(entry.name)
                          }
                          style={{ cursor: "pointer" }}
                        >
                          <td>
                            <span className="file-icon">{entry.type === "tree" ? "▰" : "▤"}</span>
                            <span className="file-name">{entry.name}</span>
                          </td>
                          <td>{latestCommit?.message.split("\n")[0] ?? "—"}</td>
                          <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                            {latestCommit
                              ? new Date(latestCommit.author.timestamp).toLocaleDateString()
                              : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="empty">
                    <strong>This repository has no files on {branch}</strong>
                    Push a commit using the Orbit CLI to get started.
                  </div>
                )}
              </div>
              {readme && currentPath === "" && (
                <article className="list-card" style={{ marginTop: 16 }}>
                  <div className="readme-head">▤ &nbsp; README.md</div>
                  <pre className="readme-body repo-readme">{readme}</pre>
                </article>
              )}
            </>
          )}
        </section>
        <aside className="repo-side">
          <section>
            <h3>About</h3>
            <p>{repository?.description || "No description provided."}</p>
            <div className="row gap-2" style={{ marginTop: 10 }}>
              <span className="pill">{repository?.visibility ?? "Loading"}</span>
              <span className="pill">Default: {repository?.defaultBranch ?? "—"}</span>
            </div>
          </section>
          <section>
            <h3>Repository activity</h3>
            <p>
              {commits.length} commits on {branch}.
            </p>
            <Link href={`/${username}/${repo}/commits`} className="text-link">
              Browse history →
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
