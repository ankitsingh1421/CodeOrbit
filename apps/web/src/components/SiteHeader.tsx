"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppCommandPalette } from "@/components/AppCommandPalette";
import { useAuth } from "@/lib/auth";

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const pathname = usePathname();
  const { session, logout } = useAuth();
  const username = session?.user.username ?? null;
  const isLanding = pathname === "/";
  const isAuthPage = pathname === "/signup" || pathname === "/login";

  useEffect(() => {
    try {
      const saved = username
        ? (JSON.parse(window.localStorage.getItem(`codeorbit.settings/${username}`) ?? "{}") as {
            appearance?: string;
          })
        : null;
      document.documentElement.dataset.theme = saved?.appearance === "light" ? "light" : "dark";
    } catch {
      document.documentElement.dataset.theme = "dark";
    }
  }, [pathname, username]);

  useEffect(() => {
    function openCommandMenu(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", openCommandMenu);
    return () => window.removeEventListener("keydown", openCommandMenu);
  }, []);

  const closeCommand = useCallback(() => setCommandOpen(false), []);

  async function signOut() {
    setLogoutError("");
    document.documentElement.dataset.theme = "dark";
    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? `Signed out locally; API sign-out failed: ${error.message}`
          : "Signed out locally; API sign-out failed.",
      );
    }
  }

  const navigation = !username
    ? [
        { label: "Product", href: "/#product-tour" },
        { label: "Solutions", href: "/#features" },
        { label: "Open source", href: "/#open-source" },
        { label: "Pricing", href: "/#pricing" },
      ]
    : [
        { label: "Dashboard", href: "/dashboard" },
        { label: "Repositories", href: "/dashboard" },
        { label: "Projects", href: "/projects" },
        { label: "Packages", href: "/packages" },
      ];

  if (isAuthPage) return null;

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div className="header-brand-group">
            <Link href="/" className="brand" onClick={() => setMenuOpen(false)}>
              <Image src="/logo.svg" alt="" width={30} height={30} priority />
              <span>CodeOrbit</span>
            </Link>
            <nav
              className={`header-nav${menuOpen ? " header-nav-open" : ""}`}
              aria-label="Main navigation"
            >
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  className="header-link"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="header-actions">
            {!isLanding && username && (
              <>
                <button
                  type="button"
                  className="header-search-trigger"
                  onClick={() => setCommandOpen(true)}
                  aria-label="Search CodeOrbit commands"
                >
                  <span aria-hidden="true">⌕</span>
                  <span>Search or jump to...</span>
                  <kbd>⌘ K</kbd>
                </button>
                <Link
                  href="/new"
                  className="icon-btn"
                  aria-label="Create a new repository"
                  title="New repository"
                >
                  ＋
                </Link>
                <Link href={`/${username}`} className="row gap-2">
                  <span className="avatar">{username.slice(0, 2).toUpperCase()}</span>
                  <span className="header-link">{username}</span>
                </Link>
                <button className="btn btn-quiet btn-sm" onClick={signOut}>
                  Sign out
                </button>
              </>
            )}
            {(isLanding || !username) && (
              <>
                <Link href="/login" className="header-link">
                  Sign in
                </Link>
                <Link href="/signup" className="btn btn-secondary btn-sm">
                  Sign up
                </Link>
              </>
            )}
            <button
              className="header-menu-toggle"
              type="button"
              aria-label={menuOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((current) => !current)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>
      {logoutError && (
        <p className="notice" role="status">
          {logoutError}
        </p>
      )}
      {commandOpen && (
        <AppCommandPalette username={username ?? "developer"} onClose={closeCommand} />
      )}
    </>
  );
}
