"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

export default function NewRepositoryPage() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function createRepository(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(cleanName)) {
      setError("Use letters, numbers, hyphens, underscores, or periods in the repository name.");
      return;
    }
    if (!session) {
      setError("Sign in before creating a repository.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const repository = await api.createRepo(
        { name: cleanName, description: description.trim(), visibility },
        session.accessToken,
      );
      router.push(`/${repository.owner}/${repository.name}`);
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Could not create the repository. Check the API and try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Start something new</p>
          <h1>Create a repository</h1>
          <p>A repository is where your project lives — code, files, and the people building it.</p>
        </div>
      </div>
      <form className="card settings-section" onSubmit={createRepository}>
        <div style={{ maxWidth: 530 }}>
          <label className="label" htmlFor="owner">
            Owner
          </label>
          <div className="row gap-2">
            <input id="owner" className="field" value={session?.user.username ?? ""} readOnly />
            <span className="muted">/</span>
            <input
              id="repo-name"
              className="field"
              placeholder="repository-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              required
              disabled={loading || !session}
            />
          </div>
          <p className="help">Choose a short, memorable name for your project.</p>
          <div style={{ marginTop: 22 }}>
            <label className="label" htmlFor="description">
              Description <span className="muted">(optional)</span>
            </label>
            <textarea
              className="textarea"
              id="description"
              rows={3}
              placeholder="What are you building?"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={!session}
            />
          </div>
          <div style={{ marginTop: 22 }}>
            <span className="label">Choose visibility</span>
            <label className="setting-row">
              <span>
                <strong>Public</strong>
                <span className="help" style={{ display: "block" }}>
                  Anyone can see this repository.
                </span>
              </span>
              <input
                type="radio"
                name="visibility"
                checked={visibility === "public"}
                onChange={() => setVisibility("public")}
                disabled={!session}
              />
            </label>
            <label className="setting-row">
              <span>
                <strong>Private</strong>
                <span className="help" style={{ display: "block" }}>
                  You choose who can see and contribute.
                </span>
              </span>
              <input
                type="radio"
                name="visibility"
                checked={visibility === "private"}
                onChange={() => setVisibility("private")}
                disabled={!session}
              />
            </label>
          </div>
          <p className="help" style={{ marginTop: 13 }}>
            Repositories are created through the CodeOrbit API.
          </p>
          {error && (
            <p role="alert" className="auth-error" style={{ marginTop: 16 }}>
              {error}
            </p>
          )}
          <div className="row gap-2" style={{ marginTop: 23 }}>
            {session ? (
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Creating…" : "Create repository"}
              </button>
            ) : (
              <Link href="/login" className="btn btn-primary">
                Sign in to create
              </Link>
            )}
            <Link href="/dashboard" className="btn btn-secondary">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
