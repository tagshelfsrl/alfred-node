/**
 * A stage of a job, as Alfred names it in an event (`JobStage` in the API,
 * written in snake_case). Note the single "l" in `canceled`.
 */
export type JobEventStage =
  | "queued"
  | "started"
  | "downloading"
  | "downloaded"
  | "uploading"
  | "uploaded"
  | "in_progress"
  | "completed"
  | "failed"
  | "invalid"
  | "canceled"
  | "syncing"
  | "synced"
  | "in_revision"
  | "waiting_to_be_sent_to_third_party"
  | "sent_to_third_party"
  | "pre_completion"
  | "draft"
  | "expired"
  | "canceling"
  | "restarting";

/** The state of a file's classification, as Alfred names it in an event. */
export type FileEventClassificationStatus =
  | "waiting"
  | "classified"
  | "no_tag"
  | "failed";

/** The processing status of a file, as Alfred names it in an event. */
export type FileEventStatus =
  | "uploaded"
  | "metadata"
  | "pre_processing"
  | "pre_processed"
  | "decomposing"
  | "decomposed"
  | "transforming"
  | "transformed"
  | "classifying"
  | "classified"
  | "indexing"
  | "indexed"
  | "extracting"
  | "extracted"
  | "confirmation_required"
  | "confirmation_submitted"
  | "confirmed"
  | "finished"
  | "re_tagged"
  | "tag_removed"
  | "failed_classification"
  | "deleted"
  | "duplicate"
  | "waiting_to_be_sent_to_third_party"
  | "sent_to_third_party"
  | "re_queued"
  | "failed_extraction"
  | "failed_to_send_to_third_party"
  | "failed_file_operation"
  | "failed_transformation"
  | "failed_job"
  | "canceled_job"
  | "requeued_for_extraction"
  | "pending_job_validation"
  | "preparing"
  | "prepared"
  | "password_required";
