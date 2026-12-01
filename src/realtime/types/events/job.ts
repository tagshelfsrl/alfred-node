import { CompanyInfo, Timestamps, EventProperties, Correlation } from "./base";
import { AlfredEvent, JobStage } from "../../../enums";
import { Extensible } from "../../../interfaces";

/** Fields every job event carries. */
type JobBase = EventProperties &
  CompanyInfo &
  Timestamps &
  Correlation & {
    /** Id of the job the event is about. */
    job_id: string;
  };

/** Fields of the job create and exceeded-retries events. */
type JobDetails = {
  /** Name of the user who submitted the job. Missing or `null` when there is none. */
  user_name?: string | null;
  /** Whether the job's files are merged into one document. */
  merge: boolean;
  /** The job's metadata as JSON text. Missing or `null` when the job has none. */
  metadata?: string | null;
  /** Number of files in the job. */
  file_count: number;
  /** The URLs the job reads its files from. Empty when it has none. */
  file_urls: string[];
};

/** Fields of the events that report how often a job was retried. */
type JobRetries = {
  /** How many times the job has been retried. */
  retries: number;
  /** Whether the job used up all its retries. */
  exceeded_retries: boolean;
  /** The errors recorded on the job. Empty when there are none. */
  error_messages?: string[];
};

// Job events

/** A job started. */
export type JobStartEvent = JobBase & {
  /** Always `alfred_event_job_start`. */
  event_name: AlfredEvent.JobStart;
};

/** A job finished. */
export type JobFinishedEvent = JobBase & {
  /** Always `alfred_event_job_finished`. */
  event_name: AlfredEvent.JobFinished;
};

/** A job was created, or a draft job was submitted. */
export type JobCreateEvent = JobBase &
  JobDetails & {
    /** Always `alfred_event_job_create`. */
    event_name: AlfredEvent.JobCreate;
  };

/** A job moved to another stage. */
export type JobStageUpdateEvent = JobBase & {
  /** Always `alfred_event_job_stage_update`. */
  event_name: AlfredEvent.JobStageUpdate;
  /** The stage the job moved to. */
  stage: Extensible<JobStage>;
};

/**
 * A job that used up its retries. Alfred before 1.131.0 sends it with the
 * `event_name` `alfred_event_job_retry`; from 1.131.0 it is
 * `alfred_event_job_exceeded_retries`. The SDK delivers both to subscribers of
 * {@link AlfredEvent.JobExceededRetries} and leaves `event_name` as sent.
 */
export type JobExceededRetriesEvent = JobBase &
  JobDetails &
  JobRetries & {
    /** The name Alfred used: the new one, or the one before 1.131.0. */
    event_name: AlfredEvent.JobExceededRetries | AlfredEvent.JobRetry;
  };

/** A job failed. */
export type JobFailedEvent = JobBase &
  JobRetries & {
    /** Always `alfred_event_job_failed`. */
    event_name: AlfredEvent.JobFailed;
  };

/** A job was found invalid. */
export type JobInvalidEvent = JobBase &
  JobRetries & {
    /** Always `alfred_event_job_invalid`. */
    event_name: AlfredEvent.JobInvalid;
    /** Whether one of the job's input URLs could not be read. */
    has_broken_input_sources: boolean;
  };

/** A job was canceled. */
export type JobCancelledEvent = JobBase & {
  /** Always `alfred_event_job_cancelled` (two "l"). */
  event_name: AlfredEvent.JobCancelled;
  /** Why the job was canceled. Missing or `null` when no reason was recorded. */
  cancellation_reason?: string | null;
  /** The errors recorded on the job. Empty when there are none. */
  error_messages?: string[];
};

/** A job expired. */
export type JobExpiredEvent = JobBase & {
  /** Always `alfred_event_job_expired`. */
  event_name: AlfredEvent.JobExpired;
  /** The stage the job was in when it expired. */
  previous_stage: Extensible<JobStage>;
  /** When the job's current attempt started, ISO 8601 UTC text. */
  attempt_started_at: string;
  /** The number of days after which a job of this account expires. */
  expiration_days: number;
};

/**
 * @deprecated Alfred does not send this event from 1.131.0. Before that
 * version it was sent only for a job that used up its retries; see
 * {@link JobExceededRetriesEvent}.
 */
export type JobRetryEvent = JobBase &
  JobDetails &
  JobRetries & {
    /** Always `alfred_event_job_retry`. */
    event_name: AlfredEvent.JobRetry;
  };

/** Any event of the `job_event` stream. */
export type JobEventType =
  | JobStartEvent
  | JobFinishedEvent
  | JobCreateEvent
  | JobStageUpdateEvent
  | JobExceededRetriesEvent
  | JobFailedEvent
  | JobInvalidEvent
  | JobCancelledEvent
  | JobExpiredEvent
  | JobRetryEvent;

/** Any event of the `job_event` stream. */
export type JobEvent = JobEventType;
