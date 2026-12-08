"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, type ProjectSummary } from "@/lib/api";

const statuses: ProjectSummary["status"][] = ["Planned", "In progress", "Done"];

export default function ProjectsPage() {
  const { session } = useAuth();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProjectSummary["status"]>("Planned");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!session) {
      setLoading(false);
      return;
    }
    let active = true;
    api.listMyProjects(session.accessToken)
      .then((result) => active && setProjects(result))
      .catch((requestError: unknown) =>
        active && setError(requestError instanceof Error ? requestError.message : "Could not load projects."),
      )
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [session]);

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;
    setError("");
    setNotice("");
    try {
      const created = await api.createProject({ title, description, status }, session.accessToken);
      setProjects((current) => [created, ...current]);
      setTitle("");
      setDescription("");
      setStatus("Planned");
      setCreating(false);
      setNotice("Project created.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create project.");
    }
  }

  async function updateProject(project: ProjectSummary, patch: { status?: ProjectSummary["status"] }) {
    if (!session) return;
    setError("");
    try {
      const updated = await api.updateProject(project.id, patch, session.accessToken);
      setProjects((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice("Project updated.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update project.");
    }
  }

  async function deleteProject(project: ProjectSummary) {
    if (!session) return;
    setError("");
    try {
      await api.deleteProject(project.id, session.accessToken);
      setProjects((current) => current.filter((item) => item.id !== project.id));
      setNotice("Project deleted.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not delete project.");
    }
  }

  if (!session) {
    return <div className="empty"><strong>Sign in to manage projects</strong><Link href="/login" className="btn btn-primary">Sign in</Link></div>;
  }
  if (loading) return <div className="empty" role="status">Loading projects…</div>;

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Plan the work</p><h1>Projects</h1><p>Organize your work into a clear path forward.</p></div>
        <button className="btn btn-primary" onClick={() => setCreating((value) => !value)}>＋ New project</button>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
      {creating && (
        <form className="card project-create-form" onSubmit={createProject}>
          <h2>Create a project</h2>
          <label className="label" htmlFor="project-title">Project name</label>
          <input id="project-title" className="field" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={100} required />
          <label className="label" htmlFor="project-description">Description</label>
          <textarea id="project-description" className="textarea" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} />
          <label className="label" htmlFor="project-status">Status</label>
          <select id="project-status" className="select" value={status} onChange={(event) => setStatus(event.target.value as ProjectSummary["status"])}>
            {statuses.map((value) => <option key={value}>{value}</option>)}
          </select>
          <div className="row gap-2 project-form-actions">
            <button type="submit" className="btn btn-primary">Create project</button>
            <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      )}
      {!projects.length ? (
        <div className="empty project-empty">
          <strong>No projects yet</strong>
          Create a project to group work and keep next steps visible.
          <button className="btn btn-primary" onClick={() => setCreating(true)}>Create your first project</button>
          <Link className="text-link" href={`/${session.user.username}`}>View your profile</Link>
        </div>
      ) : (
        <div className="project-board">
          {statuses.map((column) => {
            const items = projects.filter((project) => project.status === column);
            return (
              <section className="project-column" key={column}>
                <h2>{column}<span className="tab-count">{items.length}</span></h2>
                {items.map((project) => (
                  <article className="card project-card" key={project.id}>
                    <h3>{project.title}</h3>
                    <p>{project.description || "No description provided."}</p>
                    <span className="tiny muted">Updated {new Date(project.updatedAt).toLocaleDateString()}</span>
                    <label className="sr-only" htmlFor={`status-${project.id}`}>Update {project.title} status</label>
                    <select id={`status-${project.id}`} className="select" value={project.status}
                      onChange={(event) => updateProject(project, { status: event.target.value as ProjectSummary["status"] })}>
                      {statuses.map((value) => <option key={value}>{value}</option>)}
                    </select>
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => deleteProject(project)}>Delete</button>
                  </article>
                ))}
                {!items.length && <p className="project-column-empty">No projects in this stage.</p>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
