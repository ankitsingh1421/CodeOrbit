"use client";

import { useParams } from "next/navigation";
import { ProjectsWorkspace } from "@/components/ProjectsWorkspace";

export default function UserProjectsPage() {
  const { username } = useParams<{ username: string }>();
  return <ProjectsWorkspace owner={username} />;
}
