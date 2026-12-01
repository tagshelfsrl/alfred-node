import { Extensible } from "./common";

/** How a caller proved who it is. */
export type AuthenticationType = Extensible<"ApiKey" | "Bearer" | "HMAC">;

/** Whether an account may use Alfred. */
export type AccountStatus = Extensible<"active" | "suspended" | "purged">;

/** The answer of `GET api/tagshelf/who-am-i`. */
export interface WhoAmIResult {
  /** Network address (IP and port) the request came from, as Alfred saw it. Empty when Alfred could not tell. */
  request_origin_ip_address: string;
  /** How the caller signed in. Alfred sends a plain string; the three known values are listed. */
  authentication_type: AuthenticationType;
  /** Id of the API key's application. All zeros when the caller is not an API key. */
  app_id: string;
  /** Name of the API key's application. Empty when the caller is not an API key. */
  app_name: string;
  /** Id of the signed-in person. All zeros when the caller is an API key. */
  user_id: string;
  /** Login name of the signed-in person. Empty for an API key. */
  user_name: string;
  /** First name of the signed-in person. Empty for an API key. */
  name: string;
  /** Last name of the signed-in person. Empty for an API key. */
  last_name: string;
  /** State of the account. An API key reports `active`. */
  status: AccountStatus;
  /** Roles the caller holds, such as `Account Admin` or `Application`. */
  roles: string[];
  /** Id of the workspace the caller belongs to. */
  company_id: string;
  /** Name of the workspace the caller belongs to. */
  company_name: string;
}

/** The answer of `GET api/tagshelf/ping`. */
export interface PingResult {
  /** Name of the caller: the application's name for an API key, the login name for a person. */
  pong: string;
}

/** How well the API's database is working. */
export type DatabaseStatus = Extensible<"online" | "degraded" | "offline">;

/** The answer of `GET api/tagshelf/status`. */
export interface StatusResult {
  /** Version of the API that answered, four numbers separated by dots (for example `1.131.0.0`). */
  api_version: string;
  /** `online` when the database answers promptly, `degraded` when it is slow or under strain, `offline` when the API cannot reach it. */
  db_status: DatabaseStatus;
  /** Why the database is not `online`. Only sent to platform administrators, so a workspace caller never gets it. */
  db_reasons?: string[];
}

/** The answer of `POST api/account/webhook`. */
export interface RegisterWebhookResult {
  /** Id of the workspace the URL was registered for. It is not an id of the webhook. */
  id: string;
}

/**
 * The answer of `GET api/company/cloudinfo`.
 *
 * A workspace caller (an API key or a person who is not a platform
 * administrator) gets `company_id` and `metadata_templates`. A platform
 * administrator gets the whole settings object of the workspace, without the
 * storage account key; those other settings are not described here and are
 * typed as unknown.
 */
export interface CloudInfoResult {
  /** Id of the workspace. Left out when the workspace has no settings. */
  company_id?: string;
  /**
   * The workspace's metadata templates as a JSON string holding an array.
   * Parse it with `JSON.parse` before use. Empty when there are none.
   */
  metadata_templates?: string;
  /** Further settings, sent to platform administrators only. */
  [setting: string]: unknown;
}
