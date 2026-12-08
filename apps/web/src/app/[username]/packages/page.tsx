"use client";

import { useParams } from "next/navigation";
import { PackagesWorkspace } from "@/components/PackagesWorkspace";

export default function UserPackagesPage() {
  const { username } = useParams<{ username: string }>();
  return <PackagesWorkspace owner={username} />;
}
