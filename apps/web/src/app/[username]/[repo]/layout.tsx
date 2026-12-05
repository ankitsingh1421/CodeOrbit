"use client";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";

const TABS = [
  { key: "code", label: "Code", href: "" },
  { key: "issues", label: "Issues", href: "/issues" },
  { key: "pulls", label: "Pull Requests", href: "/pulls" },
  { key: "actions", label: "Actions", href: "/actions" },
];

export default function RepoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useParams<{ username: string; repo: string }>();
  const base = `/${params.username}/${params.repo}`;

  return (
    <div className="product-page">
      <div className="mb-7 flex items-baseline gap-2">
        <Link href={`/${params.username}`} className="text-ink-muted no-underline hover:text-ink">
          {params.username}
        </Link>
        <span className="text-ink-muted">/</span>
        <h1 className="font-mono text-xl font-medium text-ink">{params.repo}</h1>
        <span className="badge bg-surface2 text-ink-muted">Public</span>
      </div>

      <nav className="product-tabs">
        {TABS.map((tab) => {
          const href = base + tab.href;
          const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
          return (
            <Link
              key={tab.key}
              href={href}
              className={`border-b-2 px-3 py-2 text-sm no-underline transition-colors ${
                active
                  ? "active"
                  : ""
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>

      {children}
    </div>
  );
}
