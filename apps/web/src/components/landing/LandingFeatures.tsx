import Link from "next/link";

const capabilities = [
  {
    icon: "⌘",
    title: "Code hosting",
    description: "A clear home for your repositories, files, branches, and commit history.",
    items: ["Public and private repositories", "Browse repository files", "Branch and commit history"],
    id: "open-source",
  },
  {
    icon: "◉",
    title: "CI/CD Actions",
    description: "See workflow runs created for repository activity.",
    items: ["Run status at a glance", "Branch and commit references", "Push and pull request triggers"],
  },
  {
    icon: "▦",
    title: "Issues & pull requests",
    description: "Track issues and move branch changes through a pull request workflow.",
    items: ["Create and update issues", "Compare pushed branches", "Merge or close pull requests"],
  },
];

export function LandingFeatures() {
  return (
    <>
      <section className="landing-metrics" aria-label="CodeOrbit at a glance">
        <div>
          <strong>4</strong>
          <span>API-backed workflows</span>
        </div>
        <div>
          <strong>1</strong>
          <span>space for the whole workflow</span>
        </div>
        <div>
          <strong>∞</strong>
          <span>room for your next idea</span>
        </div>
      </section>
      <section className="landing-feature-intro" id="features">
        <p className="landing-eyebrow">EVERYTHING YOUR WORKFLOW NEEDS</p>
        <h2>One orbit for every part of building.</h2>
        <p>
          Stay close to your code, keep your team in sync, and make each release feel more
          straightforward.
        </p>
      </section>
      <section className="landing-capability-grid" aria-label="CodeOrbit capabilities">
        {capabilities.map((capability) => (
          <article className="landing-capability-card" key={capability.title} id={capability.id}>
            <span className="capability-icon" aria-hidden="true">
              {capability.icon}
            </span>
            <h3>{capability.title}</h3>
            <p>{capability.description}</p>
            <ul>
              {capability.items.map((item) => (
                <li key={item}>
                  <span aria-hidden="true">✓</span>
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/signup" className="landing-card-link">
              Explore {capability.title.toLowerCase()} <span aria-hidden="true">↗</span>
            </Link>
          </article>
        ))}
      </section>
      <section className="landing-speed-cta" id="pricing">
        <div>
          <p className="landing-eyebrow">YOUR NEXT IDEA STARTS HERE</p>
          <h2>Ready to build at orbit speed?</h2>
          <p>Start with a free account and bring your next project into CodeOrbit.</p>
        </div>
        <Link href="/signup" className="landing-button">
          Get started for free <span aria-hidden="true">→</span>
        </Link>
      </section>
    </>
  );
}
