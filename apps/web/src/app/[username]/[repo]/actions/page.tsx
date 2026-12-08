import { redirect } from "next/navigation";

export default async function ActionsPage({
  params,
}: {
  params: Promise<{ username: string; repo: string }>;
}) {
  const { username, repo } = await params;
  redirect(`/${username}/${repo}/runs`);
}
