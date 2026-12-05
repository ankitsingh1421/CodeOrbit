"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";

export function SiteHeader() {
  const { session, logout, loading } = useAuth();
  const pathname = usePathname();
  const isProduct = pathname !== "/";

  return (
    <header className={`site-header ${isProduct ? "site-header-product" : ""}`}>
      <div className="site-header-inner">
        <Link href="/" className="flex items-center gap-2 no-underline">
          <OrbitMark />
          <span className="wordmark">CodeOrbit</span>
        </Link>

        {!isProduct && (
          <nav className="landing-nav">
            <span>Platform <i /></span>
            <span>Solutions <i /></span>
            <span>Resources <i /></span>
            <span>Open source <i /></span>
            <span>Enterprise <i /></span>
            <span>Pricing</span>
          </nav>
        )}

        <nav className="header-actions">
          {!loading && session ? (
            <>
              <Link href="/dashboard" className="header-icon-link" title="Dashboard">⌂</Link>
              <Link href={`/${session.user.username}`} className="avatar" title="Profile">
                {session.user.username.slice(0, 1).toUpperCase()}
              </Link>
              <button onClick={logout} className="header-link">Sign out</button>
            </>
          ) : (
            !loading && (
              <>
                <button className="search-button">Search <kbd>/</kbd></button>
                <Link href="/login" className="header-link">
                  Sign in
                </Link>
                <Link href="/register" className="header-signup">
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
    <svg className="orbit-mark" width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden>
      <circle cx="15" cy="15" r="11" stroke="currentColor" strokeWidth="2" />
      <circle cx="15" cy="4" r="3.5" fill="currentColor" />
    </svg>
  );
}
