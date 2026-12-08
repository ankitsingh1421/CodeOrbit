"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  readDemoProjects,
  readDemoUsername,
  saveDemoProjects,
  type DemoProject,
  type DemoProjectStatus,
} from "@/lib/demo-account";

const statuses: DemoProjectStatus[] = ["Planned", "In progress", "Done"];

export function ProjectsWorkspace({ owner }: { owner?: string }) {
  const [username, setUsername] = useState(owner ?? "developer");
  const [projects, setProjects] = useState<DemoProject[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<DemoProjectStatus>("Planned");

  useEffect(() => {
    const currentUsername = owner || readDemoUsername() || "developer";
    setUsername(currentUsername);
    setProjects(readDemoProjects(currentUsername));
  }, [owner]);

  function updateProjects(next: DemoProject[]) {
    setProjects(next);
    saveDemoProjects(username, next);
  }

  function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    updateProjects([
      {
        id: `${Date.now()}`,
        title: cleanTitle,
        description: description.trim(),
        status,
        updated: "just now",
      },
      ...projects,
    ]);
    setTitle("");
    setDescription("");
    setStatus("Planned");
    setCreateOpen(false);
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Plan the work</p>
          <h1>Projects</h1>
          <p>Organize issues and ideas into a clear path forward for @{username}.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreateOpen((open) => !open)}>
          ＋ New project
        </button>
      </div>
      {createOpen && (
        <form className="card project-create-form" onSubmit={createProject}>
          <h2>Create a project</h2>
          <label className="label" htmlFor="project-title">
            Project name
          </label>
          <input
            id="project-title"
            className="field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Summer release"
            maxLength={100}
            required
          />
          <label className="label" htmlFor="project-description">
            Description
          </label>
          <textarea
            id="project-description"
            className="textarea"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What are you planning?"
            maxLength={500}
          />
          <label className="label" htmlFor="project-status">
            Status
          </label>
          <select
            id="project-status"
            className="select"
            value={status}
            onChange={(event) => setStatus(event.target.value as DemoProjectStatus)}
          >
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          <div className="row gap-2 project-form-actions">
            <button type="submit" className="btn btn-primary">
              Create project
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
      {!projects.length ? (
        <div className="empty project-empty">
          <strong>No projects yet</strong>
          Create a project to group work and keep the next steps visible.
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            Create your first project
          </button>
          <Link className="text-link" href={`/${username}`}>
            View your profile
          </Link>
        </div>
      ) : (
        <div className="project-board">
          {statuses.map((column) => {
            const items = projects.filter((project) => project.status === column);
            return (
              <section className="project-column" key={column}>
                <h2>
                  {column}
                  <span className="tab-count">{items.length}</span>
                </h2>
                {items.map((project) => (
                  <article className="card project-card" key={project.id}>
                    <h3>{project.title}</h3>
                    <p>{project.description || "No description provided."}</p>
                    <span className="tiny muted">Updated {project.updated}</span>
                    <label className="sr-only" htmlFor={`status-${project.id}`}>
                      Update {project.title} status
                    </label>
                    <select
                      id={`status-${project.id}`}
                      className="select"
                      value={project.status}
                      onChange={(event) => {
                        const nextStatus = event.target.value as DemoProjectStatus;
                        updateProjects(
                          projects.map((item) =>
                            item.id === project.id
                              ? { ...item, status: nextStatus, updated: "just now" }
                              : item,
                          ),
                        );
                      }}
                    >
                      {statuses.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() =>
                        updateProjects(projects.filter((item) => item.id !== project.id))
                      }
                    >
                      Delete
                    </button>
                  </article>
                ))}
                {!items.length && (
                  <p className="project-column-empty">No projects in this stage.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="demo-storage-note">
        Project changes are saved in this browser for @{username}.
      </p>
    </>
  );
}
