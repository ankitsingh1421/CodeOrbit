"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import {
  api,
  type ChangedFileSummary,
  type PullRequestReviewSummary,
  type PullRequestSummary,
} from "@/lib/api";

const sections = ["Conversation", "Commits", "Checks", "Files changed"] as const;
type PullTab = (typeof sections)[number];

export default function PullRequestDetailPage() {
  const { username, repo, number } = useParams<{
    username: string;
    repo: string;
    number: string;
  }>();
  const { session } = useAuth();
  const [pull, setPull] = useState<PullRequestSummary | null>(null);
  const [reviews, setReviews] = useState<PullRequestReviewSummary[]>([]);
  const [files, setFiles] = useState<ChangedFileSummary[]>([]);
  const [filesError, setFilesError] = useState("");
  const [reviewState, setReviewState] = useState<PullRequestReviewSummary["state"]>("commented");
  const [reviewBody, setReviewBody] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [active, setActive] = useState<PullTab>("Conversation");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let activeRequest = true;
    setLoading(true);
    setError("");
    Promise.allSettled([
      api.getPull(String(username), String(repo), Number(number), session?.accessToken),
      api.listPullReviews(String(username), String(repo), Number(number), session?.accessToken),
      api.listPullFiles(String(username), String(repo), Number(number), session?.accessToken),
    ])
      .then(([pullResult, reviewResult, fileResult]) => {
        if (!activeRequest) return;
        if (pullResult.status === "rejected") {
          setError(
            pullResult.reason instanceof Error
              ? pullResult.reason.message
              : "Could not load pull request.",
          );
          return;
        }
        setPull(pullResult.value);
        if (reviewResult.status === "fulfilled") setReviews(reviewResult.value);
        else setError("Pull request loaded, but its reviews could not be loaded.");
        if (fileResult.status === "fulfilled") setFiles(fileResult.value);
        else setFilesError(
          fileResult.reason instanceof Error
            ? fileResult.reason.message
            : "Changed files could not be loaded.",
        );
      })
      .finally(() => activeRequest && setLoading(false));
    return () => {
      activeRequest = false;
    };
  }, [number, repo, session?.accessToken, username]);

  async function updatePull(action: "merge" | "close") {
    if (!session || !pull) {
      setError("Sign in to update this pull request.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result =
        action === "merge"
          ? await api.mergePull(String(username), String(repo), pull.number, session.accessToken)
          : await api.closePull(String(username), String(repo), pull.number, session.accessToken);
      setPull(result);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Could not update pull request.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !pull) return;
    setReviewSaving(true);
    setError("");
    try {
      const created = await api.createPullReview(
        String(username),
        String(repo),
        pull.number,
        { state: reviewState, body: reviewBody },
        session.accessToken,
      );
      setReviews((current) => [...current, created]);
      setReviewBody("");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not submit review.");
    } finally {
      setReviewSaving(false);
    }
  }

  if (loading)
    return (
      <div className="empty" role="status">
        Loading pull request…
      </div>
    );
  if (!pull)
    return (
      <div className="empty">
        <strong>Could not load this pull request</strong>
        {error || "It may not exist or you may not have permission to view it."}
        <Link href={`/${username}/${repo}/pulls`} className="btn btn-secondary">
          All pull requests
        </Link>
      </div>
    );

  const merged = pull.state === "merged";
  const pullAuthor =
    session && pull.authorId === session.user.id ? session.user.username : "a contributor";

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Pull request #{pull.number}</p>
          <h1>{pull.title}</h1>
          <p>
            <span
              className={`pill ${merged ? "pill-purple" : pull.state === "open" ? "pill-green" : ""}`}
            >
              {pull.state}
            </span>{" "}
            &nbsp; {pullAuthor} wants to merge <code>{pull.sourceBranch}</code> into{" "}
            <code>{pull.targetBranch}</code>
          </p>
        </div>
        <Link href={`/${username}/${repo}/pulls`} className="btn btn-secondary btn-sm">
          ← All pull requests
        </Link>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <nav className="tabs" aria-label="Pull request sections">
        {sections.map((tab) => (
          <button
            key={tab}
            className={`tab${active === tab ? " tab-active" : ""}`}
            onClick={() => setActive(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>
      <div className="activity-layout">
        <section>
          {active === "Conversation" && (
            <div className="timeline">
              <article className="timeline-item active">
                <div className="card-flat issue-thread-card">
                  <div className="row gap-2">
                    <span className="avatar issue-avatar">
                      {pullAuthor.slice(0, 2).toUpperCase()}
                    </span>
                    <strong className="small">{pullAuthor}</strong>
                    <span className="tiny muted">opened this pull request</span>
                  </div>
                  <p className="small issue-body">{pull.body || "No description provided."}</p>
                </div>
              </article>
              {reviews.map((review) => (
                <article className="timeline-item" key={review.id}>
                  <div className="card-flat issue-thread-card">
                    <div className="row gap-2">
                      <strong className="small">
                        {session?.user.id === review.reviewerId ? session.user.username : "Contributor"}
                      </strong>
                      <span className="pill">{review.state.replace("_", " ")}</span>
                      <span className="tiny muted">{new Date(review.createdAt).toLocaleString()}</span>
                    </div>
                    {review.body && <p className="small issue-body">{review.body}</p>}
                  </div>
                </article>
              ))}
              <article className="timeline-item">
                <form className="card-flat issue-thread-card" onSubmit={submitReview}>
                  <strong className="small">Review this pull request</strong>
                  <label className="label" htmlFor="review-state">Review action</label>
                  <select
                    id="review-state"
                    className="select"
                    value={reviewState}
                    onChange={(event) =>
                      setReviewState(event.target.value as PullRequestReviewSummary["state"])
                    }
                  >
                    <option value="commented">Comment</option>
                    <option value="approved">Approve</option>
                    <option value="changes_requested">Request changes</option>
                  </select>
                  <label className="label" htmlFor="review-body">Review comment</label>
                  <textarea
                    id="review-body"
                    className="textarea"
                    rows={4}
                    maxLength={10_000}
                    required={reviewState === "commented"}
                    value={reviewBody}
                    onChange={(event) => setReviewBody(event.target.value)}
                    disabled={!session || pull.state !== "open"}
                  />
                  <div className="row between" style={{ marginTop: 10 }}>
                    {!session && <span className="help">Sign in to review.</span>}
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={!session || pull.state !== "open" || reviewSaving}
                    >
                      {reviewSaving ? "Submitting…" : "Submit review"}
                    </button>
                  </div>
                </form>
              </article>
            </div>
          )}
          {active === "Commits" && (
            <div className="empty">
              <strong>Commit list is not available here yet</strong>
              The current API does not expose commits associated with a pull request.
            </div>
          )}
          {active === "Checks" && (
            <div className="empty">
              <strong>Checks are not available here yet</strong>
              Workflow runs are available in the repository Actions tab.
              <Link href={`/${username}/${repo}/runs`} className="text-link">
                View workflow runs →
              </Link>
            </div>
          )}
          {active === "Files changed" && (
            filesError ? (
              <p className="notice" role="alert">{filesError}</p>
            ) : files.length ? (
              <div className="list-card">
                {files.map((file) => (
                  <div className="list-row" key={file.path}>
                    <code>{file.path}</code>
                    <span className="pill">{file.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                <strong>No changed files found</strong>
                The source and target branches currently contain the same files.
              </div>
            )
          )}
        </section>
        <aside className="repo-side">
          <section>
            <h3>Review status</h3>
            <p className="small muted">
              {reviews.filter((review) => review.state === "approved").length} approvals ·{" "}
              {reviews.filter((review) => review.state === "changes_requested").length} change requests ·{" "}
              {reviews.filter((review) => review.state === "commented").length} comments
            </p>
          </section>
          <section>
            <h3>Checks</h3>
            <p className="small muted">
              Run details are available in Actions when a pipeline exists.
            </p>
          </section>
          <section>
            <h3>Merge</h3>
            <p>
              {merged
                ? `Merged${pull.mergeCommitHash ? ` as ${pull.mergeCommitHash.slice(0, 8)}` : ""}.`
                : pull.state === "closed"
                  ? "This pull request is closed."
                  : "The API runs its merge check against the repository branches."}
            </p>
            {pull.state === "open" && (
              <>
                <button
                  className="btn btn-primary"
                  style={{ width: "100%", marginTop: 10 }}
                  onClick={() => updatePull("merge")}
                  disabled={saving || !session}
                >
                  {saving ? "Updating…" : "Merge pull request"}
                </button>
                <button
                  className="btn btn-secondary"
                  style={{ width: "100%", marginTop: 8 }}
                  onClick={() => updatePull("close")}
                  disabled={saving || !session}
                >
                  Close pull request
                </button>
                {!session && <p className="help">Sign in to merge or close this pull request.</p>}
              </>
            )}
          </section>
          <section>
            <h3>Labels</h3>
            <p className="small muted">Labels are not exposed for pull requests by the API yet.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
