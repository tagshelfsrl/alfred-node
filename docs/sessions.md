# Sessions

A deferred session is a container for files that reach Alfred one at a time but belong to one job. You open a session, upload files into it, then create a job from the session. It is the way to send files from your own machine or server.

The flow, and where each step is documented:

1. Open a session with [`sessions.create`](#create).
2. Upload each file with [`files.uploadFile`](files.md), passing the `session_id`.
3. Create the job with [`jobs.create`](jobs.md), passing the same `session_id`. This closes the session and starts processing.

Files at public URLs or in connected cloud storage do not need a session: [`files.upload`](files.md) creates the job directly.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

## Methods

### `create`

`client.sessions.create()` opens a new session in your workspace. It takes no parameters.

| Field | Type | Meaning |
| --- | --- | --- |
| `session_id` | string | The new session's id. You need it for every upload and for creating the job. |

```ts
const { session_id } = await client.sessions.create();
console.log(session_id);
```

```json
{ "session_id": "0f767925-b464-4ffa-b621-1a0aeacac256" }
```

Notes:

- `create` is a `POST` and the client does not retry it. A call that timed out may have opened a session you never saw. An unused session is harmless: see [A session that is never used](#a-session-that-is-never-used).
- When a session opens, Alfred also reserves the job its files will belong to, as a draft. [`get`](#get) shows that job's id as `job_id`.

Errors: `AuthenticationError` (401) for credentials that are not accepted, `PermissionError` (403) when the workspace is not active, `ServerError` (500) when Alfred could not create the session.

### `get`

`client.sessions.get(sessionId)` returns a session's status and the job its files belong to. Use it to check that a session is still open before you upload more files.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `sessionId` | string | The id returned by `create`. Throws `Error("sessionId is required.")` when blank and `Error("sessionId is not a valid id.")` for `.` or `..`, before any request. |

Returned fields:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | The session id. |
| `creation_date` | string | yes | When the session was opened (ISO 8601, UTC). |
| `update_date` | string | yes | When the session last changed (ISO 8601, UTC). |
| `status` | `SessionStatus` | yes | `open`, `closed` or `expired`. See below. |
| `user_name` | string | yes | Who opened the session. Empty for an API key. |
| `company_id` | string | yes | The id of the workspace the session belongs to. |
| `job_id` | string | no | The id of the session's job. Alfred reserves the job, as a draft, when the session opens, so the id is there from the start. It is left out only for a session that has no job, such as one opened by a much older Alfred. |

```ts
import { SessionStatus } from "@tagshelf/alfred";

const session = await client.sessions.get(
  "0f767925-b464-4ffa-b621-1a0aeacac256"
);

if (session.status !== SessionStatus.Open) {
  throw new Error(`Open a new session: this one is ${session.status}`);
}
console.log(session.job_id ?? "this session has no job");
```

```json
{
  "id": "0f767925-b464-4ffa-b621-1a0aeacac256",
  "creation_date": "2026-10-14T13:05:11.12Z",
  "update_date": "2026-10-14T13:05:11.12Z",
  "status": "open",
  "user_name": "",
  "company_id": "286e2ed0-3626-4faa-a745-8ebf3488fbd7",
  "job_id": "7a1d5c3e-9b2f-4e8a-8c61-3f2b9d0e4a17"
}
```

Errors: `NotFoundError` (404, with no message from Alfred) when no session with that id exists in your workspace. A session of another workspace is reported the same way.

### Status values

Compare with the `SessionStatus` enum (`SessionStatus.Open` is `open`); every member is listed in [enums.md](enums.md).

| `status` | Meaning | What moves a session here |
| --- | --- | --- |
| `open` | You can upload files into it. | `create` opens it as `open`. |
| `closed` | Its job was created. No more uploads. | `jobs.create` with the session's id. Also set by Alfred's cleanup when an old open session turns out to have a job that was already submitted. |
| `expired` | It stayed open too long and was never used. | Alfred's cleanup, once an `open` session is older than its lifetime. |

A session only moves forward: `open` to `closed`, or `open` to `expired`. It never reopens. Uploading into a `closed` or `expired` session is refused, and so is creating a job from one. Open a new session instead.

## From session to job

This example sends two local files as one job.

```ts
import { readFile } from "node:fs/promises";

const { session_id } = await client.sessions.create();

for (const path of ["./invoice-1.pdf", "./invoice-2.pdf"]) {
  await client.files.uploadFile({
    session_id,
    file: {
      buffer: await readFile(path),
      original_name: path.split("/").pop() as string,
      mimetype: "application/pdf",
    },
  });
}

const job = await client.jobs.create({ session_id });
console.log(job.job_id);
```

[files](files.md) documents the upload options (metadata, channel) and [jobs](jobs.md) documents the job options (merge, metadata, correlation id). Alfred refuses to create a job from a session that has no files.

## A session that is never used

Alfred cleans up open sessions on a schedule. By default a session that is still `open` 24 hours after it was opened is expired. The lifetime is a setting of Alfred, so it can differ, and the API does not report it: check `status` before a long upload run.

When Alfred expires a session:

- `status` becomes `expired`.
- The files uploaded into it are moved to the recycle bin, and are not processed.
- Its reserved job stays a draft. It is not cancelled and it does not appear among submitted jobs.

Uploading into an expired session is refused with a 400 whose message tells you to open a new session.

## Errors

See [errors](errors.md). The ones to expect are listed under each method. Uploads and job creation have their own errors, documented on [files](files.md) and [jobs](jobs.md).

## Changed in version 2

- `session_id` replaces `sessionId` in the answer of `create` and in the options of `files.uploadFile` and `jobs.create`. The method `get(sessionId)` keeps its camelCase parameter name, because it is a JavaScript parameter.
- The answer of `get` uses Alfred's names: `creationDate` is now `creation_date`, `updateDate` is `update_date`, `userName` is `user_name`, `companyId` is `company_id` and `jobId` is `job_id`.
- `jobId` is `job_id`, and its type changed from `string | null` to an optional `string`. Alfred never sends `null` for it: a session normally has its job's id from the moment it opens, and a session without a job has no `job_id` key at all. Test with `session.job_id === undefined`, or use `??`.
- `status` is typed with the `SessionStatus` enum (`open`, `closed`, `expired`) instead of a plain string. The field also accepts any other text, and plain text such as `"open"` still compiles.

## See also

- [Files](files.md): `uploadFile` adds files to a session
- [Jobs](jobs.md): `jobs.create` turns a session into a job
- [Getting started](getting-started.md)
- [Error handling](errors.md)
