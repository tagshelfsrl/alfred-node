# @tagshelf/alfred documentation

Each page stands on its own: you can land on any of them from a search and use it without reading another. This page lists what each one covers, a suggested reading order, how the areas fit together and the conventions every page follows.

## Pages

| Page | What it covers |
| --- | --- |
| [getting-started.md](getting-started.md) | Install, create a client, and a complete walkthrough: open a session, upload files, create a job, wait for it, read file details and data point values. The same flow for files at URLs, and waiting with events. |
| [authentication.md](authentication.md) | The three ways to authenticate (API key, OAuth with username and password, HMAC), the `ALFRED_API_KEY` environment variable, authenticator codes, which method each part of the library supports, and keeping credentials safe. |
| [configuration.md](configuration.md) | `Configuration.v1` and its overrides, timeouts and retries with their defaults, how redirects and the request origin are checked, and how to use the package from TypeScript and JavaScript. |
| [files.md](files.md) | `client.files`: upload local files into a session or have Alfred fetch URLs, read file details, list, download, share, change a file's document type, re-extract and re-process. |
| [sessions.md](sessions.md) | `client.sessions`: open and inspect sessions, which group several local uploads into one job. |
| [jobs.md](jobs.md) | `client.jobs`: create a job, read its summary or full record, list jobs, cancel, restart, check remote sources, run an operation on several files, correlation ids and waiting for a job. |
| [data-points.md](data-points.md) | `client.dataPoints`: read the values Alfred extracted from a file, with confidence and validation, the confirmed values of a document type, and the definitions of its data points. |
| [document-types.md](document-types.md) | `client.tags`: list, read, create and update document types and their data points. |
| [search.md](search.md) | `client.search`: find documents by the text of their data point values, in one document type or in all. |
| [sources.md](sources.md) | `client.sources`: save, list and remove the named cloud storage accounts Alfred reads files from. |
| [classification.md](classification.md) | `client.classifications`: standalone classification of a text or a file against classes you send with the request. |
| [account.md](account.md) | `client.accounts`: who your credentials belong to, ping, health status, webhook registration and workspace settings. |
| [realtime.md](realtime.md) | `AlfredRealTimeClient`: subscribe to job and file events instead of polling, the event catalogue, payload fields, reconnection and delivery guarantees. |
| [webhooks.md](webhooks.md) | Receive events at a URL of your own: the types, the registration check and what a delivery looks like. |
| [enums.md](enums.md) | Every enum and its values (job stages, file statuses, session status, event names and the rest), how to compare with them and how they are typed. |
| [errors.md](errors.md) | The error classes, what an error carries, how to handle each case and what is safe to log. |
| [compatibility.md](compatibility.md) | Supported Node and Alfred versions, dependencies, the vulnerability audit, versioning and TypeScript. |
| [migrating-to-v2.md](migrating-to-v2.md) | Everything that changed from version 1, area by area, and the order to migrate in. |

## Suggested reading order

1. [getting-started.md](getting-started.md) for the whole flow in one place.
2. [authentication.md](authentication.md), because every client needs credentials.
3. The pages for the areas you use: [files.md](files.md), [sessions.md](sessions.md), [jobs.md](jobs.md), [data-points.md](data-points.md), then [document-types.md](document-types.md), [search.md](search.md), [sources.md](sources.md) and [classification.md](classification.md) as you need them.
4. [realtime.md](realtime.md) or [webhooks.md](webhooks.md) once you want events instead of polling.
5. [configuration.md](configuration.md) and [errors.md](errors.md) when you move to production: timeouts, retries and failure handling.
6. [migrating-to-v2.md](migrating-to-v2.md) first, if you have code that uses version 1.

## How the areas fit together

Alfred processes documents as jobs. A job groups one or more files. Alfred gives each file a document type, and the data points of that type are the values Alfred extracts from it. The API calls a document type a "tag", so `tag` appears in names such as `client.tags` and `tag_id`.

- Files on your machine go through a session ([sessions.md](sessions.md)). You open a session, upload each file into it ([files.md](files.md)), and create one job from the session ([jobs.md](jobs.md)).
- Files at public URLs, or in cloud storage that you saved as a source ([sources.md](sources.md)), skip the session. `client.files.upload` creates the job directly.
- Once a file is processed, read its details ([files.md](files.md)) and its extracted values ([data-points.md](data-points.md)). The document types that decide which values exist are in [document-types.md](document-types.md), and [search.md](search.md) finds documents by those values.
- Processing is asynchronous. Poll the job ([jobs.md](jobs.md)), listen for events on a socket ([realtime.md](realtime.md)), or have Alfred post them to your URL ([webhooks.md](webhooks.md)).
- Standalone classification ([classification.md](classification.md)) is separate: you send a text or one file with the classes to choose from, and poll for the answer. No document type has to exist.
- Account calls ([account.md](account.md)) check your credentials and register the webhook URL.

## Conventions in these pages

- Every example builds the client the same way:

  ```ts
  import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

  const client = new AlfredClient(Configuration.v1(Environment.Production), {
    apiKey: process.env.ALFRED_API_KEY,
  });
  ```

- Names are the API's names, which are snake_case: `session_id`, `file_sources_count`, `page_size`. Answers, real-time events and request options use them as Alfred sends them, with no conversion, so a field in these pages is spelled the way it appears on the wire and in the Alfred API documentation at <https://docs.tagshelf.dev>. The library's own names are JavaScript names and stay camelCase: methods (`getAll`), classes, positional parameters (`fileId`), error properties (`retryAfter`) and client settings (`maxRetries`). Version 1 turned data into camelCase; [migrating-to-v2.md](migrating-to-v2.md) explains the change.
- Dates are ISO 8601 text in UTC, for example `2026-10-14T13:05:11.12Z`. The library never turns them into `Date` objects. Wrap one in `new Date(text)` where you need a `Date`.
- Ids (files, jobs, sessions, document types) are UUID text. A method that takes an id refuses a blank one, `.` and `..` before it sends anything.
- A field with no value is left out of an answer, except text fields, which arrive as an empty string (`""`). Test text for emptiness and other fields for `undefined`. The tables on each page say which fields are always present.
- A fixed list of values, such as the stages of a job or the statuses of a file, is an enum. Compare with a member (`job.stage === JobStage.Completed`), not with quoted text. The same enums are used by the REST API and by real-time events, and [enums.md](enums.md) lists them all. A list can grow when Alfred adds a value, so these fields also accept any other text. Handle a value you do not recognise, for example with a `default` branch in a `switch`.
- Where version 1 behaved differently in a way you would notice, a "Changed in version 2" note says so.
