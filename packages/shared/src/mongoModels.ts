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
    company: { type: String, default: "" },
    pronouns: { type: String, default: "" },
    status: { type: String, default: "" },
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
    previewDeploymentId: { type: String },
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

const UserPreferencesSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    appearance: { type: String, enum: ["dark", "light"], default: "dark" },
    emailNotifications: { type: Boolean, default: true },
    productUpdates: { type: Boolean, default: false },
    mentions: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const ProjectBoardSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", maxlength: 500 },
    status: { type: String, enum: ["Planned", "In progress", "Done"], default: "Planned" },
  },
  { timestamps: true },
);

const PackageEntrySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", maxlength: 500 },
    ecosystem: { type: String, enum: ["npm", "Container"], required: true },
    version: { type: String, required: true },
    visibility: { type: String, enum: ["Public", "Private"], default: "Public" },
  },
  { timestamps: true },
);
PackageEntrySchema.index({ userId: 1, ecosystem: 1, name: 1, version: 1 }, { unique: true });

const SshKeySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    publicKey: { type: String, required: true },
    fingerprint: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
SshKeySchema.index({ userId: 1, fingerprint: 1 }, { unique: true });

const PersonalAccessTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    scopes: [{ type: String, enum: ["repo", "read:user"] }],
    tokenHash: { type: String, required: true, unique: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const DeploymentConfigSchema = new Schema(
  {
    framework: {
      type: String,
      enum: ["nextjs", "react", "node", "static", "docker", "python", "vue", "angular", "unknown"],
      required: true,
    },
    rootDirectory: { type: String, default: "." },
    installCommand: { type: String, default: "" },
    buildCommand: { type: String, default: "" },
    startCommand: { type: String, default: "" },
    outputDirectory: { type: String, default: "." },
    nodeVersion: { type: String, default: "22" },
    environment: {
      type: String,
      enum: ["development", "preview", "production"],
      required: true,
    },
  },
  { _id: false },
);

const DeploymentProjectSchema = new Schema(
  {
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    framework: {
      type: String,
      enum: ["nextjs", "react", "node", "static", "docker", "python", "vue", "angular", "unknown"],
      required: true,
    },
    config: { type: DeploymentConfigSchema, required: true },
  },
  { timestamps: true },
);
DeploymentProjectSchema.index({ repositoryId: 1, name: 1 }, { unique: true });

const DeploymentSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "DeploymentProject", required: true, index: true },
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    commitHash: { type: String, required: true },
    branch: { type: String, required: true },
    environment: {
      type: String,
      enum: ["development", "preview", "production"],
      required: true,
    },
    status: {
      type: String,
      enum: ["queued", "building", "running", "succeeded", "failed", "cancelled"],
      default: "queued",
    },
    config: { type: DeploymentConfigSchema, required: true },
    startedAt: { type: Date },
    finishedAt: { type: Date },
    liveUrl: { type: String },
    runtimeContainerId: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const DomainSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "DeploymentProject", required: true, index: true },
    domain: { type: String, required: true, trim: true, lowercase: true },
    verified: { type: Boolean, default: false },
    verificationToken: { type: String, required: true },
  },
  { timestamps: true },
);
DomainSchema.index({ domain: 1 }, { unique: true });

const DeploymentEnvironmentVariableSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "DeploymentProject", required: true, index: true },
    environment: {
      type: String,
      enum: ["development", "preview", "production"],
      required: true,
    },
    key: { type: String, required: true, uppercase: false, trim: true },
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    authTag: { type: String, required: true },
  },
  { timestamps: true },
);
DeploymentEnvironmentVariableSchema.index({ projectId: 1, environment: 1, key: 1 }, { unique: true });

const DeploymentLogSchema = new Schema(
  {
    deploymentId: { type: Schema.Types.ObjectId, ref: "Deployment", required: true, index: true },
    stream: { type: String, enum: ["stdout", "stderr", "system"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const DeploymentArtifactSchema = new Schema(
  {
    deploymentId: { type: Schema.Types.ObjectId, ref: "Deployment", required: true, index: true },
    name: { type: String, required: true },
    type: { type: String, enum: ["image", "archive", "directory"], required: true },
    reference: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const ManagedDatabaseSchema = new Schema(
  {
    projectId: { type: Schema.Types.ObjectId, ref: "DeploymentProject", required: true, index: true },
    repositoryId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    environment: { type: String, enum: ["development", "preview", "production"], required: true },
    name: { type: String, required: true },
    engine: { type: String, enum: ["postgres"], default: "postgres" },
    status: { type: String, enum: ["queued", "running", "failed", "stopped"], default: "queued" },
    host: { type: String },
    port: { type: Number },
    databaseName: { type: String, required: true },
    username: { type: String, required: true },
    ciphertext: { type: String },
    iv: { type: String },
    authTag: { type: String },
    containerId: { type: String },
  },
  { timestamps: true },
);
ManagedDatabaseSchema.index({ projectId: 1, environment: 1, name: 1 }, { unique: true });

const DeploymentHealthSchema = new Schema(
  {
    deploymentId: { type: Schema.Types.ObjectId, ref: "Deployment", required: true, index: true },
    healthy: { type: Boolean, required: true },
    statusCode: { type: Number },
    checkedAt: { type: Date, required: true },
  },
  { timestamps: false },
);

const DeploymentMetricSchema = new Schema(
  {
    deploymentId: { type: Schema.Types.ObjectId, ref: "Deployment", required: true, index: true },
    cpuPercent: { type: Number },
    memoryBytes: { type: Number },
    memoryLimitBytes: { type: Number },
    restartCount: { type: Number, default: 0 },
    collectedAt: { type: Date, required: true },
  },
  { timestamps: false },
);

const AuditEventSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    resourceType: { type: String, required: true },
    resourceId: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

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
export const UserPreferencesModel = mongoose.model("UserPreferences", UserPreferencesSchema);
export const ProjectBoardModel = mongoose.model("ProjectBoard", ProjectBoardSchema);
export const PackageEntryModel = mongoose.model("PackageEntry", PackageEntrySchema);
export const SshKeyModel = mongoose.model("SshKey", SshKeySchema);
export const PersonalAccessTokenModel = mongoose.model("PersonalAccessToken", PersonalAccessTokenSchema);
export const DeploymentProjectModel = mongoose.model("DeploymentProject", DeploymentProjectSchema);
export const DeploymentModel = mongoose.model("Deployment", DeploymentSchema);
export const DomainModel = mongoose.model("Domain", DomainSchema);
export const DeploymentEnvironmentVariableModel = mongoose.model(
  "DeploymentEnvironmentVariable",
  DeploymentEnvironmentVariableSchema,
);
export const DeploymentLogModel = mongoose.model("DeploymentLog", DeploymentLogSchema);
export const DeploymentArtifactModel = mongoose.model("DeploymentArtifact", DeploymentArtifactSchema);
export const ManagedDatabaseModel = mongoose.model("ManagedDatabase", ManagedDatabaseSchema);
export const DeploymentHealthModel = mongoose.model("DeploymentHealth", DeploymentHealthSchema);
export const DeploymentMetricModel = mongoose.model("DeploymentMetric", DeploymentMetricSchema);
export const AuditEventModel = mongoose.model("AuditEvent", AuditEventSchema);

export type UserDoc = InferSchemaType<typeof UserSchema>;
export type RepositoryDoc = InferSchemaType<typeof RepositorySchema>;
