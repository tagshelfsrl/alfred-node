/**
 * Where a job is in its processing, as the API names the stage. The same
 * values arrive in the answers of `client.jobs` and in the `stage` and
 * `previous_stage` of real-time job events. Note the single "l" in
 * `canceled` and `canceling`.
 */
export enum JobStage {
  Queued = "queued",
  Started = "started",
  Downloading = "downloading",
  Downloaded = "downloaded",
  Uploading = "uploading",
  Uploaded = "uploaded",
  InProgress = "in_progress",
  Completed = "completed",
  Failed = "failed",
  Invalid = "invalid",
  Canceled = "canceled",
  Syncing = "syncing",
  Synced = "synced",
  InRevision = "in_revision",
  WaitingToBeSentToThirdParty = "waiting_to_be_sent_to_third_party",
  SentToThirdParty = "sent_to_third_party",
  PreCompletion = "pre_completion",
  Draft = "draft",
  Expired = "expired",
  Canceling = "canceling",
  Restarting = "restarting",
}

/** Which representation of a job the API returns. `Summary` is the default. */
export enum JobView {
  Summary = "summary",
  Full = "full",
}

/**
 * Priority of a job: what a caller sends when creating a job or uploading
 * remote files, and what the summary view of a job answers.
 */
export enum JobPriority {
  Low = "low",
  Normal = "normal",
  High = "high",
  Urgent = "urgent",
}

/**
 * Priority as the full view of a job sends it: the same four values as
 * {@link JobPriority}, capitalised. Compare the `priority` of a full view
 * with this enum, not with `JobPriority`.
 */
export enum JobFullPriority {
  Low = "Low",
  Normal = "Normal",
  High = "High",
  Urgent = "Urgent",
}

/** Collections of the full view of a job that `jobs.get` can leave out. */
export enum JobExcludableField {
  Files = "files",
  Metadata = "metadata",
  FileUrls = "file_urls",
  ErrorMessages = "error_messages",
}

/** Order of a list by update date. */
export enum SortDirection {
  Asc = "ASC",
  Desc = "DESC",
}

/** What a bulk file operation does to each chosen file. */
export enum BulkFileOperationName {
  /** Runs extraction again. */
  Reextract = "reextract",
  /** Runs the whole pipeline again. */
  Reprocess = "reprocess",
}

/** What happened to one file of a bulk file operation. */
export enum BulkFileOutcome {
  Done = "done",
  Skipped = "skipped",
  Failed = "failed",
}
