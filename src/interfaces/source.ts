/** The cloud providers `sources.create` accepts. */
export type RemoteSourceType = "aws" | "digital_ocean" | "azure";

/** A remote source as `GET api/source/list` returns it. Credentials are never returned. */
export interface RemoteSource {
  /** Id of the source. Not the value `sources.remove` takes: that is `source_name`. */
  id: string;
  /** Name that jobs and uploads use to refer to the source. Empty when it has none. */
  source_name: string;
}

/** What `sources.create` sends. These values are credentials: keep them out of logs. */
export interface CreateRemoteSourceRequest {
  /** Name to give the source, at most 50 characters and unique in the workspace without regard to case. */
  source_name: string;
  /** Cloud provider. */
  type: RemoteSourceType;
  /** Storage account name. Required for `azure`. */
  account_name?: string;
  /** Access key. Required for every type. For `azure` it is the storage account key. */
  access_key?: string;
  /** Secret key. Required for `aws` and `digital_ocean`. Not used for `azure`. */
  secret_key?: string;
  /** Region of the storage. Required for `aws` and `digital_ocean`. Not used for `azure`. */
  region?: string;
}

/** The answer of `POST api/source/create` (HTTP 202). */
export interface CreateRemoteSourceResult {
  /** Id of the new source. */
  id: string;
}
