import { Extensible } from "./common";
import type { JobInputPriority } from "./job";

/**
 * Where a file is in Alfred's processing. These are all the values Alfred
 * defines. The file's documentation page explains each one.
 */
export type FileStatus = Extensible<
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
  | "password_required"
>;

/** How a file entered Alfred: as it is, as an original that was split, as a part of one, or composed. */
export type FileInputType = Extensible<
  "single_unit" | "primary" | "derived" | "virtual"
>;

/** How a file's data points were extracted. */
export type FileExtractionType = Extensible<
  "none" | "text" | "multimodal" | "reused"
>;

/** The part a file plays in a group of pages that make up one document. */
export type FileGroupRole = Extensible<"standalone" | "virtual" | "member">;

/**
 * The details of a file, as `files.get` and `files.getAll` return them.
 *
 * Text fields without a value are sent as an empty string. Ids and dates
 * without a value are left out, so those are optional here.
 */
export interface FileDetails {
  /** Id of the file. */
  id: string;
  /** When the file reached Alfred (ISO 8601, UTC). */
  creation_date: string;
  /** When the file last changed (ISO 8601, UTC). */
  update_date: string;
  /** Name the file is stored under, extension included. */
  file_name: string;
  /** The same name without its extension. */
  file_name_without_extension: string;
  /** An old size field that Alfred sends as 0. Read `file_size` for the byte count. */
  size: number;
  /** Name of the stored copy inside Alfred's storage. */
  blob_name: string;
  /** Address of the stored copy inside Alfred's storage. It is not a download link. */
  blob_url: string;
  /** Who uploaded the file: a user name or the name of an application. Empty when unknown. */
  user_name: string;
  /** MD5 digest of the content, base64 encoded (not the hexadecimal form). */
  md5_hash: string;
  /** MIME type of the file, for example `application/pdf`. */
  content_type: string;
  /** How the file reached Alfred, for example `api`. Empty when unknown. */
  channel: string;
  /** Whether Alfred is to classify the file. */
  should_be_classified: boolean;
  /** Whether the file is kept out of the data used to train classification. */
  exclude_from_classification_data: boolean;
  /** Name of the classifier that handled the file, for example `zero`. Empty when none did. */
  classifier: string;
  /** A short description of the file. Empty when there is none. */
  description: string;
  /** How sure Alfred is of the document type, from 0 to 1. */
  classification_score: number;
  /** Where the file is in processing. */
  status: FileStatus;
  /** How the file entered Alfred. */
  input_type: FileInputType;
  /** How the file's data points were extracted. */
  extraction_type: FileExtractionType;
  /** Whether the file is an exact copy of a file Alfred already has. */
  is_duplicate: boolean;
  /** Whether the file counts as a duplicate because its data points match another file's. */
  is_data_duplicate: boolean;
  /** Whether a validation rule found that some of its values repeat those of other files. */
  is_duplicate_by_values: boolean;
  /** Id of the file this one duplicates. Left out when it is not a duplicate. */
  duplicate_origin_id?: string;
  /** Id of the document type assigned to the file. Left out until it has one. */
  tag_id?: string;
  /** Whether Alfred split this file into several files. */
  is_parent: boolean;
  /** Id of the file this one was split from. Left out when it was not split from another. */
  parent_id?: string;
  /** The part the file plays in a group of pages. */
  group_role: FileGroupRole;
  /** Id of the page group the file belongs to. Left out when grouping did not run for it. */
  group_id?: string;
  /**
   * Whether the file is classified and extracted in its own right. It is false
   * for a file that was split and for a page of a grouped document.
   */
  is_processing_unit: boolean;
  /**
   * Whether an automated result exists and can be read. A person's review may
   * still be pending.
   */
  is_result_ready: boolean;
  /** Id of the session the file was uploaded into. Left out when it was not uploaded into one. */
  deferred_session_id?: string;
  /** Name of the document type assigned to the file. Empty until it has one. */
  tag_name: string;
  /** Id of the workspace that owns the file. */
  company_id: string;
  /** Size of the file in bytes. */
  file_size: number;
  /** Id of the document type the classifier proposed. Left out when it proposed none. */
  proposed_tag_id?: string;
  /** Variance recorded for the proposed document type when the file was classified. */
  proposed_tag_variance: number;
  /** Whether the classification score was above the standard deviation. */
  classification_score_above_deviation: boolean;
  /** Id of the document type that was confirmed for the file. Left out until one is. */
  confirmed_tag_id?: string;
  /** Who confirmed the document type. Empty when nobody did. */
  confirmed_by: string;
  /** Whether a person chose the document type. */
  manual_classification: boolean;
  /**
   * The metadata the caller attached, exactly as it was sent (an object, an
   * array or text), or null when there is none. The type is `unknown` because
   * the content belongs to the caller.
   */
  metadata: unknown;
  /**
   * The file's metadata merged with its job's metadata, as JSON text. Empty
   * when there is none. Parse it with `JSON.parse`.
   */
  effective_metadata: string;
  /** Position of the file in its job's processing order. */
  job_order_index: number;
  /** Number of pages. */
  page_count: number;
  /** For a page split out of a larger document, its page number in that document. */
  page_number: number;
  /** User the file is assigned to for review. Empty when it is not assigned. */
  assigned_to: string;
  /** When the file was assigned (ISO 8601, UTC). Left out when it was not. */
  assignment_date?: string;
  /** When the file was validated (ISO 8601, UTC). Left out when it was not. */
  validation_date?: string;
}

/** Options of `files.getAll`. */
export interface GetAllFilesOptions {
  /** Page to read, counting from 1. Alfred reads anything below 1 as 1. Default 1. */
  page?: number;
  /** Files per page. Default 25. Alfred reads anything below 1 as 25 and caps it at 200. */
  page_size?: number;
}

/** One page of the workspace's files, as `files.getAll` returns it. */
export interface GetAllFilesResult {
  /** The files of this page. */
  result: FileDetails[];
  /** Number of files across all pages. */
  total: number;
  /** True when this page has no files or the workspace has none. */
  is_empty: boolean;
}

/** One event recorded for a file, as `files.getEvents` returns it. */
export interface FileEventLog {
  /** Id of the event record. */
  id: string;
  /** When the event was recorded (ISO 8601, UTC). */
  creation_date: string;
  /** When the record last changed (ISO 8601, UTC). */
  update_date: string;
  /** Id of the file the event belongs to. */
  file_id: string;
  /** Name of the event, for example `alfred_event_file_status_update`. Empty when unknown. */
  event_name: string;
  /** The event's content as JSON text. Empty when there is none. */
  event_envelope: string;
  /** Whether the event was sent to Alfred's event broker. */
  sent_to_event_broker: boolean;
  /** Whether the event was sent to the workspace's webhook. */
  sent_to_web_hook: boolean;
}

/** One text version of a file, as `files.getVersions` returns it. */
export interface FileVersion {
  /** Id of the version. */
  id: string;
  /** When the version last changed (ISO 8601, UTC). */
  update_date: string;
  /** When the version was created (ISO 8601, UTC). */
  creation_date: string;
  /** Id of the processing attempt the version belongs to. */
  file_log_id: string;
  /** The text Alfred read from the file. Empty when there is none. */
  content: string;
  /** Degrees (0 to 359, clockwise) the document must be turned to read upright. */
  rotate: number;
  /** Orientation of the document after the rotation, as a number Alfred defines. */
  orientation: number;
}

/**
 * Options of `files.share`. Unless `does_not_expire` is true, `length` is
 * required: Alfred refuses the request without it.
 */
export interface ShareFileOptions {
  /** When true the link never expires and `length` is not read. Default false. */
  does_not_expire?: boolean;
  /** How long the link works, in seconds (at least 60). Required unless `does_not_expire` is true. */
  length?: number;
  /** When true the link follows later versions of the file. Default true. */
  always_use_last_version?: boolean;
  /** When true Alfred shortens the link. If shortening fails the full link is returned. Default true. */
  short_url?: boolean;
}

/** The answer of `files.share`. */
export interface ShareFileResult {
  /** Id of the file that was shared. */
  file_id: string;
  /** The public download link. */
  share_url: string;
}

/** The answer of `files.changeType`. */
export interface ChangeFileTypeResult {
  /** Id of the file. */
  id: string;
  /** Id of the document type the file now has. */
  tag_id: string;
}

/** Options of `files.reextract`. */
export interface ReextractFileOptions {
  /** When true the result is held for a person's review. Default false. */
  request_review?: boolean;
}

/** The answer of `files.reextract`. */
export interface ReextractFileResult {
  /** Id of the file. */
  id: string;
  /** Whether the result will be held for a person's review. */
  request_review: boolean;
}

/** Options of `files.reprocess`. */
export interface ReprocessFileOptions {
  /** When true the classification cache is skipped for this run. Default false. */
  skip_cache?: boolean;
  /** When true the result is held for a person's review. Default false. */
  request_review?: boolean;
}

/** The answer of `files.reprocess`. */
export interface ReprocessFileResult {
  /** Id of the file. */
  id: string;
  /** Whether the classification cache is skipped for this run. */
  skip_cache: boolean;
  /** Whether the result will be held for a person's review. */
  request_review: boolean;
}

/** A local file to upload. */
export interface UploadFileContent {
  /** The content of the file. */
  buffer: Buffer;
  /** Name to store the file under. Alfred adds an extension from the type when the name has none. */
  original_name: string;
  /** MIME type of the file, for example `application/pdf`. */
  mimetype: string;
}

/** What `files.uploadFile` takes: one local file for a session. */
export interface UploadFilePayload {
  /** The file. */
  file: UploadFileContent;
  /** Id of the open session the file goes into (see `sessions.create`). */
  session_id: string;
  /**
   * Your own data for this file. It is sent as JSON text and given back, as it
   * was sent, in the file's `metadata`. Its keys are never changed.
   */
  metadata?: unknown;
  /** How the file came to Alfred. Alfred uses `api` when it is left out. */
  channel?: string;
}

/** The answer of `files.uploadFile`. */
export interface UploadFileResult {
  /** Id of the stored file. */
  file_id: string;
}

/** What `files.upload` takes: files Alfred fetches itself, from URLs or a connected source. */
export interface FileUploadPayload {
  /** URL of one remote file. */
  url?: string;
  /** URLs of several remote files (at most 100). */
  urls?: string[];
  /** Name of a remote source connected to the workspace. Needs `container` and a file name. */
  source?: string;
  /** Container (bucket) of the remote source where the file is. */
  container?: string;
  /** Name of one file inside the container. */
  file_name?: string;
  /** Names of several files inside the container (at most 100). */
  file_names?: string[];
  /** Merge all the remote files, which must be images, into one PDF. */
  merge?: boolean;
  /** Split the file into its parts. */
  decompose?: boolean;
  /** Page rotation in degrees. Alfred reads it only with `decompose`. */
  page_rotation?: number;
  /**
   * Your own data: one object, or one object per file. It is sent exactly as
   * written and its keys are never changed.
   */
  metadata?: object;
  /** Apply the single `metadata` object to every file. */
  propagate_metadata?: boolean;
  /** Virtual folder for the parts of split files. Alfred reads it only with `decompose`. */
  parent_file_prefix?: string;
  /** How the files came to Alfred, for example `api`. */
  channel?: string;
  /** Your own identifier for the job (at most 512 characters). */
  correlation_id?: string;
  /** Password for protected files (at most 256 bytes in UTF-8). */
  password?: string;
  /** Processing priority of the job. */
  priority?: JobInputPriority;
}

/** The answer of `files.upload`: the job Alfred created. */
export interface FileUploadResult {
  /** Id of the new job. */
  job_id: string;
  /** The correlation id you sent. Empty when you sent none. */
  correlation_id: string;
  /** Advice about the request. Left out when there is none. */
  warnings?: string[];
}

/** A downloaded file, as `files.download` builds it from the response. */
export interface DownloadResult {
  /** The content of the file. */
  buffer: Buffer;
  /**
   * The file name from the response's `Content-Disposition` header, cleaned to
   * a bare name (no folders, no control characters). Empty when there is none.
   */
  original_name: string;
  /** The response's `Content-Type`, or `application/octet-stream` when it has none. */
  mimetype: string;
}
