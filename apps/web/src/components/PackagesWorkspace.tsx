"use client";

import { useEffect, useMemo, useState } from "react";
import {
  readDemoPackages,
  readDemoUsername,
  saveDemoPackages,
  type DemoPackage,
} from "@/lib/demo-account";

type Ecosystem = DemoPackage["ecosystem"];

export function PackagesWorkspace({ owner }: { owner?: string }) {
  const [username, setUsername] = useState(owner ?? "developer");
  const [packages, setPackages] = useState<DemoPackage[]>([]);
  const [query, setQuery] = useState("");
  const [ecosystem, setEcosystem] = useState<"All" | Ecosystem>("All");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [version, setVersion] = useState("1.0.0");
  const [packageEcosystem, setPackageEcosystem] = useState<Ecosystem>("npm");
  const [visibility, setVisibility] = useState<DemoPackage["visibility"]>("Public");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const currentUsername = owner || readDemoUsername() || "developer";
    setUsername(currentUsername);
    setPackages(readDemoPackages(currentUsername));
  }, [owner]);

  const visiblePackages = useMemo(
    () =>
      packages.filter((item) => {
        const matchesQuery = `${item.name} ${item.description}`
          .toLowerCase()
          .includes(query.toLowerCase());
        return matchesQuery && (ecosystem === "All" || ecosystem === item.ecosystem);
      }),
    [ecosystem, packages, query],
  );

  function updatePackages(next: DemoPackage[]) {
    setPackages(next);
    saveDemoPackages(username, next);
  }

  function publishPackage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim().replace(/^@[^/]+\//, "");
    if (!cleanName) return;
    const newPackage: DemoPackage = {
      id: `${Date.now()}`,
      name: packageEcosystem === "npm" ? `@${username}/${cleanName}` : cleanName,
      description: description.trim(),
      ecosystem: packageEcosystem,
      version: version.trim(),
      visibility,
      published: "just now",
    };
    updatePackages([newPackage, ...packages]);
    setName("");
    setDescription("");
    setVersion("1.0.0");
    setCreateOpen(false);
    setNotice(`${newPackage.name} was added to this browser’s demo registry.`);
  }

  async function copyInstallCommand(item: DemoPackage) {
    const command =
      item.ecosystem === "npm"
        ? `npm install ${item.name}`
        : `docker pull ${username}/${item.name}:${item.version}`;
    try {
      await navigator.clipboard.writeText(command);
      setNotice("Install command copied.");
    } catch {
      setNotice(`Copy unavailable. Install command: ${command}`);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Share reusable code</p>
          <h1>Packages</h1>
          <p>Manage package entries in @{username}’s local demo registry.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateOpen((open) => !open)}>
          ＋ Publish package
        </button>
      </div>
      {notice && (
        <p className="notice notice-success" role="status">
          {notice}
        </p>
      )}
      {createOpen && (
        <form className="card package-create-form" onSubmit={publishPackage}>
          <h2>Publish a package</h2>
          <div className="package-form-grid">
            <div>
              <label className="label" htmlFor="package-name">
                Package name
              </label>
              <input
                id="package-name"
                className="field"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="component-kit"
                required
                maxLength={100}
              />
            </div>
            <div>
              <label className="label" htmlFor="package-ecosystem">
                Ecosystem
              </label>
              <select
                id="package-ecosystem"
                className="select"
                value={packageEcosystem}
                onChange={(event) => setPackageEcosystem(event.target.value as Ecosystem)}
              >
                <option value="npm">npm</option>
                <option value="Container">Container</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="package-version">
                Version
              </label>
              <input
                id="package-version"
                className="field"
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                placeholder="1.0.0"
                required
                pattern="^[0-9]+\\.[0-9]+\\.[0-9]+$"
                title="Use a version like 1.0.0"
              />
            </div>
            <div>
              <label className="label" htmlFor="package-visibility">
                Visibility
              </label>
              <select
                id="package-visibility"
                className="select"
                value={visibility}
                onChange={(event) => setVisibility(event.target.value as DemoPackage["visibility"])}
              >
                <option>Public</option>
                <option>Private</option>
              </select>
            </div>
          </div>
          <label className="label" htmlFor="package-description">
            Description
          </label>
          <textarea
            id="package-description"
            className="textarea"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What does this package do?"
            maxLength={500}
          />
          <div className="row gap-2 project-form-actions">
            <button type="submit" className="btn btn-primary">
              Publish package
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="package-toolbar">
        <input
          className="field"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search packages..."
          aria-label="Search packages"
        />
        <select
          className="select"
          value={ecosystem}
          onChange={(event) => setEcosystem(event.target.value as "All" | Ecosystem)}
          aria-label="Filter by package ecosystem"
        >
          <option>All</option>
          <option value="npm">npm</option>
          <option value="Container">Container</option>
        </select>
      </div>
      {visiblePackages.length ? (
        <div className="package-list">
          {visiblePackages.map((item) => (
            <article className="card package-card" key={item.id}>
              <div className="package-card-title">
                <div>
                  <span className="package-icon" aria-hidden="true">
                    ◈
                  </span>
                  <h2>{item.name}</h2>
                  <span className="pill">{item.visibility}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => copyInstallCommand(item)}
                >
                  Copy install command
                </button>
              </div>
              <p>{item.description || "No description provided."}</p>
              <div className="package-meta">
                <span>{item.ecosystem}</span>
                <span>v{item.version}</span>
                <span>Published {item.published}</span>
              </div>
              <button
                type="button"
                className="btn btn-quiet btn-sm package-delete"
                onClick={() => updatePackages(packages.filter((entry) => entry.id !== item.id))}
              >
                Remove package
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty package-empty">
          <strong>{packages.length ? "No packages match" : "No packages published yet"}</strong>
          {packages.length
            ? "Try another search or ecosystem filter."
            : "Publish a package to add it to this local demo registry."}
          {!packages.length && (
            <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              Publish your first package
            </button>
          )}
        </div>
      )}
      <p className="demo-storage-note">
        Package entries are saved in this browser for @{username}.
      </p>
    </>
  );
}
