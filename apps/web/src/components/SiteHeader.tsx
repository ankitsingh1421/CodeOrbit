"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

export function SiteHeader() {
  const { session, logout, loading } = useAuth();

  return (
    <header className="border-b border-border">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2 no-underline">
          <OrbitMark />
          <span className="font-display text-lg font-semibold tracking-tight text-ink">
            CodeOrbit
          </span>
        </Link>

        <nav className="flex items-center gap-4 text-sm">
          {!loading && session ? (
            <>
              <Link href="/dashboard" className="text-ink-muted no-underline hover:text-ink">
                Dashboard
              </Link>
              <Link
                href={`/${session.user.username}`}
                className="text-ink-muted no-underline hover:text-ink"
              >
                {session.user.username}
              </Link>
              <button onClick={logout} className="btn-secondary">
                Log out
              </button>
            </>
          ) : (
            !loading && (
              <>
                <Link href="/login" className="text-ink-muted no-underline hover:text-ink">
                  Log in
                </Link>
                <Link href="/register" className="btn-primary no-underline">
                  Sign up
                </Link>
              </>
            )
          )}
        </nav>
      </div>
    </header>
  );
}

/** The wordmark's icon: a small dot orbiting a ring — echoes the
 * commit-track motif used throughout the app (a node moving along a
 * path), rendered small enough to work as a favicon-scale mark. */
function OrbitMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="8" stroke="#2A3348" strokeWidth="1.5" />
      <circle cx="11" cy="3" r="2.5" fill="#F5A623" />
    </svg>
  );
}
