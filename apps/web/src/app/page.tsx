"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ProductMode = "code" | "plan" | "collaborate" | "automate" | "secure";

const modes: { key: ProductMode; label: string; description: string }[] = [
  { key: "code", label: "Code", description: "Build and ship software faster with an intelligent development environment." },
  { key: "plan", label: "Plan", description: "Align your team from idea to launch with tools that track work, visualize roadmaps, and gather insights." },
  { key: "collaborate", label: "Collaborate", description: "Work together in the open with conversations, reviews, and decisions close to the code." },
  { key: "automate", label: "Automate", description: "Ship faster with secure, reliable CI/CD and workflows that move with your team." },
  { key: "secure", label: "Secure", description: "Find and fix vulnerabilities before they become someone else's problem." },
];

export default function HomePage() {
  const [mode, setMode] = useState<ProductMode>("code");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setMode((current) => modes[(modes.findIndex((item) => item.key === current) + 1) % modes.length].key);
    }, 5200);
    return () => window.clearInterval(timer);
  }, []);


  const current = modes.find((item) => item.key === mode) ?? modes[0];

  return (
    <div className="github-landing">
      <section className="showcase-hero">
        <div className="showcase-glow" />
          <ProductPreview mode={mode} />
          <div className="mode-switcher" role="tablist" aria-label="CodeOrbit platform capabilities">
          {modes.map((item) => (
            <button key={item.key} className={item.key === mode ? "selected" : ""} onClick={() => setMode(item.key)}>{item.label}</button>
          ))}
          </div>
          <p className="mode-description">{current.description}</p>
      </section>
      <section className="landing-section workflow-section">
        <div className="center-copy"><div className="mini-orbit">✦</div><h2>Accelerate your entire workflow</h2><p>From your first line of code to final deployment, CodeOrbit provides the tools you need to build and ship better software faster.</p></div>
        <div className="copilot-card"><div className="copilot-heading">CHAT</div><div className="copilot-inner"><div className="copilot-mark">◉</div><h3>Ask Orbit</h3><p>Orbit is powered by AI, so mistakes are possible. Review output carefully before use.</p><div className="copilot-list"><span>⌕ &nbsp; type @ to attach context</span><span>◎ &nbsp; chat with extensions</span><span>□ &nbsp; type / to use commands</span></div></div></div>
      </section>
      <section className="landing-section split-section"><div className="accordion-copy"><h3>Automate your path to production</h3><p>Ship faster with secure, reliable CI/CD.</p><a href="#workflow">Explore CodeOrbit Actions ›</a>{["Code instantly from anywhere", "Keep momentum on the go", "Shape your toolchain", "Fund open source projects"].map((label, index) => <button key={label} className={index === 0 ? "open" : ""}><span>{label}</span><b>{index === 0 ? "−" : "+"}</b></button>)}</div><WorkflowPanel /></section>
      <section className="metrics-grid"><div><strong>70% MTTR reduction</strong><span>with Orbit Autofix¹</span></div><div><strong>8.3M secret leaks stopped</strong><span>in the past 12 months with push protection¹</span></div></section>
      <section className="landing-section scale-section"><div className="center-copy"><div className="mini-orbit yellow">●</div><h2>From startups to enterprises,<br /><em>CodeOrbit scales with teams<br />of any size in any industry.</em></h2><div className="small-switcher"><button>By industry</button><button>By size</button><button>By use case</button></div></div><div className="brand-grid"><span>Figma</span><span>◯ Mercedes-Benz</span><span>mercado<br />libre</span><span>PHILIPS</span></div></section>
      <section className="landing-section final-cta"><h2>Millions of developers and<br />businesses call CodeOrbit home</h2><p>Whether you&apos;re scaling your development process or just learning how to code, CodeOrbit is where you belong. Join the world&apos;s most motivated developer platform to build the technologies that shape what&apos;s next.</p><div className="email-cta"><input aria-label="Email address" placeholder="Enter your email" /><Link href="/register">Sign up for CodeOrbit</Link><button>Download Orbit app</button></div><small>1. CodeOrbit internal customer data, 2025. ↩</small></section>
      <footer className="landing-footer"><div className="footer-mark">◉</div><b>THE DEVELOPER NEWSLETTER</b><p>Get tips, technical guides, and best practices.<br />Twice a month. Right in your inbox.</p><button>Subscribe</button></footer>
    </div>
  );
}

function ProductPreview({ mode }: { mode: ProductMode }) {
  return <div className={`product-preview preview-${mode}`} aria-label={`${mode} product preview`}>
    <div className="preview-chrome"><span /><span /><span /><b>{mode === "plan" ? "Current sprint" : mode === "code" ? "Orbit Copilot" : "CodeOrbit / workspace"}</b></div>
    {mode === "code" && <div className="editor-preview"><aside><small>ORBIT COPILOT: CHAT</small><h5>◉ Orbit Copilot</h5><p>Hi @monalisa, how can I help you?</p><p className="muted">I&apos;m powered by AI, so surprises and mistakes are possible.</p></aside><pre>{`// Create score texts\nthis.playerScoreText = this.add.text(10, 16,\n  'Player 1: 0', { fontSize: '32px' });\n\nif (body.gameObject === this.ball) {\n  this.player1Score++;\n  this.playerScoreText.setText(\n    \`Player 1: \${this.playerScore}\`\n  );\n}`}</pre></div>}
    {mode === "plan" && <div className="kanban-preview">{["Planning", "Building", "Behind", "Complete"].map((column) => <div className="kanban-column" key={column}><h4>◯ {column} <small>4</small></h4>{["Alpha go-no-go meeting", "Creative design update", "Updates to alien, beam, and cannon sprites", "Documentation and support"].slice(0, column === "Building" ? 3 : 4).map((card, index) => <article key={card}><small>◉ OctoArcade #{index + 6}</small><p>{card}</p>{index === 1 && <i>Need help</i>}</article>)}</div>)}</div>}
    {mode === "collaborate" && <div className="collab-preview"><h3>Pull request #842</h3><p>Updates to aliens and cannon game logic</p><div className="review-line"><b>✓</b> soapoperadiva approved</div><div className="review-line"><b>✓</b> samito819 approved</div><div className="review-line purple">⌘ soapoperadiva merged</div></div>}
    {mode === "automate" && <div className="actions-preview"><strong>45,167 workflow runs</strong>{["Fix i18n incompatibilities", "Accessibility tests", "Update changelog and release notes", "Migrate to latest Storybook", "Fix E2E incompatibilities"].map((run) => <p key={run}><b>✓</b> {run}<small>1 hour ago · 5m 40s</small></p>)}</div>}
    {mode === "secure" && <div className="secure-preview"><h3>Security overview</h3><div><b>0</b><span>critical vulnerabilities</span></div><div><b>12</b><span>dependencies updated</span></div><div className="secure-bar" /></div>}
  </div>;
}

function WorkflowPanel() { return <div className="workflow-panel"><div className="workflow-glow" /><div className="workflow-window"><strong>45,167 workflow runs</strong>{["Fix i18n incompatibilities", "Accessibility tests", "Update changelog and release notes", "Migrate to latest Storybook", "Fix E2E incompatibilities"].map((run) => <p key={run}><b>✓</b> {run}<small>1 hour ago<br />5m 40s</small></p>)}</div></div>; }
