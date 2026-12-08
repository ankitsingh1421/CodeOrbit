export type LandingFeature = "Code" | "Plan" | "Collaborate" | "Automate" | "Secure";

const files = [
  ["src", "Organize application code", "Updated today"],
  ["tests", "Add focused test coverage", "Updated yesterday"],
  ["README.md", "Document setup and usage", "Updated yesterday"],
  ["package.json", "Update project dependencies", "Updated this week"],
];

const workflowSteps = ["Checkout source", "Install dependencies", "Run tests", "Build application"];

export function LandingPreview({ feature }: { feature: LandingFeature }) {
  switch (feature) {
    case "Code":
      return (
        <div className="repo-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>sample-project</b>
              <span className="preview-public">Public</span>
            </div>
            <div className="preview-actions">
              <button type="button" disabled>
                ☆ Star
              </button>
              <button type="button" disabled>
                Clone
              </button>
            </div>
          </div>
          <div className="preview-tabs" aria-hidden="true">
            <span className="selected">Code</span>
            <span>Issues</span>
            <span>Pull requests</span>
            <span>Actions</span>
          </div>
          <div className="preview-branch">⌘ &nbsp; main branch</div>
          <div className="preview-file-table">
            {files.map(([name, message, time]) => (
              <div key={name}>
                <span>▰ &nbsp; {name}</span>
                <small>{message}</small>
                <small>{time}</small>
              </div>
            ))}
          </div>
          <div className="preview-readme">
            <b>sample-project</b>
            <span>A clear place to build and share software.</span>
          </div>
        </div>
      );
    case "Plan":
      return (
        <div className="plan-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>Project board</b>
            </div>
            <span className="preview-public">Roadmap</span>
          </div>
          <div className="plan-columns">
            <div>
              <h3>
                <i className="dot-muted" /> Up next <span>2</span>
              </h3>
              <article>
                Document the setup flow<small>Documentation</small>
              </article>
              <article>
                Improve empty states<small>Design</small>
              </article>
            </div>
            <div>
              <h3>
                <i className="dot-violet" /> In progress <span>1</span>
              </h3>
              <article className="plan-active">
                Add keyboard navigation<small>Accessibility</small>
              </article>
            </div>
            <div>
              <h3>
                <i className="dot-green" /> Done <span>1</span>
              </h3>
              <article>
                Prepare first release<small>Release</small>
              </article>
            </div>
          </div>
        </div>
      );
    case "Collaborate":
      return (
        <div className="pull-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>sample-project</b>
            </div>
            <span className="preview-public">Pull request</span>
          </div>
          <div className="pull-preview-body">
            <p className="pull-kicker">PROPOSED CHANGE</p>
            <h2>Improve the onboarding flow</h2>
            <div className="approval">
              <span>✓</span>
              <b>Review approved</b>
            </div>
            <div className="approval">
              <span>✓</span>
              <b>Checks passing</b>
            </div>
            <div className="approval-merged">Ready to merge · 2 approvals</div>
          </div>
        </div>
      );
    case "Automate":
      return (
        <div className="automation-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>Workflow run</b>
            </div>
            <span className="preview-public">main</span>
          </div>
          <div className="automation-summary">
            <span className="run-success">✓</span>
            <div>
              <b>Build and test</b>
              <small>Triggered by a code update</small>
            </div>
            <span className="status-pill">Passed</span>
          </div>
          {workflowSteps.map((step, index) => (
            <div className="automation-step" key={step}>
              <span className="run-success">✓</span>
              <span>{step}</span>
              <small>Step {index + 1}</small>
            </div>
          ))}
        </div>
      );
    default:
      return (
        <div className="security-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>Project security</b>
            </div>
            <span className="status-pill">● Protected</span>
          </div>
          <div className="security-summary">
            <div className="security-shield" aria-hidden="true">
              ◇
            </div>
            <div>
              <b>Good defaults, clear controls.</b>
              <small>Manage access and checks from one place.</small>
            </div>
          </div>
          {["Repository visibility", "Branch protection", "Account security"].map((item) => (
            <div className="security-step" key={item}>
              <span className="run-success">✓</span>
              <span>{item}</span>
              <small>Manageable</small>
            </div>
          ))}
        </div>
      );
  }
}
