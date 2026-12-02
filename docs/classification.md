# Standalone classification

Standalone classification decides which of your own classes a document belongs to. You send the classes (a name and a description for each) and either the document's text or one file. Alfred answers with a decision that you poll for.

Use it when you want a quick answer and have no document types set up. To classify files against the document types of your workspace, create a job instead (see [jobs.md](jobs.md) and [document-types.md](document-types.md)).

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

The methods are on `client.classifications`.

## Things to know first

- **The workspace must have the feature enabled.** When it does not, every call fails with a `PermissionError` (HTTP 403) and the message "Standalone classification is not enabled for this workspace." A caller that belongs to no workspace also gets a 403.
- **Each request is a billed job.** A request creates a real job with one file. The `id` in the answer is the id of that job, so you can also read it with `client.jobs.get(id)` (see [jobs.md](jobs.md)) and its file with `file_id` (see [files.md](files.md)).
- **There is no idempotency.** Sending the same request twice creates and bills two jobs. `correlation_id` is stored and returned to you. It is not used to remove duplicates. Do not retry `create` or `createFromFile` after a timeout. If you received an id, call `get` with it instead.
- **Text or file, never both.** A request carries either `text` (`create`) or one file (`createFromFile`).
- **The answer arrives later.** `create` and `createFromFile` return a queued request at once. Poll `get` until `status` is `completed` or `failed`.

## Criteria

Both methods take the classes in `tags`. Alfred checks these rules and answers 400 or 413 when they are not met. The SDK does not check them.

| Field | Type | Required | Rule |
|---|---|---|---|
| `name` | string | yes | At most 350 characters. Unique ignoring case. |
| `description` | string | yes | At most 1,000 characters. The classifier has nothing else to go on, so say what the documents look like. |
| `threshold` | number | no | From 0 to 1. The default 0 always picks the best class. |

You need 2 to 50 criteria. Other keys on a criterion are ignored.

## Statuses

| `status` | Meaning |
|---|---|
| `queued` | The decision is on its way. Keep polling. |
| `completed` | The decision is in `result`, and `completed_at` is set. |
| `failed` | The request failed or was stopped. `error` says why, and `completed_at` is set. |

`Classification`, the type `get` returns, is one of `QueuedClassification`, `CompletedClassification` and `FailedClassification`. Test `status` and TypeScript narrows the type for you. Compare with the `ClassificationStatus` enum (`ClassificationStatus.Completed` is `completed`); every member is listed in [enums.md](enums.md).

## create

Starts the classification of a text.

```ts
const queued = await client.classifications.create(request);
```

| Option | Type | Required | Meaning |
|---|---|---|---|
| `tags` | `ClassificationCriterion[]` | yes | The classes to choose from. See [Criteria](#criteria). |
| `text` | string | yes | The document's text. Up to 200,000 characters are accepted. Only the first 32,000 are classified. It must have something other than white space in those 32,000. |
| `file_name` | string | no | Name for the stored text, at most 250 characters. `.txt` is added when missing. Alfred uses `classify.txt` when you give none. |
| `correlation_id` | string | no | Your own reference, at most 512 characters. Stored and returned. |

The options are sent as the JSON body.

Returns the queued request:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the request, also the id of its job. Use it with `get`. |
| `file_id` | string | yes | Id of the job's one file. |
| `status` | `ClassificationStatus` | yes | `queued`. |
| `created_at` | string | yes | When the request was created (ISO 8601 UTC). |
| `correlation_id` | string | yes | The value you sent, or an empty string. |
| `text_truncated` | boolean | yes | `true` when the text is longer than the 32,000 characters that are classified. |

```ts
const queued = await client.classifications.create({
  tags: [
    {
      name: "Invoice",
      description: "A commercial invoice: seller, buyer, line items, totals, tax id.",
      threshold: 0.6,
    },
    { name: "Receipt", description: "A point-of-sale receipt." },
  ],
  text: "INVOICE 0001 ... ACME S.R.L. ... Total 1,250.00",
  correlation_id: "order-42",
});
console.log(queued.id, queued.status);
```

Errors to handle: `BadRequestError` (400: bad criteria or text; the reasons are in `error.errors`), `PermissionError` (403), `PayloadTooLargeError` (413: more than 50 criteria, a description over 1,000 characters, a text over 200,000 characters or a body over 2 MB) and `ServerError` (503: the classifier is off, processing is on hold for the workspace, or the request could not be sent).

Changed in version 2: the options are `file_name` and `correlation_id`. Version 1 called them `fileName` and `correlationId`. The old names still work and print a deprecation warning once. They stop working in version 3.

## createFromFile

Starts the classification of one file.

```ts
const queued = await client.classifications.createFromFile(request);
```

| Option | Type | Required | Meaning |
|---|---|---|---|
| `file.buffer` | `Buffer` | yes | The content of the file. |
| `file.original_name` | string | yes | The name sent with the file. Alfred decides the type from its extension, not from `mimetype`, so it must end in `.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.tif`, `.tiff`, `.gif` or `.txt` (the other JPEG names `.jfif`, `.jfi`, `.jif`, `.jpe`, `.pjpeg` and `.pjp` also work). |
| `file.mimetype` | string | no | The content type sent with the file, for example `application/pdf`. The SDK throws before sending when it is not a well-formed MIME type. |
| `tags` | `ClassificationCriterion[]` | yes | The classes to choose from. Sent as JSON in the `tags` field. |
| `correlation_id` | string | no | Your own reference, at most 512 characters. Sent only when it is not empty. |

The SDK throws an `Error` before sending anything when `file.buffer` or `file.original_name` is missing.

What Alfred accepts:

- PDF, PNG, JPEG, WebP, TIFF, GIF and UTF-8 text.
- At most 20 MB per file. The whole request body may be at most 22 MB.
- Only the first 10 pages (or image frames) and the first 32,000 characters of text are classified. One file gives one result, never one per page.
- A corrupt, encrypted or unreadable file is not refused when you send it. The request later ends with `status` `failed`.

Returns the same queued request as `create`. The answer of `get` also carries an `input` block for a file (see [get](#get)).

```ts
import { readFileSync } from "node:fs";

const queued = await client.classifications.createFromFile({
  file: {
    buffer: readFileSync("invoice.pdf"),
    original_name: "invoice.pdf",
    mimetype: "application/pdf",
  },
  tags: [
    { name: "Invoice", description: "A bill for goods or services." },
    { name: "Other", description: "Any other type of document." },
  ],
  correlation_id: "invoice-trial-42",
});
console.log(queued.id);
```

Errors to handle: `BadRequestError` (400: a name without a supported extension, an empty file or bad criteria), `PermissionError` (403), `PayloadTooLargeError` (413: a file over 20 MB or another limit) and `ServerError` (503).

Changed in version 2:

- The file's name is `file.original_name`. Version 1 called it `file.originalName`. The old name still works and prints a deprecation warning once.
- `correlationId` is now `correlation_id`, as in `create`. The old name still works with a warning.

## get

Reads a classification by the `id` that `create` or `createFromFile` returned.

```ts
const classification = await client.classifications.get(classificationId);
```

| Parameter | Type | Meaning |
|---|---|---|
| `classificationId` | string | The request's id. The SDK throws an `Error` before sending when it is blank, `.` or `..`. It is encoded into the path. |

The answer is returned exactly as Alfred sends it. Names are snake_case, an empty string stands for a missing string, and any other missing value is left out of the object. So `completed_at`, `result`, `error` and `input` exist only when they have a value.

Fields of every answer:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the request, also the id of its job. |
| `file_id` | string | yes | Id of the job's one file. |
| `status` | `ClassificationStatus` | yes | `queued`, `completed` or `failed`. |
| `created_at` | string | yes | When the request was created (ISO 8601 UTC). |
| `completed_at` | string | when `completed` or `failed` | When it finished or stopped (ISO 8601 UTC). |
| `correlation_id` | string | yes | Your reference, or an empty string. |
| `text_truncated` | boolean | yes | `true` when the text was longer than the 32,000 characters classified. For a file it repeats `input.text_truncated`. |
| `result` | object | when `completed` | The decision. |
| `error` | object | when `failed` | Why it failed. |
| `input` | object | file requests, once the read is recorded | How the file was read. |

`result`:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `class` | string | yes | Name of the class picked, spelled as in your request. An empty string when no class matched. |
| `score` | number | yes | Score of that class, from 0 to 1. |
| `below_threshold` | boolean | yes | `true` when the score is under the class's threshold, or no class matched. `class` is still the best guess, so you decide what to do. |
| `predictions` | `{ class, score }[]` | yes | Every class with its score as the classifier gave it, best first. Empty when no call was made. |
| `model` | string | yes | Name of the model that decided. Can be empty. |
| `reasoning` | string | no | The classifier's explanation. |
| `reason` | string | no | Why `class` is empty. Left out when a class was picked. |
| `answered` | string | no | The raw label the classifier gave when it matched none of your classes, when it gave one. |

`reason` is free text of at most 64 characters, not a closed list. These values are known:

| `reason` | Meaning |
|---|---|
| `no_match` | The classifier answered with none of your classes. `answered` holds what it said. |
| `no_text` | No text was found to classify. |
| `no_candidates` | No class was offered to the classifier. |

The classifier can report other reasons, so do not treat any other value as an error.

`error`:

| Field | Type | Meaning |
|---|---|---|
| `code` | `ClassificationFailureCode` | `classification_failed` (the classifier failed, its answer could not be applied or the request never reached it), `canceled` (the job was cancelled or expired first) or `failed` (any other failure). |
| `message` | string | What went wrong, in words. |

`input` (file requests):

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `kind` | `ClassificationInputKind` | yes | `file`. |
| `bytes` | number | yes | Size of the file in bytes. |
| `pages` | number | yes | Pages or image frames in the file. |
| `classified_pages` | number | yes | Pages classified, at most 10. |
| `pages_truncated` | boolean | yes | `true` when pages beyond the limit were dropped. |
| `text_truncated` | boolean | yes | `true` when the text was cut to 32,000 characters. |
| `mode` | `ClassificationInputMode` | yes | `native_text` when the file's own text was used, `ocr_text` when OCR was needed. |
| `ocr_pages` | number | no | Pages read with OCR. |
| `native_pages` | number | no | Pages read from the file's own text. |
| `ocr_provider` | string | no | `google`, `aws` or `doctr`, when OCR ran. |

A completed answer:

```json
{
  "id": "6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "file_id": "5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d",
  "status": "completed",
  "created_at": "2026-11-12T13:00:00.123Z",
  "completed_at": "2026-11-12T13:00:05.410Z",
  "correlation_id": "order-42",
  "text_truncated": false,
  "result": {
    "class": "Invoice",
    "score": 0.91,
    "below_threshold": false,
    "predictions": [
      { "class": "Invoice", "score": 0.91 },
      { "class": "Receipt", "score": 0.06 }
    ],
    "model": "zero",
    "reasoning": "Seller, buyer, line items and a total."
  }
}
```

A failed answer:

```json
{
  "id": "6f1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
  "file_id": "5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d",
  "status": "failed",
  "created_at": "2026-11-12T13:00:00.123Z",
  "completed_at": "2026-11-12T13:00:09.002Z",
  "correlation_id": "",
  "text_truncated": false,
  "error": { "code": "classification_failed", "message": "The classifier could not read the file." }
}
```

Errors to handle: `NotFoundError` (404: the id is not a classification request of your workspace), `PermissionError` (403: the feature is not enabled) and `ServerError` (500: Alfred could not read the request).

Changed in version 2:

- Every field is named as Alfred sends it: `file_id`, `created_at`, `completed_at`, `correlation_id`, `text_truncated`, `below_threshold`, `classified_pages`, `pages_truncated`, `ocr_pages`, `native_pages`, `ocr_provider`. Version 1 turned them into `fileId`, `createdAt` and so on.
- `result.answered` is a string, the classifier's raw label. Version 1 typed it as a boolean, which was wrong: it was never a boolean.
- `result.reason` is a string, not a closed list of three values.
- `Classification.status` accepts only the three `ClassificationStatus` values: `"queued"`, `"completed"` and `"failed"`. Checking for `"completed"` gives you access to `result`; checking for `"failed"` gives you access to `error`.
- When `input` is present, `input.kind` accepts only `ClassificationInputKind.File` or its literal, `"file"`.
- `error.code` and `input.mode` accept the known values in `ClassificationFailureCode` and `ClassificationInputMode`, respectively, and any other string the server may return.

## Polling

Alfred recommends polling every 1 to 2 seconds. The classifier call alone can take several seconds, so allow a minute or more. This example stops on `completed` or `failed` and gives up after a timeout.

```ts
import { ClassificationStatus } from "@tagshelf/alfred";
import type { Classification } from "@tagshelf/alfred";

async function waitForClassification(
  id: string,
  timeoutMs = 60_000,
  intervalMs = 1_500
): Promise<Classification> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const answer = await client.classifications.get(id);
    if (
      answer.status === ClassificationStatus.Completed ||
      answer.status === ClassificationStatus.Failed
    )
      return answer;
    if (Date.now() >= deadline)
      throw new Error(`Classification ${id} is still queued.`);
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

const queued = await client.classifications.create({
  tags: [
    { name: "Invoice", description: "A commercial invoice." },
    { name: "Receipt", description: "A point-of-sale receipt." },
  ],
  text: "INVOICE 0001 ... Total 1,250.00",
});
const answer = await waitForClassification(queued.id);

if (answer.status === ClassificationStatus.Failed) {
  console.log("failed:", answer.error.code, answer.error.message);
} else if (answer.status === ClassificationStatus.Completed) {
  const result = answer.result;
  if (result.class === "") console.log("no class:", result.reason);
  else if (result.below_threshold)
    console.log("best guess below threshold:", result.class, result.score);
  else console.log(result.class, result.score);
}
```

A timeout in this loop does not mean the request failed. The job is still running and billed, so call `get` again later with the same id. Do not call `create` again.

## Errors

The SDK turns Alfred's error answers into the error classes of [errors.md](errors.md). The status codes of this API:

| Status | Class | Cause |
|---|---|---|
| 400 | `BadRequestError` | A bad body. The reasons are a list of strings, in the error's `errors` property. Also when the workspace has no settings or no storage account. |
| 403 | `PermissionError` | The feature is not enabled for the workspace, or the caller belongs to no workspace. |
| 404 | `NotFoundError` | `get` of an id that is not a classification request of your workspace. |
| 413 | `PayloadTooLargeError` | Over a limit: a body over 2 MB, a file over 20 MB, more than 50 criteria, a description over 1,000 characters, a text over 200,000 characters. |
| 500 | `ServerError` | Alfred could not store or read the request. Nothing was created or sent. |
| 503 | `ServerError` | The classifier is off, processing is on hold for the workspace, or the request could not be sent. Nothing was classified. |

## See also

- [jobs.md](jobs.md): the job each request creates.
- [files.md](files.md): the file of that job.
- [document-types.md](document-types.md): classifying against the document types of your workspace.
- [errors.md](errors.md): how HTTP errors surface in the SDK.
- [authentication.md](authentication.md) and [configuration.md](configuration.md): client setup.
