"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const commandItems = [
  { title: "Go to dashboard", href: "/dashboard", keywords: "home workspace" },
  { title: "Browse projects", href: "/projects", keywords: "boards planning" },
  { title: "Browse packages", href: "/packages", keywords: "registry releases" },
  { title: "Create a repository", href: "/new", keywords: "new code" },
  { title: "Open your profile", href: (username: string) => `/${username}`, keywords: "account" },
  { title: "Open settings", href: "/settings", keywords: "preferences security" },
];

export function AppCommandPalette({
  username,
  onClose,
}: {
  username: string;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const matches = useMemo(
    () =>
      commandItems.filter((item) =>
        `${item.title} ${item.keywords}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [query],
  );

  useEffect(() => {
    inputRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  function goTo(href: string | ((currentUsername: string) => string)) {
    router.push(typeof href === "string" ? href : href(username));
    onClose();
  }

  return (
    <div className="command-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="command-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 className="sr-only" id="command-title">
          Search CodeOrbit
        </h2>
        <label className="sr-only" htmlFor="command-search">
          Search pages and actions
        </label>
        <input
          ref={inputRef}
          id="command-search"
          className="field command-input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search pages and actions..."
        />
        <div className="command-results" role="listbox" aria-label="Commands">
          {matches.length ? (
            matches.map((item) => (
              <button
                type="button"
                className="command-item"
                key={item.title}
                onClick={() => goTo(item.href)}
              >
                <span aria-hidden="true">↗</span>
                {item.title}
              </button>
            ))
          ) : (
            <p className="command-empty">No matching pages or actions.</p>
          )}
        </div>
        <p className="command-hint">Use Ctrl/⌘ K to open · Esc to close</p>
      </section>
    </div>
  );
}
