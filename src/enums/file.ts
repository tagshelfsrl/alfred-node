/**
 * Where a file is in Alfred's processing. These are all the values Alfred
 * defines; the files guide explains each one. The same values arrive in the
 * answers of `client.files` and `client.jobs` and in the `file_status` of
 * real-time file events.
 */
export enum FileStatus {
  Uploaded = "uploaded",
  Metadata = "metadata",
  PreProcessing = "pre_processing",
  PreProcessed = "pre_processed",
  Decomposing = "decomposing",
  Decomposed = "decomposed",
  Transforming = "transforming",
  Transformed = "transformed",
  Classifying = "classifying",
  Classified = "classified",
  Indexing = "indexing",
  Indexed = "indexed",
  Extracting = "extracting",
  Extracted = "extracted",
  ConfirmationRequired = "confirmation_required",
  ConfirmationSubmitted = "confirmation_submitted",
  Confirmed = "confirmed",
  Finished = "finished",
  ReTagged = "re_tagged",
  TagRemoved = "tag_removed",
  FailedClassification = "failed_classification",
  Deleted = "deleted",
  Duplicate = "duplicate",
  WaitingToBeSentToThirdParty = "waiting_to_be_sent_to_third_party",
  SentToThirdParty = "sent_to_third_party",
  ReQueued = "re_queued",
  FailedExtraction = "failed_extraction",
  FailedToSendToThirdParty = "failed_to_send_to_third_party",
  FailedFileOperation = "failed_file_operation",
  FailedTransformation = "failed_transformation",
  FailedJob = "failed_job",
  CanceledJob = "canceled_job",
  RequeuedForExtraction = "requeued_for_extraction",
  PendingJobValidation = "pending_job_validation",
  Preparing = "preparing",
  Prepared = "prepared",
  PasswordRequired = "password_required",
}

/** How a file entered Alfred. */
export enum FileInputType {
  /** A file processed as it is. */
  SingleUnit = "single_unit",
  /** An original that was split into parts. */
  Primary = "primary",
  /** A part of a split original. */
  Derived = "derived",
  /** A document composed from other files. */
  Virtual = "virtual",
}

/** How a file's data points were extracted. */
export enum FileExtractionType {
  None = "none",
  Text = "text",
  Multimodal = "multimodal",
  Reused = "reused",
}

/** The part a file plays in a group of pages that make up one document. */
export enum FileGroupRole {
  /** A file on its own. */
  Standalone = "standalone",
  /** The grouped document itself. */
  Virtual = "virtual",
  /** One of the pages of a grouped document. */
  Member = "member",
}

/** The state of a file's classification, as Alfred names it in a real-time event. */
export enum FileEventClassificationStatus {
  Waiting = "waiting",
  Classified = "classified",
  NoTag = "no_tag",
  Failed = "failed",
}
