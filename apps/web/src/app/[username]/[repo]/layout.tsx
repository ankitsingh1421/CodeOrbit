"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

const tabs = [
  { label: "Code", suffix: "" },
  { label: "Issues", suffix: "/issues", count: "4" },
  { label: "Pull requests", suffix: "/pulls", count: "2" },
  { label: "Actions", suffix: "/runs" },
  { label: "Commits", suffix: "/commits" },
];

export default function RepoLayout({ children }: { children: React.ReactNode }) {
  const { username, repo } = useParams<{ username: string; repo: string }>();
  const pathname = usePathname();
  const { session } = useAuth();
  const [visibility, setVisibility] = useState("Public");
  const [description, setDescription] = useState("");
  const [repoError, setRepoError] = useState("");
  const base = `/${username}/${repo}`;

  useEffect(() => {
    let active = true;
    setRepoError("");
    api
      .getRepo(String(username), String(repo), session?.accessToken)
      .then((repository) => {
        if (!active) return;
        setVisibility(repository.visibility === "private" ? "Private" : "Public");
        setDescription(repository.description);
      })
      .catch((error: unknown) => {
        if (active)
          setRepoError(
            error instanceof Error ? error.message : "Could not load repository details.",
          );
      });
    return () => {
      active = false;
    };
  }, [repo, session?.accessToken, username]);

  return (
    <>
      <div className="row between" style={{ flexWrap: "wrap", gap: 12, marginBottom: 8 }}>
        <div className="repo-title">
          <span className="repo-monogram">{String(repo).slice(0, 1).toUpperCase()}</span>
          <Link href={`/${username}`}>{username}</Link>
          <span className="muted">/</span>
          <strong>{repo}</strong>
          <span className="pill">{visibility}</span>
        </div>
        <div className="row gap-2">
          <button className="btn btn-secondary btn-sm">
            ☆ Star <span className="tab-count">128</span>
          </button>
          <button className="btn btn-secondary btn-sm">⑂ Fork</button>
        </div>
      </div>
      {repoError && (
        <p className="notice" role="alert">
          Could not load repository details: {repoError}
        </p>
      )}
      <p className="small muted" style={{ margin: "5px 0 0 30px" }}>
        {description || `${String(repo).replaceAll("-", " ")} — project`}
      </p>
      <nav className="tabs" aria-label="Repository sections">
        {tabs.map((tab) => {
          const href = base + tab.suffix;
          const active =
            tab.suffix === ""
              ? pathname === base
              : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={tab.label} href={href} className={`tab${active ? " tab-active" : ""}`}>
              {tab.label}
              {tab.count && <span className="tab-count">{tab.count}</span>}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}
