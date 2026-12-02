import { EventType } from "../config/constants";
import { WebhookRequestType } from "../enums";
import { Choice } from "../interfaces";
import { FileEvent, JobEvent } from "../realtime/types";

/**
 * What Alfred posts to the webhook URL of an account for each event: the event
 * wrapped in an envelope. A real-time (socket) client receives only the
 * `event` part.
 *
 * The delivery carries no signature: see the webhooks guide for what a
 * receiver should do instead.
 * @typeParam T - The type of the `event` payload. Defaults to any job or file
 * event.
 */
export type WebhookDelivery<T = JobEvent | FileEvent> = {
  /** A short random id of the event (12 characters). Use it to spot a duplicate delivery. */
  event_id: string;
  /** The stream the event belongs to. */
  event_type: Choice<EventType.JobEvent | EventType.FileEvent>;
  /**
   * When Alfred wrapped the event, in seconds since 1970-01-01 UTC (a number
   * with a fraction). It is a number here, not text as in the event's dates.
   */
  event_time: number;
  /** The event itself, the same object a real-time client receives. */
  event: T;
  /**
   * The position of the event in the history of its file, increasing. Sent
   * only for events written by Alfred's atomic file status path; missing on
   * every other event. With the file id it orders and de-duplicates events.
   */
  sequence?: number;
};

/**
 * The request Alfred sends to a new webhook URL to check that it belongs to
 * the caller. Answer it with {@link urlVerificationResponse}.
 */
export type WebhookUrlVerification = {
  /** A random token Alfred generated for this check. */
  token: string;
  /** A random text the endpoint must send back. */
  challenge: string;
  /** Always `url_verification`. */
  type: Choice<WebhookRequestType.UrlVerification>;
};

/**
 * Tells whether a request body is the check Alfred sends when a webhook URL
 * is registered.
 * @param body - The parsed JSON body of the request.
 * @returns `true` when the body is an object with `type` equal to
 * `url_verification` and both `challenge` and `token` are strings.
 */
export const isUrlVerification = (
  body: unknown
): body is WebhookUrlVerification =>
  body !== null &&
  typeof body === "object" &&
  (body as Record<string, unknown>).type ===
    WebhookRequestType.UrlVerification &&
  typeof (body as Record<string, unknown>).challenge === "string" &&
  typeof (body as Record<string, unknown>).token === "string";

/**
 * Builds the answer to the registration check: the object to send back as
 * JSON with a 2xx status, within 15 seconds.
 * @param body - A body for which {@link isUrlVerification} is `true`.
 * @returns `{ challenge }`, with the challenge Alfred sent.
 */
export const urlVerificationResponse = (
  body: WebhookUrlVerification
): { challenge: string } => ({ challenge: body.challenge });
