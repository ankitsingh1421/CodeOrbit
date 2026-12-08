import Link from "next/link";

export function LandingHero() {
  return (
    <section className="landing-intro">
      <div className="landing-intro-glow" aria-hidden="true" />
      <p className="landing-eyebrow">
        <span className="sparkle" aria-hidden="true">
          ✳
        </span>
        YOUR TEAM&apos;S SPACE TO BUILD
      </p>
      <h1>
        The modern home for
        <br />
        <span>building software together.</span>
      </h1>
      <p className="landing-lede">
        From your first commit to your next release, keep code, collaboration, and delivery moving
        in one connected workspace.
      </p>
      <div className="landing-hero-actions">
        <Link href="/signup" className="landing-button">
          Start building for free <span aria-hidden="true">→</span>
        </Link>
        <Link href="#features" className="landing-secondary-button">
          Explore the workspace
        </Link>
      </div>
      <p className="landing-note">Built for developers and teams that ship together.</p>
    </section>
  );
}
