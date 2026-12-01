import { Extensible } from "./common";

/** Where a deferred session stands. */
export type SessionStatus = Extensible<"open" | "closed" | "expired">;

/** The answer of `POST api/deferred/create`. */
export interface CreateSessionResult {
  /** Id of the new session. Pass it to `files.uploadFile` and `jobs.create`. */
  session_id: string;
}

/** The answer of `GET api/deferred/detail/{id}`. */
export interface GetSessionResult {
  /** Session id. */
  id: string;
  /** When the session was opened (ISO 8601, UTC). */
  creation_date: string;
  /** When the session last changed (ISO 8601, UTC). */
  update_date: string;
  /** `open` until a job is created from it, then `closed`; `expired` when it was never used. */
  status: SessionStatus;
  /** Who opened the session. Empty for an API key. */
  user_name: string;
  /** Id of the workspace the session belongs to. */
  company_id: string;
  /**
   * Id of the session's job. Alfred reserves the job, as a draft, when the
   * session opens, so the id is normally present from the start. Left out for
   * a session that has no job.
   */
  job_id?: string;
}
