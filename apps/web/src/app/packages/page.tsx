"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import { api, type PackageSummary } from "@/lib/api";

type EcosystemFilter = "All" | PackageSummary["ecosystem"];

export default function PackagesPage() {
  const { session } = useAuth();
  const [packages, setPackages] = useState<PackageSummary[]>([]);
  const [query, setQuery] = useState("");
  const [ecosystem, setEcosystem] = useState<EcosystemFilter>("All");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [version, setVersion] = useState("1.0.0");
  const [packageEcosystem, setPackageEcosystem] = useState<PackageSummary["ecosystem"]>("npm");
  const [visibility, setVisibility] = useState<PackageSummary["visibility"]>("Public");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let active = true;
    api.listMyPackages(session.accessToken)
      .then((result) => active && setPackages(result))
      .catch((requestError: unknown) =>
        active && setError(requestError instanceof Error ? requestError.message : "Could not load packages."),
      )
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [session]);

  const visiblePackages = useMemo(
    () => packages.filter((item) =>
      `${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase()) &&
      (ecosystem === "All" || ecosystem === item.ecosystem),
    ),
    [ecosystem, packages, query],
  );

  async function publishPackage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setError("");
    setNotice("");
    try {
      const created = await api.createPackage(
        { name: name.trim(), description, version: version.trim(), ecosystem: packageEcosystem, visibility },
        session.accessToken,
      );
      setPackages((current) => [created, ...current]);
      setName("");
      setDescription("");
      setVersion("1.0.0");
      setCreating(false);
      setNotice(`${created.name} was added to your package registry.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not publish package.");
    }
  }

  async function deletePackage(item: PackageSummary) {
    if (!session) return;
    setError("");
    try {
      await api.deletePackage(item.id, session.accessToken);
      setPackages((current) => current.filter((entry) => entry.id !== item.id));
      setNotice("Package entry deleted.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete package.");
    }
  }

  async function copyInstallCommand(item: PackageSummary) {
    const command = item.ecosystem === "npm"
      ? `npm install ${item.name}`
      : `docker pull ${session?.user.username}/${item.name}:${item.version}`;
    try {
      await navigator.clipboard.writeText(command);
      setNotice("Install command copied.");
    } catch {
      setNotice(`Copy unavailable. Install command: ${command}`);
    }
  }

  if (!session) {
    return <div className="empty"><strong>Sign in to manage packages</strong><Link href="/login" className="btn btn-primary">Sign in</Link></div>;
  }
  if (loading) return <div className="empty" role="status">Loading packages…</div>;

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Share reusable code</p><h1>Packages</h1><p>Manage your package entries.</p></div>
        <button className="btn btn-primary" onClick={() => setCreating((value) => !value)}>＋ Publish package</button>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
      {creating && (
        <form className="card package-create-form" onSubmit={publishPackage}>
          <h2>Publish a package entry</h2>
          <div className="package-form-grid">
            <div><label className="label" htmlFor="package-name">Package name</label><input id="package-name" className="field" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required /></div>
            <div><label className="label" htmlFor="package-ecosystem">Ecosystem</label><select id="package-ecosystem" className="select" value={packageEcosystem} onChange={(event) => setPackageEcosystem(event.target.value as PackageSummary["ecosystem"])}><option value="npm">npm</option><option value="Container">Container</option></select></div>
            <div><label className="label" htmlFor="package-version">Version</label><input id="package-version" className="field" value={version} onChange={(event) => setVersion(event.target.value)} pattern="^[0-9]+\\.[0-9]+\\.[0-9]+(?:-[0-9A-Za-z.-]+)?$" title="Use a version like 1.0.0" required /></div>
            <div><label className="label" htmlFor="package-visibility">Visibility</label><select id="package-visibility" className="select" value={visibility} onChange={(event) => setVisibility(event.target.value as PackageSummary["visibility"])}><option>Public</option><option>Private</option></select></div>
          </div>
          <label className="label" htmlFor="package-description">Description</label>
          <textarea id="package-description" className="textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} />
          <div className="row gap-2 project-form-actions">
            <button type="submit" className="btn btn-primary">Publish package</button>
            <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      )}
      <div className="package-toolbar">
        <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search packages..." aria-label="Search packages" />
        <select className="select" value={ecosystem} onChange={(event) => setEcosystem(event.target.value as EcosystemFilter)} aria-label="Filter by package ecosystem">
          <option value="All">All</option><option value="npm">npm</option><option value="Container">Container</option>
        </select>
      </div>
      {visiblePackages.length ? (
        <div className="package-list">
          {visiblePackages.map((item) => (
            <article className="card package-card" key={item.id}>
              <div className="package-card-title">
                <div><span className="package-icon" aria-hidden="true">◈</span><h2>{item.name}</h2><span className="pill">{item.visibility}</span></div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyInstallCommand(item)}>Copy install command</button>
              </div>
              <p>{item.description || "No description provided."}</p>
              <div className="package-meta"><span>{item.ecosystem}</span><span>v{item.version}</span><span>Published {new Date(item.createdAt).toLocaleDateString()}</span></div>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => deletePackage(item)}>Delete package entry</button>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty"><strong>{packages.length ? "No matching packages" : "No packages yet"}</strong>{packages.length ? "Try a different search or ecosystem." : "Create a package entry to share metadata."}</div>
      )}
      <p className="demo-storage-note">This stores package metadata; it does not publish binaries to an external registry.</p>
    </>
  );
}
