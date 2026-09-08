import mongoose, { Schema, type InferSchemaType } from "mongoose";

/**
 * Mongoose schemas — the "Database Design" deliverable (spec section 31).
 *
 * Deliberately NOT storing Git object content here: blobs/trees/commits
 * live in the filesystem object store (packages/git-engine), addressed by
 * hash. MongoDB only stores what's inherently relational/queryable:
 * accounts, repo metadata, permissions, issues, PRs, pipeline run records.
 */

const UserSchema = new Schema(
  {
    username: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, index: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, default: "" },
    bio: { type: String, default: "" },
    website: { type: String, default: "" },
    location: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const RepositorySchema = new Schema(
  {
    owner: { type: String, required: true, index: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    visibility: { type: String, enum: ["public", "private"], default: "public" },
    defaultBranch: { type: String, default: "main" },
    storagePath: { type: String, required: true },
  },
  { timestamps: true },
);
RepositorySchema.index({ owner: 1, name: 1 }, { unique: true });

const RepositoryMemberSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: ["owner", "admin", "maintain", "write", "read"], required: true },
  },
  { timestamps: true },
);
RepositoryMemberSchema.index({ repositoryId: 1, userId: 1 }, { unique: true });

const SessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    refreshTokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const IssueSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    number: { type: Number, required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    state: { type: String, enum: ["open", "closed"], default: "open" },
    assigneeIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    labels: [{ type: String }],
  },
  { timestamps: true },
);
IssueSchema.index({ repositoryId: 1, number: 1 }, { unique: true });

const IssueCommentSchema = new Schema(
  {
    issueId: { type: Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const PullRequestSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    number: { type: Number, required: true },
    title: { type: String, required: true },
    body: { type: String, default: "" },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    sourceBranch: { type: String, required: true },
    targetBranch: { type: String, required: true },
    state: { type: String, enum: ["open", "merged", "closed"], default: "open" },
    mergeCommitHash: { type: String },
  },
  { timestamps: true },
);
PullRequestSchema.index({ repositoryId: 1, number: 1 }, { unique: true });

const PullRequestReviewSchema = new Schema(
  {
    pullRequestId: { type: Schema.Types.ObjectId, ref: "PullRequest", required: true, index: true },
    reviewerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    state: { type: String, enum: ["approved", "changes_requested", "commented"], required: true },
    body: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const PipelineSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    commitHash: { type: String, required: true },
    branch: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "running", "success", "failed", "cancelled"],
      default: "queued",
    },
    trigger: { type: String, enum: ["push", "pull_request"], required: true },
    startedAt: { type: Date },
    finishedAt: { type: Date },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const PipelineJobSchema = new Schema(
  {
    pipelineId: { type: Schema.Types.ObjectId, ref: "Pipeline", required: true, index: true },
    name: { type: String, required: true },
    command: { type: String, required: true },
    status: {
      type: String,
      enum: ["queued", "running", "success", "failed", "cancelled"],
      default: "queued",
    },
    exitCode: { type: Number },
    durationMs: { type: Number },
  },
  { timestamps: true },
);

const PipelineLogSchema = new Schema(
  {
    pipelineJobId: { type: Schema.Types.ObjectId, ref: "PipelineJob", required: true, index: true },
    stream: { type: String, enum: ["stdout", "stderr"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const NotificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const WebhookSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    url: { type: String, required: true },
    events: [{ type: String }],
    secret: { type: String, required: true },
  },
  { timestamps: true },
);

const WebhookDeliverySchema = new Schema(
  {
    webhookId: { type: Schema.Types.ObjectId, ref: "Webhook", required: true, index: true },
    event: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["pending", "success", "failed"], default: "pending" },
    retryCount: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const StarSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
StarSchema.index({ userId: 1, repositoryId: 1 }, { unique: true });

const FollowSchema = new Schema(
  {
    followerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    followingId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
FollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });

export const UserModel = mongoose.model("User", UserSchema);
export const RepositoryModel = mongoose.model("Repository", RepositorySchema);
export const RepositoryMemberModel = mongoose.model("RepositoryMember", RepositoryMemberSchema);
export const SessionModel = mongoose.model("Session", SessionSchema);
export const IssueModel = mongoose.model("Issue", IssueSchema);
export const IssueCommentModel = mongoose.model("IssueComment", IssueCommentSchema);
export const PullRequestModel = mongoose.model("PullRequest", PullRequestSchema);
export const PullRequestReviewModel = mongoose.model("PullRequestReview", PullRequestReviewSchema);
export const PipelineModel = mongoose.model("Pipeline", PipelineSchema);
export const PipelineJobModel = mongoose.model("PipelineJob", PipelineJobSchema);
export const PipelineLogModel = mongoose.model("PipelineLog", PipelineLogSchema);
export const NotificationModel = mongoose.model("Notification", NotificationSchema);
export const WebhookModel = mongoose.model("Webhook", WebhookSchema);
export const WebhookDeliveryModel = mongoose.model("WebhookDelivery", WebhookDeliverySchema);
export const StarModel = mongoose.model("Star", StarSchema);
export const FollowModel = mongoose.model("Follow", FollowSchema);

export type UserDoc = InferSchemaType<typeof UserSchema>;
export type RepositoryDoc = InferSchemaType<typeof RepositorySchema>;
