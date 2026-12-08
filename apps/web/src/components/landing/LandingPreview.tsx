export type LandingFeature = "Code" | "Issues" | "Pull requests" | "Actions";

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
    case "Issues":
      return (
        <div className="plan-preview">
          <div className="preview-page-title">
            <div>
              <span className="preview-repo-icon" aria-hidden="true">
                ◈
              </span>
              <b>sample-project</b>
            </div>
            <span className="preview-public">Issues</span>
          </div>
          <div className="plan-columns">
            <div>
              <h3>
                <i className="dot-green" /> Open <span>2</span>
              </h3>
              <article>
                Document the setup flow<small>#12 · opened today</small>
              </article>
              <article>
                Improve empty states<small>#11 · opened yesterday</small>
              </article>
            </div>
            <div>
              <h3>
                <i className="dot-muted" /> Closed <span>1</span>
              </h3>
              <article className="plan-active">
                Add keyboard navigation<small>#10 · closed</small>
              </article>
            </div>
          </div>
        </div>
      );
    case "Pull requests":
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
            <p className="pull-kicker">OPEN PULL REQUEST</p>
            <h2>Improve the onboarding flow</h2>
            <p className="small muted">feature/onboarding → main</p>
            <div className="approval-merged">Merge or close this pull request</div>
          </div>
        </div>
      );
    case "Actions":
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
  }
  return null;
}
