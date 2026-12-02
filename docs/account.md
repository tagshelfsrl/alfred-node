# Account

The account methods tell you who your credentials belong to, whether Alfred is healthy, where Alfred posts your events, and what settings your workspace has. They live on `client.accounts`.

| Method | Calls | Needs credentials on the API side |
| --- | --- | --- |
| [`whoAmI()`](#whoami) | `GET api/tagshelf/who-am-i` | yes |
| [`ping()`](#ping) | `GET api/tagshelf/ping` | yes |
| [`status()`](#status) | `GET api/tagshelf/status` | no |
| [`registerWebhook(url)`](#registerwebhook) | `POST api/account/webhook` | yes |
| [`cloudInfo()`](#cloudinfo) | `GET api/company/cloudinfo` | yes |

Every answer is returned exactly as Alfred sends it, with Alfred's own snake_case names. The library does not rename or copy fields.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

## Checking credentials and identity

### `whoAmI`

`client.accounts.whoAmI()` tells you who Alfred thinks you are. It takes no parameters.

Returned fields. Alfred always sends every field except where noted. A field that does not apply to the caller is sent as an empty string or as an all-zero id, never left out.

| Field | Type | Meaning |
| --- | --- | --- |
| `request_origin_ip_address` | string | The address (IP and port) your request came from, as Alfred saw it. Empty if Alfred could not tell. |
| `authentication_type` | `AuthenticationType` | How you signed in: `ApiKey`, `Bearer` or `HMAC`. The value is sent as written here, not in snake_case. The member `AuthenticationType.Hmac` has the value `HMAC`. |
| `app_id` | string | The API key's application id. All zeros unless you used an API key. |
| `app_name` | string | The API key's application name. Empty unless you used an API key. |
| `user_id` | string | The signed-in person's id. All zeros for an API key. |
| `user_name` | string | The person's login name. Empty for an API key. |
| `name` | string | The person's first name. Empty for an API key. |
| `last_name` | string | The person's last name. Empty for an API key. |
| `status` | `AccountStatus` | `active`, `suspended` or `purged`. An API key reports `active`. |
| `roles` | string[] | The roles you hold, for example `Account Admin` or `Application`. |
| `company_id` | string | The id of your workspace. |
| `company_name` | string | The name of your workspace. |

Compare with the `AuthenticationType` and `AccountStatus` enums (`AuthenticationType.ApiKey` is `ApiKey`, `AccountStatus.Active` is `active`); every member is listed in [enums.md](enums.md).

```ts
import { AuthenticationType } from "@tagshelf/alfred";

const me = await client.accounts.whoAmI();

console.log(me.company_name, me.authentication_type);
if (me.authentication_type === AuthenticationType.ApiKey) console.log(me.app_name);
```

```json
{
  "request_origin_ip_address": "203.0.113.7:59385",
  "authentication_type": "ApiKey",
  "app_id": "22a7a11b-0000-0000-0000-000000000000",
  "app_name": "My integration",
  "user_id": "00000000-0000-0000-0000-000000000000",
  "user_name": "",
  "name": "",
  "last_name": "",
  "status": "active",
  "roles": ["Account Admin", "Application"],
  "company_id": "fb9268c7-0000-0000-0000-000000000000",
  "company_name": "ACME"
}
```

Errors: `AuthenticationError` (401) when the credentials are missing or not accepted. `PermissionError` (403) when the workspace is not active.

Changed in version 2: the answer no longer has a hidden `data` property. Version 1 added it, not listed by `Object.keys` or `JSON.stringify`, for code written against an even older version that read `result.data`. Use the result itself. Field names are Alfred's: `companyId` is now `company_id`, `appName` is `app_name`, and so on. `app_id`, `app_name` and `user_id` are now required fields (they were optional in version 1) because Alfred always sends them.

### `ping`

`client.accounts.ping()` confirms that your credentials work. It takes no parameters.

| Field | Type | Meaning |
| --- | --- | --- |
| `pong` | string | Your name as Alfred knows it: the application's name for an API key, the login name for a person. |

```ts
const { pong } = await client.accounts.ping();
console.log(`Signed in as ${pong}`);
```

Errors: `AuthenticationError` (401) when the credentials are not accepted. Use `ping` as a cheap "is my key live" check; use [`whoAmI`](#whoami) when you also need the workspace.

## Health

### `status`

`client.accounts.status()` reads the version of the API and the health of its database. It takes no parameters. Alfred answers it without credentials. The client still sends yours, which does no harm.

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `api_version` | string | yes | The API's version, four numbers separated by dots, for example `1.131.0.0`. |
| `db_status` | `DatabaseStatus` | yes | `online`: the database answers promptly. `degraded`: it answers slowly, or Azure reports it under strain. `offline`: the API cannot reach it. |
| `db_reasons` | string[] | no | Why the database is not `online`. Alfred sends it to platform administrators only, so a workspace caller never receives it. |

Compare with the `DatabaseStatus` enum (`DatabaseStatus.Online` is `online`); every member is listed in [enums.md](enums.md).

```ts
import { DatabaseStatus } from "@tagshelf/alfred";

const health = await client.accounts.status();
if (health.db_status !== DatabaseStatus.Online) {
  console.warn(`Alfred ${health.api_version} reports ${health.db_status}`);
}
```

## Registering a webhook

### `registerWebhook`

`client.accounts.registerWebhook(url)` sets the URL Alfred posts your workspace's events to. Alfred checks that the URL answers a challenge before it saves it. To receive the events, see [webhooks](webhooks.md).

| Parameter | Type | Meaning |
| --- | --- | --- |
| `url` | string | The URL to register. It must be an absolute `https` URL of at most 300 characters. Alfred enforces that; the library only requires a non-blank string and throws `Error("url is required.")` otherwise. |

Returned fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | The id of your workspace. It is not an id of the webhook. |

```ts
const { id } = await client.accounts.registerWebhook(
  "https://hooks.example.com/alfred"
);
console.log(`Webhook registered for workspace ${id}`);
```

Who may call it: any API key of the workspace, or a signed-in person (bearer token or HMAC signature) who has the Developer role.

What Alfred does:

1. If your workspace already holds this URL, Alfred answers success at once. Nothing is sent or saved, so you can retry a registration safely. If another workspace holds it, Alfred refuses.
2. Otherwise Alfred posts this JSON to the URL:

   ```json
   { "token": "...", "challenge": "...", "type": "url_verification" }
   ```

3. Your endpoint must answer within 15 seconds with an HTTP 2xx status that echoes the challenge. Either answer JSON, `{ "challenge": "..." }` with a JSON content type, or answer `text/plain` with a body that holds only the challenge. A 2xx answer with no content type, or with another body, fails the check. Alfred may repeat the request if it fails.
4. If the check passes, the URL replaces your workspace's earlier one. If any step fails, nothing is saved.

A saved URL shows as `web_hook_url` in [`cloudInfo`](#cloudinfo) for platform administrators straight away, and reaches the workers within about two seconds.

`registerWebhook` is a `POST`, so the client does not retry it. A call that timed out may or may not have registered the URL. Call it again: registering the same URL twice is safe.

Errors. Every error Alfred answers itself carries `{ "message": "..." }`, and the library puts that text in the error's `message`.

| Status | Error | When |
| --- | --- | --- |
| 202 | none | The URL is saved, or your workspace already held it. |
| 400 | `BadRequestError` | The URL is missing, not an absolute `https` URL, or longer than 300 characters; or it failed the check. In that case the message says what Alfred saw (the endpoint could not be reached, did not answer within 15 seconds, answered a status other than 2xx, or did not echo the challenge) and what the endpoint must answer. |
| 401 | `AuthenticationError` | The credentials are not accepted. |
| 403 | `PermissionError` | A signed-in person without the Developer role. The message says so. |
| 409 | `ConflictError` | Another workspace holds the URL, or your workspace cannot hold one: it has no cloud settings yet, or Alfred could not tell which workspace you belong to. Contact your account manager in the last two cases. |
| 500 | `ServerError` | Alfred could not save the URL, or failed in another way. Nothing in your request is wrong. Try again. |

Changed in Alfred 1.131.0 (the API, not this library): a save that did not take used to answer `204 No Content`, a success status, so a caller could believe a webhook was registered when it was not. It now answers 500. The 409 message no longer repeats the URL, which can carry a token.

The library protects you from the older behaviour: when Alfred answers with success but does not name the workspace, `registerWebhook` throws an `Error` saying the URL was not confirmed as saved, instead of returning as if it had been registered.

New in version 2: this method did not exist in version 1.

## Workspace settings

### `cloudInfo`

`client.accounts.cloudInfo()` reads your workspace's settings. It takes no parameters.

What you get depends on who you are:

- An API key, or a person who is not a platform administrator, gets an object with the fields listed below. When the workspace has no settings, the object can be empty.
- A platform administrator gets `null` when the workspace has no settings. Otherwise they get all settings except the storage account key. Additional settings are typed as `unknown`.

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `company_id` | string | no | The id of your workspace. Left out when the workspace has no settings. |
| `metadata_templates` | string | no | The workspace's metadata templates as a JSON string that holds an array. It is empty when there are none. Alfred does not decode it: call `JSON.parse` yourself. |

```ts
const info = await client.accounts.cloudInfo();

const templates: unknown[] = info?.metadata_templates
  ? JSON.parse(info.metadata_templates)
  : [];
console.log(`${templates.length} metadata templates`);
```

Errors: `AuthenticationError` (401) when the credentials are not accepted.

## Errors

All five methods throw the errors described in [errors](errors.md). The ones you should expect are listed under each method above. `registerWebhook` also throws a plain `Error` before any request when `url` is blank.

## Changed in version 2

- `whoAmI()` result: camelCase names became Alfred's snake_case names (`companyId` to `company_id`, `companyName` to `company_name`, `appName` to `app_name`, `userId` to `user_id`, `userName` to `user_name`, `lastName` to `last_name`, `authenticationType` to `authentication_type`, `requestOriginIpAddress` to `request_origin_ip_address`).
- `whoAmI()` result: the hidden, deprecated `data` property is gone.
- `whoAmI()` result: `app_id`, `app_name` and `user_id` are always present (all-zero ids and empty strings when they do not apply).
- `ping()`, `status()`, `registerWebhook()` and `cloudInfo()` are new.
- `authentication_type`, `status` and `db_status` are the enums `AuthenticationType`, `AccountStatus` and `DatabaseStatus`. Plain text still compiles.

## See also

- [Webhooks](webhooks.md): receive the events Alfred posts to your URL
- [Authentication](authentication.md)
- [Error handling](errors.md)
