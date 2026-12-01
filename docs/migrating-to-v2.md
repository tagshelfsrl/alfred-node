# Migrating to version 2

Version 2 stops renaming Alfred's data. Answers, real-time events and request options now use the names the Alfred API uses, which are snake_case: `session_id` where version 1 had `sessionId`. The old spellings of request options keep working at run time, with a deprecation warning, until version 3. Method names, class names and client settings did not change.

This page lists every change, area by area, so you can migrate from it alone. It compares version 2 with the 1.x line that has camelCase names, job summaries (`jobs.get` returns a summary unless you ask for the full view), `jobs.getAll`, timeouts and retries, and standalone classification. If you run an older 1.x release, those features are new to you as well, and the page for each area describes them.

## What you must do

1. Update the package: `npm install @tagshelf/alfred@2`. Node 18 or newer is still required.
2. Run the TypeScript compiler. It lists every place that reads a camelCase name from an answer or an event, passes a removed option, or uses a removed type. Fix them with the tables below.
3. Read real-time event dates as text: `creation_date`, `update_date` and `timestamp` are no longer `Date` objects.
4. Search your code for anything the compiler cannot see: plain JavaScript, `any` values, and code that depends on camelCase keys inside your own `metadata` (section [Keys you own](#keys-you-own)) or inside a validation block (section [Data points](#data-points)).
5. Run your tests with `node --throw-deprecation`, or log the warnings, to find request options that still use their version 1 spelling (section [Request options and the deprecation warning](#request-options-and-the-deprecation-warning)). They work today and stop working in version 3, so you can fix them after you ship.

## If you are on 1.1.8 or 1.1.9

1.1.8 and 1.1.9 are the releases of version 1 on npm. The 1.x line kept moving after them, and version 2 includes all of that work. Besides the renames in the rest of this page, expect these differences when you upgrade from one of them:

| What you will notice | Details |
| --- | --- |
| `jobs.get(jobId)` returns a short summary. `files`, `metadata`, `file_urls` and `error_messages` need `jobs.get(jobId, { view: JobView.Full })`. | Alfred 1.130.0 changed the API this way, so 1.1.8 already receives the summary from a current Alfred. See [jobs](jobs.md). |
| `jobs.getAll` returns a page (`items`, `page`, `page_size`, `total`, `has_more`). | [jobs](jobs.md) |
| `accounts.whoAmI()` returns the account itself. In 1.1.8 it returned the whole HTTP response and the account was under `.data`. | [account](account.md) |
| `files.upload` (files at URLs) returns the job it created (`job_id`, `correlation_id`). In 1.1.8 it sent some field names the API does not read. | [files](files.md) |
| Failures are thrown as specific classes (`NotFoundError`, `RateLimitError`, `TimeoutError` and others) that all extend `AlfredError`. `HTTPError` still exists and is their base for HTTP answers. | [errors](errors.md) |
| Requests time out after 60 seconds by default, and reads are retried after a temporary failure. 1.1.8 had no timeout and no retries. | [configuration](configuration.md) |
| A redirect to another host is refused. A base URL given as `http://` that relied on a redirect to `https://` now fails with a `RequestError`. | [configuration](configuration.md) |
| The `ALFRED_API_KEY` environment variable is used only when you pass no credentials. In 1.1.8 it replaced OAuth or HMAC credentials you passed. | [authentication](authentication.md) |
| HMAC authentication works. In 1.1.8 its signature did not match what Alfred verifies. | [authentication](authentication.md) |
| A blank id, or `.` or `..`, throws before any request is sent, and a downloaded file's name is always a bare file name. | [files](files.md) |
| Subscribing to one real-time event (`realtime.on(AlfredEvent.JobFinished, ...)`) receives it. In 1.1.8 only whole-stream subscriptions fired. A failed connection no longer crashes the process. | [real-time events](realtime.md) |

## Why the names changed

Version 1 converted every key of every answer to camelCase with a library, and converted some request keys back. That had costs:

- The names you read were not the names in the Alfred API documentation, in Alfred's webhooks or in the files Alfred exports, so every mapping between systems needed a translation table.
- The conversion rewrote keys that belong to you. A file's metadata `{ "invoice_id": 1 }` came back as `{ invoiceId: 1 }`, and a validator's key `URL` came back as `uRL`.
- A type could only describe what the converter produced, not what the API sends, so some fields were typed wrongly (for example `answered` in classification).

Version 2 hands data over exactly as Alfred sends it. Nothing is renamed, copied or reshaped. A field you read in the Alfred API documentation has the same name in your code.

## The rule

The data keeps Alfred's names. The library's own API keeps JavaScript names.

| Alfred's names (snake_case, unchanged by the library) | The library's names (camelCase, unchanged from version 1) |
| --- | --- |
| Fields of every answer: `file_id`, `file_sources_count`, `creation_date` | Method names: `getAll`, `uploadFile`, `checkSources` |
| Fields of every real-time event and webhook: `event_name`, `job_id` | Accessors and classes: `client.dataPoints`, `AlfredRealTimeClient` |
| Request options: `session_id`, `page_size`, `correlation_id` | Positional parameters: `jobs.get(jobId)`, `files.share(fileId, options)` |
| Keys of the `metadata` you attach, as you wrote them | Client settings: `apiKey`, `oauth`, `hmac`, `timeout`, `maxRetries`, `baseURL`, `realTimeURL` |
| `metadata` and `validation` content, as stored | Error properties: `status`, `correlationId`, `retryAfter`, `maxBytes`, `reason`, `errors` |

Two consequences:

- Do not rename your variables or the library's names when you search and replace. `error.correlationId` stays camelCase, and `correlation_id` is the option of `jobs.create`. `jobs.get(jobId)` takes a parameter that you name yourself.
- `fileId` in `files.get(fileId)` is a parameter name, not data. The id that `uploadFile` returns is `file_id`.

See also the [conventions](README.md#conventions-in-these-pages).

## Request options and the deprecation warning

Every option that existed in version 1 under a camelCase name still works under that name at run time. The library renames it to the API's name before it sends the request, and prints one warning per method and spelling for the life of the process:

```text
(node:1234) [ALFRED_DEP_CAMEL_CASE] DeprecationWarning: jobs.create: the option "sessionId" is deprecated and will stop working in version 3. Use "session_id".
```

The warning has `name` `DeprecationWarning` and `code` `ALFRED_DEP_CAMEL_CASE`. If you pass both spellings of one option, the new name wins. Only the names listed below are renamed, and only at the top level of the options. Values are never touched.

| Method | Old spellings that still work |
| --- | --- |
| `jobs.create` | `sessionId`, `propagateMetadata`, `parentFilePrefix`, `pageRotation`, `correlationId`; also `container`, `fileName` and `fileNames`, which are no longer in the type (see [Jobs](#jobs)) |
| `jobs.getAll` | `pageSize`, `sortDirection`, `startDate`, `endDate`, `correlationId` |
| `jobs.restart` | `redownloadRemoteFiles` |
| `jobs.get` | in `exclude`: `fileUrls` and `errorMessages` (passed through as before, and not a warning) |
| `files.upload` | `fileName`, `fileNames`, `filename`, `filenames`, `pageRotation`, `propagateMetadata`, `parentFilePrefix`, `correlationId` |
| `files.uploadFile` | `sessionId`, and `file.originalName` |
| `classifications.create` | `fileName`, `correlationId` |
| `classifications.createFromFile` | `correlationId`, and `file.originalName` |

The old spellings stop working in version 3. New methods and options have no old spelling.

### Finding every use

The TypeScript types describe the new names only. For an object literal that you pass straight to a method, the compiler reports an old name as an unknown property. That lists most places at once. It cannot see options built in another type, spread from a loosely typed value, or written in JavaScript. For those, use the warnings.

- `node --trace-deprecation app.js` prints a stack trace with each warning, so you see the line that used the old name.
- `node --throw-deprecation app.js` turns the first warning into an exception. Use it in your test run to make old names fail the build. Because each spelling warns once per process, fix one and run again.
- To collect them without stopping, listen for the warning:

```ts
process.on("warning", (warning) => {
  if ((warning as NodeJS.ErrnoException).code === "ALFRED_DEP_CAMEL_CASE") {
    console.error(warning.stack);
  }
});
```

`node --no-deprecation` hides the warnings. Do not use it until you have migrated.

### Keys you own

Version 1 rewrote some keys that belong to you. Version 2 never does. Review code that depends on the old behaviour:

- A file's `metadata` comes back from `files.get` exactly as you sent it. Code that read `file.metadata.invoiceId` after sending `{ invoice_id: ... }` must read `invoice_id`.
- Keys inside a data point's validation `Metadata` arrive as the validator wrote them (`URL`, not `uRL`).
- Metadata you send with `jobs.create`, `files.upload` or `files.uploadFile` is sent as you give it.

The compiler cannot find these, because `metadata` is untyped. Search for reads of your own metadata keys.

## Changes by area

In every table, "Version 1" is the camelCase name and "Version 2" is the name Alfred sends. Where the rule is only "camelCase to snake_case", the table lists every field anyway, so you can search for it.

### Client and authentication

| Version 1 | Version 2 |
| --- | --- |
| A key conversion library converted every answer to camelCase. | Nothing is converted. The `humps` dependency is gone. |
| `oauth` took `username` and `password` only. | `oauth.otp` (text, or a function that returns text) supports accounts that sign in with an authenticator app. See [authentication](authentication.md#accounts-that-sign-in-with-an-authenticator-app). |

`apiKey`, `oauth`, `hmac`, `timeout`, `maxRetries`, `baseURL` and `realTimeURL`, the `ALFRED_API_KEY` variable, the error classes and the error properties did not change.

### Sessions

| Version 1 | Version 2 |
| --- | --- |
| `create()` returns `{ sessionId }` | `{ session_id }` |
| `get` answer: `creationDate`, `updateDate`, `userName`, `companyId` | `creation_date`, `update_date`, `user_name`, `company_id` |
| `jobId: string \| null` | `job_id?: string`. Alfred never sends `null`: when the session has no job, the key is missing. Test `session.job_id === undefined` or use `??`. |
| `status: string` | `status` is `"open" \| "closed" \| "expired"` (type `SessionStatus`). |

See [sessions](sessions.md).

### Files

| Version 1 | Version 2 |
| --- | --- |
| `get` answer: every key in camelCase | Every key in snake_case: `fileName` to `file_name`, `fileNameWithoutExtension` to `file_name_without_extension`, `fileSize` to `file_size`, `blobName` to `blob_name`, `blobUrl` to `blob_url`, `creationDate` to `creation_date`, `updateDate` to `update_date`, `userName` to `user_name`, `md5Hash` to `md5_hash`, `contentType` to `content_type`, `shouldBeClassified` to `should_be_classified`, `excludeFromClassificationData` to `exclude_from_classification_data`, `classificationScore` to `classification_score`, `classificationScoreAboveDeviation` to `classification_score_above_deviation`, `tagId` to `tag_id`, `tagName` to `tag_name`, `proposedTagId` to `proposed_tag_id`, `proposedTagVariance` to `proposed_tag_variance`, `confirmedTagId` to `confirmed_tag_id`, `confirmedBy` to `confirmed_by`, `manualClassification` to `manual_classification`, `inputType` to `input_type`, `extractionType` to `extraction_type`, `isDuplicate` to `is_duplicate`, `duplicateOriginId` to `duplicate_origin_id`, `isDataDuplicate` to `is_data_duplicate`, `isDuplicateByValues` to `is_duplicate_by_values`, `isParent` to `is_parent`, `parentId` to `parent_id`, `groupRole` to `group_role`, `groupId` to `group_id`, `isProcessingUnit` to `is_processing_unit`, `isResultReady` to `is_result_ready`, `deferredSessionId` to `deferred_session_id`, `companyId` to `company_id`, `effectiveMetadata` to `effective_metadata`, `jobOrderIndex` to `job_order_index`, `pageCount` to `page_count`, `pageNumber` to `page_number`, `assignedTo` to `assigned_to`, `assignmentDate` to `assignment_date`, `validationDate` to `validation_date` |
| Keys inside `metadata` were rewritten (`invoice_id` came back as `invoiceId`). | `metadata` comes back as you sent it. |
| `download` returned `{ buffer, originalName, mimetype }`. | `{ buffer, original_name, mimetype }`. A name that Alfred sent as an encoded word (RFC 2047, for a name with non-ASCII characters) is decoded. |
| `uploadFile({ sessionId, file: { originalName, ... } })` returns `{ fileId }`. | `uploadFile({ session_id, file: { original_name, ... } })` returns `{ file_id }`. The old spellings of the two inputs still work and warn. |
| `uploadFile` without a session id failed inside the form library. | It throws `session_id is required.` before it sends anything. |
| `upload` options `fileName`, `fileNames`, `filename`, `filenames`, `pageRotation`, `propagateMetadata`, `parentFilePrefix`, `correlationId`; answer `{ jobId, correlationId, warnings }` | `file_name`, `file_names`, `page_rotation`, `propagate_metadata`, `parent_file_prefix`, `correlation_id`; answer `{ job_id, correlation_id, warnings }`. The old option spellings still work and warn. |
| The type alias `File` (deprecated). | Removed. Use `FileDetails`. |

New methods: `getAll`, `getEvents`, `getVersions`, `share`, `changeType`, `reextract` and `reprocess`. See [files](files.md).

### Jobs

| Version 1 | Version 2 |
| --- | --- |
| `JobSummary`: `fileSourcesCount`, `fileCount`, `finishedFiles`, `hasFailedFiles`, `failedFilesCount`, `hasConfirmationRequiredFiles`, `confirmationRequiredFilesCount`, `exceededRetries`, `propagateMetadata`, `correlationId`, `userName`, `creationDate`, `updateDate`, `startDate` | `file_sources_count`, `file_count`, `finished_files`, `has_failed_files`, `failed_files_count`, `has_confirmation_required_files`, `confirmation_required_files_count`, `exceeded_retries`, `propagate_metadata`, `correlation_id`, `user_name`, `creation_date`, `update_date`, `start_date` (`stage`, `channel`, `priority`, `retries`, `merge`, `decompose` and `id` are the same) |
| `JobFull`: `bulkId`, `cachedRestartCount`, `cancelCount`, `cancellationReason`, `companyId`, `correlationId`, `deferredSessionId`, `errorMessages`, `fileUrls`, `hasBrokenInputSources`, `lastCanceledBy`, `lastCancellationDate`, `metadataObjectsCount`, `parentFilePrefix`, `redownloadRestartCount`, `remoteFileName`, `remoteSourcesAvailable`, `restartCount`, `restartedAt`, `restartedBy`, `totalFileCount`, `unavailableSourceUrls`, and the summary fields above | The same names in snake_case: `bulk_id`, `cached_restart_count`, `cancel_count`, `cancellation_reason`, `company_id`, `correlation_id`, `deferred_session_id`, `error_messages`, `file_urls`, `has_broken_input_sources`, `last_canceled_by`, `last_cancellation_date`, `metadata_objects_count`, `parent_file_prefix`, `redownload_restart_count`, `remote_file_name`, `remote_sources_available`, `restart_count`, `restarted_at`, `restarted_by`, `total_file_count`, `unavailable_source_urls` |
| `JobFile` (each entry of `files`): `fileName`, `contentType`, `tagName`, `isParent`, `isChildren`, `parentId`, `groupRole`, `groupId`, `isProcessingUnit`, `isResultReady`, `isReextracting`, `creationDate`, `updateDate` | `file_name`, `content_type`, `tag_name`, `is_parent`, `is_children`, `parent_id`, `group_role`, `group_id`, `is_processing_unit`, `is_result_ready`, `is_reextracting`, `creation_date`, `update_date` |
| `correlationId`, `tagName`, `lastCanceledBy`, `metadata`, `groupRole`, `isProcessingUnit` and `isResultReady` were typed as optional. | They are always present. A text field with no value is `""`. `metadata` is a JSON text, `""` when empty or excluded. |
| `create` options `sessionId`, `propagateMetadata`, `parentFilePrefix`, `pageRotation`, `correlationId` | `session_id`, `propagate_metadata`, `parent_file_prefix`, `page_rotation`, `correlation_id`. The old spellings still work and warn. |
| `CreateJob.sessionId` was optional. | `session_id` is required in the type. Alfred always refused a request without it. |
| `CreateJob.container`, `fileName`, `fileNames` | Removed from the type. Alfred ignores them on this endpoint. If you still send them (in either spelling), the library forwards them as before. |
| `CreateJobResult`: `{ jobId, correlationId }` | `{ job_id, correlation_id }` |
| `get` option `exclude`: `fileUrls`, `errorMessages` | `file_urls`, `error_messages`. The old strings still work. |
| `getAll` options: `pageSize`, `sortDirection`, `startDate`, `endDate`, `correlationId` | `page_size`, `sort_direction`, `start_date`, `end_date`, `correlation_id`. The old spellings still work and warn. |
| `JobPage`: `pageSize`, `hasMore` | `page_size`, `has_more` (`items`, `page` and `total` are the same) |
| `restart` option `redownloadRemoteFiles` | `redownload_remote_files` |
| `checkSources` answer `unavailableUrls` | `unavailable_urls` |
| `JobResult` (type) | Still exported as a deprecated alias of `JobFull`. `jobs.get(jobId)` returns a `JobSummary`, and `JobFull` only with `{ view: JobView.Full }`. |

New method: `bulkFileOperation`. See [jobs](jobs.md).

### Data points

| Version 1 | Version 2 |
| --- | --- |
| Value rows: `fileLogId`, `metadataId`, `metadataName`, `fieldKey`, `classificationScore`, `extractedValue`, `normalizedValue` | `file_log_id`, `metadata_id`, `metadata_name`, `field_key`, `classification_score`, `extracted_value`, `normalized_value` (`id` and `value` are the same) |
| The `validation` block was converted to camelCase: `status`, `results`, `summary`, `executedAt`, `durationMs`, `mustPassValidation`, `reason`; in each result `validatorId`, `blocksCompletion`, and so on; in the summary `total`, `passed`, `failed`, `skipped`, `hasBlockingFailures`, `highestSeverityFailed` | The block is handed over as Alfred stored it, with its PascalCase keys: `Status`, `Results`, `Summary`, `ExecutedAt`, `DurationMs`, `MustPassValidation`, `Reason`, `ValidatorId`, `BlocksCompletion`, `Total`, `Passed`, `Failed`, `Skipped`, `HasBlockingFailures`, `HighestSeverityFailed`. Keys inside a validator's `Metadata` arrive as the validator wrote them. |
| Type `DataPointValidationResult` | Renamed `DataPointValidatorResult` |

New methods: `getValuesByTag`, `getReport`, `getDefinitions` and `getDefinition`. See [data points](data-points.md#validation) for how to read the validation block.

### Standalone classification

| Version 1 | Version 2 |
| --- | --- |
| `create` options `fileName`, `correlationId` | `file_name`, `correlation_id`. The old spellings still work and warn. |
| `createFromFile` option `correlationId` and `file.originalName` | `correlation_id` and `file.original_name`. The old spellings still work and warn. |
| Answer fields `fileId`, `createdAt`, `completedAt`, `correlationId`, `textTruncated`, `belowThreshold`, `classifiedPages`, `pagesTruncated`, `ocrPages`, `nativePages`, `ocrProvider` | `file_id`, `created_at`, `completed_at`, `correlation_id`, `text_truncated`, `below_threshold`, `classified_pages`, `pages_truncated`, `ocr_pages`, `native_pages`, `ocr_provider` |
| `result.answered` was typed `boolean`. It was never a boolean. | `answered` is text: the classifier's raw label. |
| `result.reason` was one of three values. | `reason` is open text. |
| `input` had no `kind`. | `input.kind` is added. |
| `Classification` was one interface with optional `result` and `error`. | It is a union of `QueuedClassification`, `CompletedClassification` and `FailedClassification`. Test `status` and TypeScript narrows it. |
| Type `ClassificationNoMatchReason` | Removed |

See [classification](classification.md).

### Real-time events

| Version 1 | Version 2 |
| --- | --- |
| Payload keys in camelCase: `eventName`, `jobId`, `companyId`, `companyName`, `correlationId`, `fileId`, `fileName`, `fileNameWithoutExtension`, `tagId`, `tagName`, `tagBeingRemovedId`, `fileStatus`, `classificationScore`, and so on | The same keys in snake_case: `event_name`, `job_id`, `company_id`, `company_name`, `correlation_id`, `file_id`, `file_name`, `file_name_without_extension`, `tag_id`, `tag_name`, `tag_being_removed_id`, `file_status`, `classification_score`. The full list is in [realtime](realtime.md#payload-fields). |
| `creationDate`, `updateDate` and `timestamp` were `Date` objects. | `creation_date`, `update_date` and `timestamp` are ISO 8601 text. Use `new Date(event.update_date)` where you need a `Date`. `attempt_started_at` was already text. A date that Alfred sends without a timezone designator gets `Z` appended, because it is UTC. |
| `eventId`, `eventTime` and the misspelt `bloUrl` were in the types. | Removed: Alfred never delivered them on a socket. |
| `tagId` and `tagName` were `string \| null`. | `tag_id` and `tag_name` can also be missing from the payload. Test with `event.tag_id == null`, not `=== null`. |

`AlfredRealTimeClient` has the same methods. Subscriptions, `AlfredEvent` and the connection handling did not change. Compare `event.event_name`, not `event.eventName`, in your callbacks.

### Webhooks

New in version 2: the types `WebhookDelivery`, `WebhookUrlVerification` and the functions `isUrlVerification` and `urlVerificationResponse` help you receive events at your own URL. See [webhooks](webhooks.md).

### Account

| Version 1 | Version 2 |
| --- | --- |
| `whoAmI` keys `companyId`, `companyName`, `appId`, `appName`, `userId`, `userName`, `lastName`, `authenticationType`, `requestOriginIpAddress` | `company_id`, `company_name`, `app_id`, `app_name`, `user_id`, `user_name`, `last_name`, `authentication_type`, `request_origin_ip_address` (`roles`, `status` and `name` are the same) |
| The result had a hidden `data` property that pointed to itself. | Removed. Read the fields on the result. |
| `appId`, `appName` and `userId` were optional. | They are always present (all-zero ids and empty strings when they do not apply). |

New methods: `ping`, `status`, `registerWebhook` and `cloudInfo`. See [account](account.md).

### Lists of values are enums

Version 1 typed a job's stage, a file's status and similar fields as plain text, and only event names had an enum (`AlfredEvent`). Version 2 exports an enum for every fixed list: `JobStage`, `FileStatus`, `SessionStatus`, `JobView`, `JobPriority`, `ClassificationStatus`, `Environment` and the others in [enums.md](enums.md). The REST API and real-time events use the same ones.

Comparisons and options keep working: a member's value is the text Alfred sends, so `job.stage === "completed"`, `{ view: "full" }` and `Configuration.v1("production")` still compile and behave as before. Move to the members as you touch the code, starting with state comparisons, because the compiler catches a misspelt member and cannot catch a misspelt string:

```ts
import { JobStage, SessionStatus } from "@tagshelf/alfred";

const job = await client.jobs.get(jobId);
if (job.stage === JobStage.Completed) console.log("done");

const session = await client.sessions.get(sessionId);
if (session.status !== SessionStatus.Open) console.log("this session cannot take more files");
```

One thing to change: a variable annotated with the `Environment` type. In version 1 `Environment` was the union `"staging" | "production"`, so `const env: Environment = "staging"` compiled. It is an enum now, and that line needs a member, or the `Choice` helper when the value arrives as text:

```ts
import { Configuration, Environment } from "@tagshelf/alfred";
import type { Choice } from "@tagshelf/alfred";

const fixed: Environment = Environment.Staging;
const fromSettings: Choice<Environment> = process.env.ALFRED_ENV === "staging" ? "staging" : "production";

const configuration = Configuration.v1(fromSettings);
console.log(fixed, configuration.baseURL);
```

## New areas

There is nothing to migrate in these, because version 1 did not have them: `client.tags` (document types, [document-types](document-types.md)), `client.search` ([search](search.md)) and `client.sources` (remote sources, [sources](sources.md)).

## Before and after

The version 1 snippets are marked `js` because they do not compile against version 2.

### Reading a job

Version 1:

```js
const job = await client.jobs.get(jobId, { view: "full" });
console.log(job.fileSourcesCount, job.correlationId, job.fileUrls);
for (const file of job.files ?? []) {
  console.log(file.fileName, file.tagName, file.isResultReady);
}
```

Version 2:

```ts
import { JobView } from "@tagshelf/alfred";

const job = await client.jobs.get(jobId, { view: JobView.Full });
console.log(job.file_sources_count, job.correlation_id, job.file_urls);
for (const file of job.files ?? []) {
  console.log(file.file_name, file.tag_name, file.is_result_ready);
}
```

### Uploading a file into a session and creating the job

Version 1:

```js
const { sessionId } = await client.sessions.create();
const { fileId } = await client.files.uploadFile({
  sessionId,
  file: { buffer, originalName: "invoice-1042.pdf", mimetype: "application/pdf" },
  metadata: { customer_id: "C-77" },
});
const { jobId } = await client.jobs.create({ sessionId, correlationId: "erp:INV-1042" });
```

Version 2:

```ts
const { session_id } = await client.sessions.create();
const { file_id } = await client.files.uploadFile({
  session_id,
  file: { buffer, original_name: "invoice-1042.pdf", mimetype: "application/pdf" },
  metadata: { customer_id: "C-77" },
});
const { job_id } = await client.jobs.create({ session_id, correlation_id: "erp:INV-1042" });
```

In version 1, a later `files.get(fileId)` returned `metadata` as `{ customerId: "C-77" }`. In version 2 it returns `{ customer_id: "C-77" }`, as you sent it.

### Handling a real-time event

Version 1:

```js
realtime.onJobEvent((event) => {
  if (event.eventName === "alfred_event_job_finished") {
    console.log(event.jobId, event.updateDate.toISOString());
  }
});
```

Version 2:

```ts
import { AlfredEvent } from "@tagshelf/alfred";

realtime.onJobEvent((event) => {
  if (event.event_name === AlfredEvent.JobFinished) {
    console.log(event.job_id, new Date(event.update_date).toISOString());
  }
});
```

The date is the change that the compiler reports as "property does not exist" (a string has no `toISOString`). If you compared two dates with `<` or `getTime()`, wrap each in `new Date(...)`.

## A suggested order

1. Install version 2 on a branch and run `npx tsc --noEmit`. Fix by area, using the tables above: sessions, files, jobs, data points, classification, account.
2. Fix the real-time handlers next. The names and the dates are compile errors, so the compiler finds them. Take care with `tag_id` and `tag_name`, which can be missing or `null`.
3. Search your plain JavaScript files for the old names. Search for the specific names in the tables (`fileSourcesCount`, `isResultReady`, `sessionId`, `eventName`). Do not run a global replace of a name that is also yours: `correlationId` is the name of `error.correlationId` and of your own variables, and `jobId` and `fileId` are parameter names that stay.
4. Review code that reads your own `metadata` keys and validation blocks ([Keys you own](#keys-you-own) and [Data points](#data-points)). The compiler cannot find these.
5. Run your tests with `node --throw-deprecation`. Replace each old option spelling the run reports, until it passes. These still work in version 2, so this step can follow the release.
6. Run against staging (`Configuration.v1(Environment.Staging)`) before you deploy.

## What did not change

- Method names, class names and accessors: `client.sessions`, `client.files`, `client.jobs`, `client.dataPoints`, `client.classifications`, `client.accounts`, `AlfredRealTimeClient`.
- Positional parameters such as `fileId`, `jobId`, `sessionId` in `sessions.get(sessionId)` and `tagId`.
- The configuration: `Configuration.v1("production")` (now also `Configuration.v1(Environment.Production)`), `apiKey`, `oauth`, `hmac`, `timeout`, `maxRetries`, `baseURL`, `realTimeURL`, and the `ALFRED_API_KEY` variable.
- The error classes and their properties (`status`, `correlationId`, `retryAfter`, `maxBytes`), and which errors each call throws. See [errors](errors.md).
- Timeouts and retries: only reads are retried, with the same defaults. See [configuration](configuration.md).
- The real-time methods (`onJobEvent`, `onFileEvent`, `on`, `off`, `waitUntilConnected`, the connection callbacks) and the `AlfredEvent` names.
- The supported Node versions and the package format: Node 18 or newer, CommonJS. See [compatibility](compatibility.md).
- The Alfred API itself. Version 2 talks to the same endpoints.

## See also

- [Documentation index](README.md)
- [Compatibility](compatibility.md#versioning): what counts as a breaking change
- The "Changed in version 2" notes at the end of each area's page, which give the reasons
