# Files

A file is a document that Alfred processes. Alfred gives it a document type, extracts its data points, and moves its status from `uploaded` to `finished`, or to a failure. `client.files` sends files to Alfred, reads their details, downloads the originals and runs a few actions on them.

Answers use the names Alfred uses (`file_name`, `session_id`). The SDK does not rename them. The same names are used for the options you pass in. See [Changed in version 2](#changed-in-version-2-summary) for the old spellings that still work.

A "tag" in Alfred is what the product calls a document type. This page says "document type" and keeps `tag` in names such as `tag_id`.

## The two ways to send files

| Your files are... | Method | What happens |
| --- | --- | --- |
| At public URLs, or in cloud storage you connected to Alfred | [`upload`](#upload) | Alfred fetches the files and creates a job straight away. |
| On your machine or server | [`uploadFile`](#uploadfile) with a [session](sessions.md) | You open a session, upload each file into it, then create one job from the session with [`jobs.create`](jobs.md). |

Use `upload` when Alfred can reach the files. Use `uploadFile` when it cannot, or when you want several local files in one job.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

## Methods

| Method | What it does |
| --- | --- |
| [`get(fileId)`](#get) | Reads the details of one file. |
| [`getAll(options?)`](#getall) | Lists the workspace's files, one page at a time. |
| [`download(fileId)`](#download) | Downloads the original file. |
| [`upload(payload)`](#upload) | Has Alfred fetch files from URLs or a connected source. |
| [`uploadFile(payload)`](#uploadfile) | Uploads one local file into a session. |
| [`getEvents(fileId)`](#getevents) | Lists the events recorded for a file. |
| [`getVersions(fileId)`](#getversions) | Lists the text Alfred read from a file. |
| [`share(fileId, options?)`](#share) | Creates a public download link. |
| [`changeType(fileId, tagId)`](#changetype) | Gives a file another document type. |
| [`reextract(fileId, options?)`](#reextract) | Runs extraction on a file again. |
| [`reprocess(fileId, options?)`](#reprocess) | Sends a file back through the whole pipeline. |

Every method that takes a `fileId` throws a plain `Error` before sending anything when the id is blank, `.` or `..`. The id is encoded for the URL, so characters such as `/`, `?` and `#` cannot change which endpoint is called.

Errors from Alfred are subclasses of `HTTPError` (`NotFoundError`, `ConflictError`, ...). See [errors](errors.md).

### `get`

`client.files.get(fileId)` returns the details of one file: its status, its document type and how sure Alfred is of it, its size and page count, and the metadata you attached.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file, as returned by `uploadFile` or found through its job. |

Returns a `FileDetails`. The fields are listed in [File details](#file-details). Text fields without a value are `""`. Ids and dates without a value are left out.

Changed in version 2: the fields keep Alfred's names (`file_name`, `is_result_ready`), not the camelCase names of version 1. The keys inside `metadata` are no longer rewritten: `{ "invoice_id": 1 }` comes back as `{ "invoice_id": 1 }`, where version 1 returned `{ invoiceId: 1 }`.

```ts
const file = await client.files.get("559167cb-4c76-4e28-bf15-34cbf614119c");

console.log(file.status, file.tag_name, file.classification_score);
```

Errors:

- `NotFoundError` (404, no body): the file does not exist, or belongs to another workspace.
- `ConflictError` (409, no body): the file exists but is in a state that cannot be read yet. Try again after a few seconds.

#### When a file's result is ready

`is_result_ready` is `true` when an automated result exists that you can read with [`dataPoints.getValues`](data-points.md). A person's review may still be pending, so the values can change. A file with `is_processing_unit: false` never becomes ready: it is an original that Alfred split (read its parts instead) or a page of a grouped document (its extraction belongs to the `virtual` file of its group).

### `getAll`

`client.files.getAll(options?)` lists the files of the workspace, one page at a time.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `page` | `number` | `1` | Page to read, counting from 1. Alfred reads anything below 1 as 1. |
| `page_size` | `number` | `25` | Files per page. Alfred reads anything below 1 as 25 and caps it at 200. |

Alfred's query string calls these `currentPage` and `pageSize`. The SDK sends those names for you.

Returns a `GetAllFilesResult`:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `result` | `FileDetails[]` | yes | The files of this page, in the shape described in [File details](#file-details). |
| `total` | number | yes | Number of files across all pages. |
| `is_empty` | boolean | yes | `true` when this page has no files, or the workspace has none. |

An API key lists every file of its workspace. A signed-in person sees only the files whose document type the person may see. A caller that has no workspace gets an empty page, not an error.

```ts
import { FileStatus } from "@tagshelf/alfred";

let page = 1;
for (;;) {
  const { result, total } = await client.files.getAll({ page, page_size: 100 });
  for (const file of result) {
    if (file.status === FileStatus.ConfirmationRequired) console.log(file.id, "is waiting for review");
  }
  if (page * 100 >= total) break;
  page += 1;
}
```

Errors: besides the common ones in [errors](errors.md), none that a caller needs to handle.

### `download`

`client.files.download(fileId)` downloads the original file.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |

Returns an object that the SDK builds from the response:

| Field | Type | Meaning |
| --- | --- | --- |
| `buffer` | `Buffer` | The whole file, in memory. |
| `original_name` | string | The file name from the response's `Content-Disposition` header. `""` when there is none. |
| `mimetype` | string | The response's `Content-Type`, or `application/octet-stream` when it has none. |

```ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

const { buffer, original_name } = await client.files.download(
  "559167cb-4c76-4e28-bf15-34cbf614119c"
);

await writeFile(join("downloads", original_name || "download.bin"), buffer);
```

Notes:

- The name is cleaned to a bare file name. Folders (both kinds of slash), control characters, and the names `.` and `..` are removed, so it cannot point outside the folder you choose. You still choose the folder.
- Alfred writes the name into the `Content-Disposition` header as .NET produces it. A name with characters outside ASCII can arrive as an RFC 2047 encoded word, for example `"=?utf-8?B?...?="`. The SDK decodes the B and Q forms in UTF-8 and in the other character sets Node knows. A value that is not made only of encoded words is left as it is.
- The file is read fully into memory. There is no streaming.
- Downloads have no timeout by default. See [configuration](configuration.md).

Changed in version 2: the result has `original_name`, not `originalName`, and a name written as encoded words is decoded.

Errors: `NotFoundError` (404) when the file does not exist or belongs to another workspace.

### `upload`

`client.files.upload(payload)` asks Alfred to fetch one or more files from public URLs or from connected cloud storage, and to process them as a new job. Nothing is sent from your machine.

A request must name exactly one kind of source: `url`, or `urls`, or `source` with `container` and `file_name` or `file_names`.

| Option | Type | Meaning |
| --- | --- | --- |
| `url` | `string` | URL of one file (http or https). |
| `urls` | `string[]` | URLs of several files, at most 100. |
| `source` | `string` | Name of a remote source connected to the workspace. Needs `container` and a file name. List them with [`sources.getAll`](sources.md). |
| `container` | `string` | Container (bucket) of the source where the file is. |
| `file_name`, `file_names` | `string`, `string[]` | With `source`: the name of one file, or of up to 100 files, inside the container. |
| `merge` | `boolean` | Merge all the files into one PDF. The files must be images. Not allowed with `decompose` or with a single `url`. |
| `decompose` | `boolean` | Split the file into its parts. |
| `page_rotation` | `number` | Page rotation in degrees. Alfred reads it only with `decompose`. |
| `metadata` | `object` | Your own data: one object, or one object per file in the order of the files. Sent exactly as written. |
| `propagate_metadata` | `boolean` | Apply the single `metadata` object to every file. |
| `parent_file_prefix` | `string` | Virtual folder for the parts of split files. Alfred reads it only with `decompose`. |
| `channel` | `string` | How the files came to Alfred, for example `api`. |
| `correlation_id` | `string` | Your own identifier for the job, at most 512 characters. |
| `password` | `string` | Password for protected files. See [Password-protected files](#password-protected-files). |
| `priority` | `JobPriority` (`"low"`, `"normal"`, `"high"` or `"urgent"`) | Processing priority of the job. |

`upload` does not accept `session_id`: Alfred refuses a remote upload that names a session. Names the SDK does not know are sent as you wrote them. Alfred ignores a name it does not read.

Returns a `FileUploadResult`. Alfred answers 202 with:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `job_id` | string | yes | Id of the new job. Follow it with [`jobs.get`](jobs.md). |
| `correlation_id` | string | yes | The correlation id you sent, or `""`. |
| `warnings` | `string[]` | no | Advice about the request, for example that the workspace has no document types so classification will be skipped. Left out when there is none. |

```ts
const result = await client.files.upload({
  urls: [
    "https://files.example.com/invoices/invoice-1042.pdf",
    "https://files.example.com/invoices/invoice-1043.pdf",
  ],
  metadata: [{ customer: "ACME" }, { customer: "Globex" }],
});

console.log(result.job_id);
```

Things to know:

- The answer has a `job_id`, not a `file_id`. To find the files of the job, use [`jobs.get`](jobs.md).
- Your `metadata` keys reach Alfred exactly as you wrote them.
- Changed in version 2: the options and the answer use Alfred's names. The camelCase spellings of version 1 (`fileName`, `fileNames`, `filename`, `filenames`, `pageRotation`, `propagateMetadata`, `parentFilePrefix`, `correlationId`) still work, print a deprecation warning once, and stop working in version 3. The answer is `{ job_id, correlation_id, warnings }`, not `{ jobId, correlationId, warnings }`. If you give both spellings of one option, the version 2 name wins.
- `upload` is a POST and is not retried. If it times out, check the job list before you send it again, or you may create the job twice.

Errors:

- `BadRequestError` (400) with a message: no source, more than one kind of source, a file type your workspace does not accept, a metadata count that does not match the number of files, a refused password (below), or any other refusal of the request. Alfred sometimes sends only the generic sentence "The request cannot be fulfilled due to bad syntax or bad data." when the body has no source at all.
- `ServerError` (500): Alfred could not create a job.

#### Password-protected files

Alfred accepts a password for protected PDFs, zips (ZipCrypto or AES) and Office files (docx, xlsx, pptx). Add `password` to the `upload` options.

```ts
const result = await client.files.upload({
  urls: ["https://files.example.com/statements/statement.pdf"],
  password: "the file's password",
});
```

- The password applies to every file of the request and to anything inside them, such as the entries of a protected zip.
- It can be at most 256 bytes in UTF-8, and Alfred uses it exactly as sent. Leave the option out to send no password.
- Alfred reads the password only from the body. The SDK always sends it there.
- A protected file sent without a password, or with the wrong one, ends with the status `password_required`.
- The feature is switched on per environment, and not every account can use it. Where it is off, or for an account where it is not supported, Alfred refuses the request with a `BadRequestError` whose message says so. It never accepts the request and silently ignores the password. Other 400 messages cover a password that is not a string, is empty or is too long, and a job that already holds the most passwords it can keep (10).
- Inbound email and Drive or bucket sources cannot carry a password. Their protected files also end as `password_required`.
- For local files uploaded with `uploadFile`, send the password when the session becomes a job, with `password` in [`jobs.create`](jobs.md). `uploadFile` has no password option.

### `uploadFile`

`client.files.uploadFile(payload)` uploads one local file into a [session](sessions.md). The file is not processed until you create a job from the session with [`jobs.create`](jobs.md).

| Field | Type | Meaning |
| --- | --- | --- |
| `session_id` | `string` | Required. Id of an open session. Create one with [`sessions.create`](sessions.md). |
| `file.buffer` | `Buffer` | The content of the file. |
| `file.original_name` | `string` | The name to store the file under. Alfred removes special characters. When the name has no extension, Alfred adds one from the type. |
| `file.mimetype` | `string` | The file's MIME type, for example `application/pdf`. It must be well formed (`type/subtype`, optional parameters), or the call throws before sending. When it is left out, the multipart library picks a type from the file name. |
| `metadata` | `unknown` | Your own data for this file. The SDK sends it as JSON text, with its keys unchanged, and Alfred gives it back as it was sent in the file's `metadata`. Left out when it is empty. |
| `channel` | `string` | How the file came to Alfred. Alfred uses `api` when it is left out. |

Returns an `UploadFileResult`:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `file_id` | string | yes | Id of the stored file. Keep it: you pass it to `get`, `download` and [`dataPoints.getValues`](data-points.md). |

```ts
import { readFile } from "node:fs/promises";

const { session_id } = await client.sessions.create();

const { file_id } = await client.files.uploadFile({
  session_id,
  file: {
    buffer: await readFile("invoice-1042.pdf"),
    original_name: "invoice-1042.pdf",
    mimetype: "application/pdf",
  },
  metadata: { customer: "ACME" },
});

console.log(file_id);
```

The SDK escapes the file name and checks the MIME type, so neither can add fields or headers to the request.

Changed in version 2: the input is `session_id` and `file.original_name`, and the answer is `{ file_id }`. The version 1 spellings `sessionId` and `file.originalName` still work and print a deprecation warning once each. They stop working in version 3. The answer was `{ fileId }`.

#### Is `session_id` required?

Yes, and the SDK refuses a call without one (`Error: session_id is required.`) before sending anything. Alfred's code reads `session_id` as optional and does not refuse a request without it at the door. But the file's record needs a job, and only a session gives it one. Reading the code, a request without a session stores the file's content and then fails when the record is written, and Alfred answers with the generic 400 sentence. This has not been run against a real Alfred, so treat it as expected behaviour and not as a promise.

#### Size and timeout

Alfred refuses a request of more than 250 MB, and a file larger than your workspace's "largest file accepted" setting, with `PayloadTooLargeError` (413). Its `maxBytes` property holds the limit. The SDK does not check the size before sending, so the whole file is transferred before you learn it was refused. Uploads have no timeout by default. See [configuration](configuration.md).

`uploadFile` is a POST and is not retried. If it times out, the file may or may not have arrived: read the session before you upload it again.

Errors:

- `Error`, before any request: `session_id` is missing, or `file.mimetype` is not a valid MIME type.
- `BadRequestError` (400): the session is unknown or belongs to another workspace ("Session identifier is not valid."), has expired, or was already turned into a job; the file, its name or its type is missing; or any other fault in the request. The message says which.
- `PermissionError` (403): a signed-in person has neither the Uploader nor the Admin role. An API key may always upload.
- `ConflictError` (409): the workspace has no storage configured. Contact your account manager.
- `PayloadTooLargeError` (413): the file is too large (above).
- `ServerError` (500): the caller has no workspace.

### `getEvents`

`client.files.getEvents(fileId)` lists the events Alfred recorded for a file, and whether each was sent on to your webhook.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |

Returns an array of `FileEventLog`:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | Id of the event record. |
| `creation_date`, `update_date` | string | yes | ISO 8601, UTC. |
| `file_id` | string | yes | Id of the file. |
| `event_name` | `AlfredEvent` | yes | Name of the event. `""` when unknown. |
| `event_envelope` | string | yes | The event's content as JSON text. `""` when there is none. Parse it with `JSON.parse`. |
| `sent_to_event_broker` | boolean | yes | Whether the event was sent to Alfred's event broker. |
| `sent_to_web_hook` | boolean | yes | Whether the event was sent to the workspace's webhook. |

```ts
import { AlfredEvent } from "@tagshelf/alfred";

const events = await client.files.getEvents("559167cb-4c76-4e28-bf15-34cbf614119c");

for (const event of events) console.log(event.creation_date, event.event_name);

const done = events.some((event) => event.event_name === AlfredEvent.FileDone);
console.log(done ? "the file is done" : "the file is not done yet");
```

Alfred may answer a repeated request within a few seconds from a cache.

Errors: `NotFoundError` (404, no body) when the file does not exist or belongs to another workspace. Unlike `get`, this does not let a platform administrator read another workspace's file.

### `getVersions`

`client.files.getVersions(fileId)` lists the text versions of a file: the text Alfred read from it.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |

Returns an array of `FileVersion`, taken from the file's current processing attempt:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | Id of the version. |
| `creation_date`, `update_date` | string | yes | ISO 8601, UTC. |
| `file_log_id` | string | yes | Id of the processing attempt the version belongs to. |
| `content` | string | yes | The text. `""` when there is none. |
| `rotate` | number | yes | Degrees (0 to 359, clockwise) the document must be turned to read upright. |
| `orientation` | number | yes | The document's orientation after the rotation, as a number Alfred defines. |

Only readable text is listed. Markup versions are left out.

Errors: `NotFoundError` (404, no body) when the file does not exist, belongs to another workspace, or has no processing attempt yet.

### `share`

`client.files.share(fileId, options?)` creates a public download link for a finished file. Anyone who has the link can download the file until the link expires.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. Its status must be `finished`. |
| `options.does_not_expire` | `boolean` | `true` makes a link that never expires. Default `false`. |
| `options.length` | `number` | How long the link works, in seconds, at least 60. Required unless `does_not_expire` is `true`. |
| `options.always_use_last_version` | `boolean` | `true` makes the link follow later versions of the file. Default `true`. |
| `options.short_url` | `boolean` | `true` has Alfred shorten the link. If shortening fails, you get the full link. Default `true`. |

Returns a `ShareFileResult`:

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `file_id` | string | yes | Id of the file. |
| `share_url` | string | yes | The public download link. |

```ts
const { share_url } = await client.files.share(
  "559167cb-4c76-4e28-bf15-34cbf614119c",
  { length: 3600 }
);
```

Errors:

- `BadRequestError` (400): the file does not exist or belongs to another workspace, `length` is missing, not a number or under 60, or the body is not valid JSON. Alfred hides the exact reason behind the generic sentence "The request cannot be fulfilled due to bad syntax or bad data." Check your options before you suspect the file.
- `ServerError` (500, "An unhandled exception was thrown by service."): the file has not finished processing, or a signed-in person has no access to the file's document type. Alfred uses the same status for both, so check `status` with `get` first.

### `changeType`

`client.files.changeType(fileId, tagId)` gives a file another document type and sends it to extraction under the new type.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |
| `tagId` | `string` | Id of the new document type. List them with [`tags.getAll`](document-types.md). |

Returns a `ChangeFileTypeResult`: `{ id, tag_id }`, both always present.

```ts
const { tag_id } = await client.files.changeType(
  "559167cb-4c76-4e28-bf15-34cbf614119c",
  "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a"
);
```

What has to be true:

- The file holds its own extraction: it is not an original that was split, and not a page of a grouped document. It is finished, waiting for review, or had its type removed.
- The file and the new type are in the same workspace. The file is not an ad-hoc file.
- The caller is an API key, or a signed-in person who is an Admin, an Account Admin or a Validator and who has been given the `file.reextract` permission on the file and on the new type. Admins and Account Admins have it unless the workspace denies it. A Validator needs it granted.
- Nobody else is reviewing the file.

A file that is waiting for review and is free is claimed for the moment of the change and let go again afterwards.

Errors:

- `BadRequestError` (400) with a sentence: the file cannot change type now. When the file's job was canceled, failed or expired, the new type is saved but the file is not extracted again, and the sentence says so.
- `AuthenticationError` (401, no body): a signed-in person is not an Admin, Account Admin or Validator. Alfred answers 401, not 403, for this role check.
- `PermissionError` (403): the caller has no `file.reextract` permission. For an API key this is the outcome when Alfred has not been set up to let keys change types.
- `NotFoundError` (404): the file, or the document type, is not in the caller's workspace.
- `ConflictError` (409): someone is reviewing the file (the message names the person), or the file is an ad-hoc file, whose type never changes.

Alfred also uses 404 with a message about the action "not being permitted" when the file belongs to another workspace, so a 404 does not tell you whether the id exists.

### `reextract`

`client.files.reextract(fileId, options?)` runs extraction on a file again. The file keeps its document type.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |
| `options.request_review` | `boolean` | `true` holds the new result for a person's review. Default `false`. |

Alfred's query string calls the option `requestReview`. The SDK sends that name for you.

Returns a `ReextractFileResult`: `{ id, request_review }`, both always present.

```ts
await client.files.reextract("559167cb-4c76-4e28-bf15-34cbf614119c", {
  request_review: true,
});
```

Errors:

- `BadRequestError` (400) with a sentence: the file does not qualify. Extraction can run again only for a file whose status is `confirmation_required`, `confirmation_submitted`, `confirmed`, `finished`, `extracted` or `failed_extraction`, and that has a document type. The sentence says which rule applies: no document type yet, a status that does not allow it, already waiting for extraction, a page of a grouped document (re-extract the document instead), an ad-hoc file, or no processing history. A file id that does not exist but passes the permission check also gets a 400, with "File not found."
- `ConflictError` (409) with a sentence: the job is being canceled or restarted, or a bulk operation is running on it. The request is fine. Try again later.
- `PermissionError` (403): the caller has no `file.reextract` permission. A signed-in person needs it granted. Admins and Account Admins have it unless the workspace denies it.
- `NotFoundError` (404): the file is not in the caller's workspace.
- `ServerError` (503): Alfred could not read the permission settings. Try again later.

### `reprocess`

`client.files.reprocess(fileId, options?)` sends a file back through the whole pipeline: preparation, classification and extraction.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file. |
| `options.skip_cache` | `boolean` | `true` skips the classification cache for this run. Default `false`. |
| `options.request_review` | `boolean` | `true` holds the result for a person's review. Default `false`. |

Alfred's query string calls the options `skipCache` and `requestReview`. The SDK sends those names for you.

Returns a `ReprocessFileResult`: `{ id, skip_cache, request_review }`, all always present.

**API keys cannot call this.** Alfred refuses `reprocess` to an API key with a `PermissionError` (403), whatever the key's role. A signed-in person (bearer token or HMAC signature) can call it when the person has the `file.reprocess` permission. Admins and Account Admins have it unless the workspace denies it. Anyone else needs it granted.

```ts
await client.files.reprocess("559167cb-4c76-4e28-bf15-34cbf614119c", {
  skip_cache: true,
});
```

Errors:

- `PermissionError` (403): the caller is an API key, or a person without the `file.reprocess` permission. The body is `{"Message": "The requested action is not permitted for this identity and workspace."}`.
- `NotFoundError` (404): the file is not in the caller's workspace.
- `BadRequestError` (400) with a sentence: the file does not qualify. For example its job was canceled (restart the job instead), it is in the recycle bin, it is an ad-hoc file, it is a page of a grouped document, or it has no processing history. A file id that does not exist but passes the permission check also gets a 400, with "File not found."
- `ConflictError` (409) with a sentence: the file or its job is busy (a run is live, the job is being canceled or restarted, or a bulk operation is running on it). The request is fine. Try again later.
- `ServerError` (503): Alfred could not read the permission settings. Try again later.

## File status

`status` is one of these values. A file normally moves down the list. Failures and some actions send it elsewhere.

Compare with the `FileStatus` enum (`FileStatus.Finished` is `finished`); every member is listed in [enums.md](enums.md).

| Status | Meaning |
| --- | --- |
| `uploaded` | The file is stored and has not been processed. |
| `metadata` | Alfred is working with the file's metadata. |
| `preparing`, `prepared` | The file is being prepared for processing (a coarse marker), and is ready. |
| `pre_processing`, `pre_processed` | Pre-processing is running, and is done. |
| `decomposing`, `decomposed` | Alfred is splitting the file into parts, and has. |
| `transforming`, `transformed` | Alfred is converting the file, and has. |
| `classifying`, `classified` | Alfred is choosing the document type, and has. |
| `indexing`, `indexed` | Alfred is indexing the file for search, and has. |
| `extracting`, `extracted` | Alfred is extracting the data points, and has. |
| `confirmation_required` | The result waits for a person's review. |
| `confirmation_submitted` | A person submitted their review. |
| `confirmed` | The review is confirmed. |
| `pending_job_validation` | A check across the whole job is still pending. The result can be read and may change. |
| `finished` | Processing is complete. |
| `re_tagged` | The file's document type was changed (see [`changeType`](#changetype)). |
| `tag_removed` | The file's document type was removed. |
| `re_queued` | The file was sent back through the pipeline (see [`reprocess`](#reprocess)). |
| `requeued_for_extraction` | The file was queued for extraction again (see [`reextract`](#reextract)). |
| `waiting_to_be_sent_to_third_party`, `sent_to_third_party` | The file's result waits to be delivered to an integration, and was delivered. |
| `duplicate` | The file duplicates another. |
| `deleted` | The file is in the recycle bin. |
| `password_required` | The file is protected and no password was sent, or the one sent did not open it. |
| `failed_classification` | Classification failed. |
| `failed_extraction` | Extraction failed. |
| `failed_transformation` | Converting the file failed. |
| `failed_file_operation` | Another file operation failed. |
| `failed_to_send_to_third_party` | Delivery to an integration failed. |
| `failed_job` | The file's job failed. |
| `canceled_job` | The file's job was canceled. |

## File details

The fields of `FileDetails`, as `get` returns them and as each item of `getAll` has them.

"Always" means Alfred always sends the field. A text field without a value is `""`. Fields marked "No" are left out when they have no value.

| Field | Type | Always | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | Id of the file. |
| `creation_date`, `update_date` | string | yes | ISO 8601, UTC. |
| `file_name` | string | yes | Name the file is stored under. |
| `file_name_without_extension` | string | yes | The same name without its extension. |
| `size` | number | yes | An old size field that Alfred sends as 0. Read `file_size`. |
| `file_size` | number | yes | Size in bytes. |
| `blob_name`, `blob_url` | string | yes | Where Alfred stores the file. The address is not a download link. |
| `user_name` | string | yes | Who uploaded the file. `""` when unknown. |
| `md5_hash` | string | yes | MD5 of the content, base64 encoded. |
| `content_type` | string | yes | MIME type. |
| `channel` | string | yes | How the file reached Alfred, for example `api`. |
| `description` | string | yes | A short description. `""` when none. |
| `status` | `FileStatus` | yes | See [File status](#file-status). |
| `input_type` | `FileInputType` | yes | `single_unit` (processed as it is), `primary` (an original that Alfred split), `derived` (one of the parts) or `virtual` (a document composed from several pages). |
| `extraction_type` | `FileExtractionType` | yes | `none`, `text`, `multimodal` (text and images) or `reused` (copied from another file without running extraction). |
| `should_be_classified` | boolean | yes | Whether Alfred is to classify the file. |
| `exclude_from_classification_data` | boolean | yes | Whether the file is kept out of the data used to train classification. |
| `classifier` | string | yes | Name of the classifier that handled the file. `""` when none did. |
| `classification_score` | number | yes | How sure Alfred is of the document type, 0 to 1. |
| `tag_id` | string | no | Id of the document type. Present once the file has one. |
| `tag_name` | string | yes | Name of the document type. `""` until it has one. |
| `proposed_tag_id` | string | no | The type the classifier proposed. |
| `proposed_tag_variance` | number | yes | Variance recorded for the proposed type. |
| `classification_score_above_deviation` | boolean | yes | Whether the score was above the standard deviation. |
| `confirmed_tag_id` | string | no | The type that was confirmed. |
| `confirmed_by` | string | yes | Who confirmed it. `""` when nobody did. |
| `manual_classification` | boolean | yes | Whether a person chose the type. |
| `is_duplicate` | boolean | yes | Whether the file is an exact copy of a file Alfred already has. |
| `duplicate_origin_id` | string | no | Id of the file it copies. |
| `is_data_duplicate` | boolean | yes | Whether its data points match another file's. |
| `is_duplicate_by_values` | boolean | yes | Whether a validation rule found that some of its values repeat those of other files. |
| `is_parent` | boolean | yes | Whether Alfred split this file into several files. |
| `parent_id` | string | no | Id of the file this one was split from. |
| `group_role` | `FileGroupRole` | yes | `standalone` (not part of a group), `virtual` (the composed document) or `member` (a page of a group). |
| `group_id` | string | no | Id of the page group. Present when grouping ran for the file. |
| `is_processing_unit` | boolean | yes | Whether the file is classified and extracted in its own right. |
| `is_result_ready` | boolean | yes | Whether an automated result exists and can be read. |
| `deferred_session_id` | string | no | Id of the session the file was uploaded into. |
| `company_id` | string | yes | Id of the workspace that owns the file. |
| `metadata` | any | yes | The metadata you attached, exactly as you sent it (object, array or text), or `null`. |
| `effective_metadata` | string | yes | The file's metadata merged with its job's, as JSON text. `""` when none. |
| `job_order_index` | number | yes | Position in the job's processing order. |
| `page_count` | number | yes | Number of pages. |
| `page_number` | number | yes | For a page split out of a document, its page number in it. |
| `assigned_to` | string | yes | User the file is assigned to for review. `""` when none. |
| `assignment_date` | string | no | When it was assigned (ISO 8601, UTC). |
| `validation_date` | string | no | When it was validated (ISO 8601, UTC). |

```json
{
  "id": "559167cb-4c76-4e28-bf15-34cbf614119c",
  "file_name": "invoice-1042.pdf",
  "status": "finished",
  "tag_id": "a3c7e2b1-58d4-4f0e-9c2a-6b1d7e8f9a03",
  "tag_name": "Invoice",
  "classification_score": 0.97,
  "group_role": "standalone",
  "is_processing_unit": true,
  "is_result_ready": true,
  "metadata": { "customer": "ACME" }
}
```

The example shows some of the fields only.

## Changed in version 2 (summary)

Version 1 turned every key of every answer into camelCase. Version 2 hands the answer over as Alfred sent it.

| Version 1 | Version 2 |
| --- | --- |
| Answers of `get`: `fileName`, `isResultReady`, `tagId`, ... | `file_name`, `is_result_ready`, `tag_id`, ... |
| Keys inside `metadata` were camelized in `get` answers (`invoice_id` came back as `invoiceId`). | Unchanged: `metadata` comes back as you sent it. |
| `download` returned `{ buffer, originalName, mimetype }`. | `{ buffer, original_name, mimetype }`. |
| `download` did not decode a name written as RFC 2047 encoded words. | It decodes it. |
| `uploadFile({ sessionId, file: { originalName } })` and the answer `{ fileId }`. | `uploadFile({ session_id, file: { original_name } })` and the answer `{ file_id }`. The old spellings of the two inputs still work and print a deprecation warning once. They stop working in version 3. |
| `upload` options `fileName`, `fileNames`, `filename`, `filenames`, `pageRotation`, `propagateMetadata`, `parentFilePrefix`, `correlationId`, and the answer `{ jobId, correlationId, warnings }`. | `file_name`, `file_names`, `page_rotation`, `propagate_metadata`, `parent_file_prefix`, `correlation_id`, and the answer `{ job_id, correlation_id, warnings }`. The old spellings of the options still work and warn once. |
| `uploadFile` without a `session_id` failed inside the form library. | It throws `session_id is required.` before sending. |
| `FileDetails.status` and the other lists of values listed some values and accepted any string. | They are enums (`FileStatus`, `FileInputType`, `FileExtractionType`, `FileGroupRole`) that list every value Alfred defines today. The fields still accept any other text, because Alfred can add values, and plain text still compiles. |
| The deprecated `File` type alias. | Removed. Use `FileDetails`. |

New in version 2: `getAll`, `getEvents`, `getVersions`, `share`, `changeType`, `reextract` and `reprocess`.

## See also

- [Sessions](sessions.md): open the session that `uploadFile` needs.
- [Jobs](jobs.md): create a job from a session, follow a job, find the files of a job.
- [Data points](data-points.md): read what Alfred extracted from a file.
- [Document types](document-types.md): list the types you can give a file.
- [Webhooks](webhooks.md) and [real-time events](realtime.md): be told when a file is done instead of polling `get`.
- [Errors](errors.md)
