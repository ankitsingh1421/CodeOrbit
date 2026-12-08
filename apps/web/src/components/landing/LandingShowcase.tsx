"use client";

import { useEffect, useState } from "react";
import { LandingPreview } from "./LandingPreview";
import { SpaceCharacters } from "./SpaceCharacters";

const slides = [
  {
    name: "Code",
    description: "Browse files, README content, branches, and project history in one place.",
  },
  {
    name: "Plan",
    description: "Organize issues and project work so the next step stays clear.",
  },
  {
    name: "Collaborate",
    description: "Review changes, discuss decisions, and merge with confidence.",
  },
  {
    name: "Automate",
    description: "Run ordered checks and inspect the logs for every workflow.",
  },
  {
    name: "Secure",
    description: "Choose repository visibility and keep account controls close at hand.",
  },
] as const;

export function LandingShowcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % slides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="product-showcase"
      id="product-tour"
      aria-label="CodeOrbit product tour"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!(
          event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)
        )) {
          setPaused(false);
        }
      }}
    >
      <SpaceCharacters />
      <div className="showcase-window" id="product-preview">
        <div className="showcase-chrome">
          <div className="chrome-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <span>
            CodeOrbit <span className="chrome-path">/ sample-project</span>
          </span>
          <span className="chrome-status">● Ready to build</span>
        </div>
        <div className="showcase-layout">
          <aside className="showcase-sidebar" aria-hidden="true">
            <span className="showcase-sidebar-title">WORKSPACE</span>
            <span className="showcase-nav-item active">Overview</span>
            <span className="showcase-nav-item">Repositories</span>
            <span className="showcase-nav-item">Projects</span>
            <span className="showcase-nav-item">Issues</span>
            <span className="showcase-nav-item">Actions</span>
            <span className="showcase-sidebar-note">Your team, in orbit.</span>
          </aside>
          <div
            className="showcase-content"
            role="tabpanel"
            aria-label={`${slides[active].name} feature preview`}
          >
            <LandingPreview feature={slides[active].name} />
          </div>
        </div>
      </div>
      <div className="showcase-switcher" role="tablist" aria-label="Product features">
        {slides.map((slide, index) => (
          <button
            type="button"
            role="tab"
            aria-selected={active === index}
            aria-controls="product-preview"
            key={slide.name}
            onClick={() => setActive(index)}
          >
            {slide.name}
          </button>
        ))}
      </div>
      <p className="showcase-caption" aria-live="polite">
        {slides[active].description}
      </p>
    </section>
  );
}
