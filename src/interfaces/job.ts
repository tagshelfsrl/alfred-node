/** Which representation of a job the API returns. `summary` is the default. */
export type JobView = "summary" | "full";

/** Where a job is in its processing, as the API names the stage. */
export type JobStage =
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

/** Priorities a caller can send when creating a job or uploading remote files. */
export type JobInputPriority = "low" | "normal" | "high" | "urgent";

/** Priority as the summary view sends it: lowercase. */
export type JobPriority = JobInputPriority;

/** Priority as the full view sends it: the same four values, capitalised. */
export type JobFullPriority = Capitalize<JobInputPriority>;

/** Where a file of a job is in its processing, as the API names the status. */
export type JobFileStatus =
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

/** How a file relates to a grouped document: alone, the grouped document itself, or one of its pages. */
export type JobFileGroupRole = "standalone" | "virtual" | "member";

/** The short job record returned by default. */
export interface JobSummary {
  /** Job id. */
  id: string;
  /** Your own reference sent when the job was created; empty when there is none. */
  correlation_id: string;
  /** Current processing stage. */
  stage: JobStage;
  /** Channel the job came through (for example `api`). */
  channel: string;
  /** How urgently the job is processed, in lowercase. */
  priority: JobPriority;
  /** Name of the user or application that created the job. */
  user_name: string;
  /** Number of file sources (uploaded files or remote URLs) in the job. */
  file_sources_count: number;
  /** Number of files the job currently holds. */
  file_count: number;
  /** Number of files that have finished processing. */
  finished_files: number;
  /** True when at least one file failed. */
  has_failed_files: boolean;
  /** Number of files that failed. */
  failed_files_count: number;
  /** True when at least one file waits for a person to confirm it. */
  has_confirmation_required_files: boolean;
  /** Number of files waiting for confirmation. */
  confirmation_required_files_count: number;
  /** Number of times the job was retried. */
  retries: number;
  /** True when the job used up its allowed retries. */
  exceeded_retries: boolean;
  /** True when the files are merged into a single document. */
  merge: boolean;
  /** True when PDFs are split into pages. */
  decompose: boolean;
  /** True when the job's metadata is copied to every file. */
  propagate_metadata: boolean;
  /** When the job was created (ISO 8601, UTC). */
  creation_date: string;
  /** When the job last changed (ISO 8601, UTC). */
  update_date: string;
  /** When the job started (ISO 8601, UTC); left out until it starts. */
  start_date?: string;
}

/** A file inside a job, as listed by the full view. */
export interface JobFile {
  /** File id. */
  id: string;
  /** When the file was created (ISO 8601, UTC). */
  creation_date: string;
  /** When the file last changed (ISO 8601, UTC). */
  update_date: string;
  /** Name of the file. */
  file_name: string;
  /** MIME type of the file (for example `application/pdf`). */
  content_type: string;
  /** Name of the document type assigned to the file; empty before classification. */
  tag_name: string;
  /** True when the file was split into pages or children. */
  is_parent: boolean;
  /** True when the file is a page or child of a parent file. */
  is_children: boolean;
  /** Whether the file stands alone, is a grouped document, or is a page of one. */
  group_role: JobFileGroupRole;
  /** Id of the group the file belongs to; left out when it has none. */
  group_id?: string;
  /** Id of the parent file; left out when the file is not a child. */
  parent_id?: string;
  /** True when the file is classified and extracted in its own right: not a split parent and not a page of a grouped document. */
  is_processing_unit: boolean;
  /** True when an automated result exists and can be read; review may still be pending. */
  is_result_ready: boolean;
  /** Current processing status. */
  status: JobFileStatus;
  /** True while the file is queued to be extracted again. */
  is_reextracting: boolean;
}

/**
 * The complete job record, returned with `view: "full"`. It has no
 * `failed_files_count`, `has_confirmation_required_files` or
 * `confirmation_required_files_count`: read `has_failed_files` and the status
 * of each file instead.
 */
export interface JobFull {
  /** Job id. */
  id: string;
  /** Why the job was canceled; empty when it was not. */
  cancellation_reason: string;
  /** User that last canceled the job; empty when none did, and always empty in a page of jobs. */
  last_canceled_by: string;
  /** When the job was last canceled (ISO 8601, UTC); left out when never, and in a page of jobs. */
  last_cancellation_date?: string;
  /** Id of the workspace (tenant) the job belongs to. */
  company_id: string;
  /** Id of the bulk operation that created the job; left out when there is none. */
  bulk_id?: string;
  /** Id of the session the job was created from; left out when there is none. */
  deferred_session_id?: string;
  /** Name of the user or application that created the job. */
  user_name: string;
  /** Channel the job came through. */
  channel: string;
  /** Your own reference sent when the job was created; empty when there is none. */
  correlation_id: string;
  /** Name of the remote source the files come from; empty when the job has none. */
  source: string;
  /** Container of the remote source; empty when the job has none. */
  container: string;
  /** Name of the remote file; empty when the job has none. */
  remote_file_name: string;
  /** True when the files are merged into a single document. */
  merge: boolean;
  /** True when PDFs are split into pages. */
  decompose: boolean;
  /** True when the job's metadata is copied to every file. */
  propagate_metadata: boolean;
  /** Folder name placed before the names of the pages of split files; empty when none. */
  parent_file_prefix: string;
  /** The metadata sent with the job, as JSON text, exactly as the API sends it (not parsed); empty when there is none or when it was excluded. */
  metadata: string;
  /** Number of files the job currently holds. */
  file_count: number;
  /** Number of files including those created by splitting. */
  total_file_count: number;
  /** Number of file sources (uploaded files or remote URLs) in the job. */
  file_sources_count: number;
  /** Number of metadata objects sent with the job. */
  metadata_objects_count: number;
  /** Number of files that have finished processing. */
  finished_files: number;
  /** The files of the job; left out when excluded, and in a page of jobs. */
  files?: JobFile[];
  /** Number of times the job was retried. */
  retries: number;
  /** Number of times the job was canceled. */
  cancel_count: number;
  /** Number of times the job was restarted. */
  restart_count: number;
  /** Number of restarts that reused the stored downloads. */
  cached_restart_count: number;
  /** Number of restarts that downloaded the remote files again. */
  redownload_restart_count: number;
  /** User that last restarted the job; empty when none did. */
  restarted_by: string;
  /** When the job was last restarted (ISO 8601, UTC); left out when never. */
  restarted_at?: string;
  /** True when the job used up its allowed retries. */
  exceeded_retries: boolean;
  /** URLs of the files; left out when excluded, and in a page of jobs. */
  file_urls?: string[];
  /** Errors recorded for the job; left out when excluded, and in a page of jobs. */
  error_messages?: string[];
  /** Current processing stage. */
  stage: JobStage;
  /** True when the remote sources were checked and can be downloaded; left out when the job has no remote URLs, and in a page of jobs. */
  remote_sources_available?: boolean;
  /** Source URLs found to be unreachable; left out when not checked, and in a page of jobs. */
  unavailable_source_urls?: string[];
  /** How urgently the job is processed, capitalised in this view (for example `Normal`). */
  priority: JobFullPriority;
  /** When the job started (ISO 8601, UTC); left out until it starts. */
  start_date?: string;
  /** True when at least one file failed. */
  has_failed_files: boolean;
  /** True when some input sources can no longer be read. */
  has_broken_input_sources: boolean;
  /** When the job was created (ISO 8601, UTC). */
  creation_date: string;
  /** When the job last changed (ISO 8601, UTC). */
  update_date: string;
}

/** @deprecated Use JobFull (the full view) or JobSummary. */
export type JobResult = JobFull;

/** One page of a list of jobs. */
export interface JobPage<T> {
  /** The jobs of this page; empty when there are none. */
  items: T[];
  /** The page number, from 1. */
  page: number;
  /** How many jobs a page holds at most. */
  page_size: number;
  /** How many jobs match the filters, across all pages. */
  total: number;
  /** True while there are more pages after this one. */
  has_more: boolean;
}

/**
 * Collections of the full view that can be left out. `file_urls` and
 * `error_messages` are the names of the fields in the answer; the SDK sends the
 * names the API reads.
 */
export type JobExcludableField =
  | "files"
  | "metadata"
  | "file_urls"
  | "error_messages";

/** Options of `jobs.get`. */
export interface GetJobOptions {
  /** `summary` (default; nothing is sent) or `full`. `full` needs an API key or the Account Admin role. */
  view?: JobView;
  /**
   * Collections to leave out of the full view: an array, or a comma-separated
   * string. Names the API does not know are ignored by the API.
   */
  exclude?: JobExcludableField[] | string;
}

/** Options of `jobs.getAll`. */
export interface ListJobsOptions {
  /** Page number, from 1. */
  page?: number;
  /** Jobs per page, 10 to 100. */
  page_size?: number;
  /** Order by update date: `ASC` or `DESC`, in any case. Newest first when omitted. */
  sort_direction?: "ASC" | "DESC";
  /** First day to include. A Date is sent as its UTC calendar date; a string as given (`YYYY-MM-DD`). */
  start_date?: string | Date;
  /** Last day to include; needs a start date and cannot be in the future. */
  end_date?: string | Date;
  /** Only jobs with exactly this correlation id (case-sensitive). */
  correlation_id?: string;
  /** Only jobs of this channel. */
  channel?: string;
  /** `summary` (default) or `full` (the full view without `files`, `file_urls` and `error_messages`). */
  view?: JobView;
}

/** What `jobs.create` answers (HTTP 202). */
export interface CreateJobResult {
  /** Id of the new job. */
  job_id: string;
  /** The correlation id sent with the request; empty when none was sent. */
  correlation_id: string;
}

/** What `jobs.cancel` answers. */
export interface CancelJobResult {
  /** True when the job was canceled; false when Alfred did not cancel it (for example while it is restarting). */
  canceled: boolean;
}

/** Options of `jobs.restart`. */
export interface RestartJobOptions {
  /** Download the remote files again instead of reusing the stored copies. Defaults to false. */
  redownload_remote_files?: boolean;
}

/** What `jobs.restart` answers when the job was accepted for a rerun or could not be rerun. */
export interface RestartJobResult {
  /** True when the job was restarted; false when it cannot be rerun. */
  restarted: boolean;
}

/** What `jobs.checkSources` answers. */
export interface CheckJobSourcesResult {
  /** True when every remote source can still be downloaded. */
  available: boolean;
  /** URLs that cannot be downloaded; empty when all can. */
  unavailable_urls?: string[];
}

/** The request of `jobs.create`: turns the files of a session into a job. */
export interface CreateJob {
  /** Id of the open session that holds the files. Required: the API refuses a request without it. */
  session_id: string;
  /** Copy the job's metadata to every file. */
  propagate_metadata?: boolean;
  /** Merge the files into one document; needs at least two files and cannot be used with `decompose`. */
  merge?: boolean;
  /** Split PDFs into pages. */
  decompose?: boolean;
  /**
   * Metadata for the files: one object, or a list with one object per file.
   * Free-form; the keys are sent exactly as given.
   */
  metadata?: object;
  /** Channel to record on the job; the API uses `api` when omitted. */
  channel?: string;
  /** Folder name placed before the names of the pages of split files; only read with `decompose`. */
  parent_file_prefix?: string;
  /** Degrees to rotate the pages; only read with `decompose`. The API documents 0, 90, 180 and 270. */
  page_rotation?: number;
  /** Your own reference for the job: opaque, case-sensitive, at most 512 characters after trimming. Never deduplicated. */
  correlation_id?: string;
  /** Password for protected PDF, zip or Office files. Refused with HTTP 400 where the feature is off. */
  password?: string;
  /** Job priority. A workspace-level override, when configured, wins over it. */
  priority?: JobInputPriority;
}

/** What a bulk file operation does to each chosen file. */
export type BulkFileOperationName = "reextract" | "reprocess";

/** The request of `jobs.bulkFileOperation`. */
export interface BulkFileOperation {
  /** `reextract` runs extraction again; `reprocess` runs the whole pipeline again. Case-insensitive. */
  op: BulkFileOperationName;
  /** Ids of the files of the job to act on. Ids of files that are not in the job are skipped. */
  file_ids?: string[];
  /** Hold every affected file for human review after the operation. Defaults to false. */
  request_review?: boolean;
}

/** What happened to one file of a bulk file operation. */
export type BulkFileOutcome = "done" | "skipped" | "failed";

/** The result for one file of a bulk file operation. */
export interface BulkFileOperationFileResult {
  /** Id of the file. */
  id: string;
  /** `done`: queued; `skipped`: not eligible or not in the job; `failed`: the operation raised an error. */
  outcome: BulkFileOutcome;
  /** Why a file was skipped or failed; empty when it is `done`. */
  reason: string;
}

/** The answer when the operation was carried out within the request (HTTP 200). */
export interface BulkFileOperationDone {
  /** One result per requested file. */
  results: BulkFileOperationFileResult[];
}

/**
 * The answer when the workspace runs bulk operations in the background
 * (HTTP 202): the accepted files are processed after the answer.
 */
export interface BulkFileOperationAccepted {
  /** Id of the background operation. */
  operation_id: string;
  /** Number of files accepted for the operation. */
  accepted: number;
  /** Only the files refused up front; accepted files are not listed. */
  results: BulkFileOperationFileResult[];
}

/** What `jobs.bulkFileOperation` answers: `operation_id` is present only in the background (202) shape. */
export type BulkFileOperationResult =
  | BulkFileOperationDone
  | BulkFileOperationAccepted;
