# Jobs

A job is one submission to Alfred: the files of a session (see [sessions](sessions.md)), processed together. The jobs area of the SDK creates a job from a session, reads one job or a page of jobs, cancels and restarts a job, checks its remote sources, and re-runs chosen files of a job. This page describes the SDK against Alfred 1.130.0 and later, and notes where an older Alfred behaves differently.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const jobs = client.jobs;
```

The examples below use `client` and `jobs` from this snippet. See [authentication](authentication.md) and [configuration](configuration.md) for other ways to build a client.

Every field and option on this page uses the name the Alfred API uses, which is snake_case (`file_sources_count`, `page_size`). The SDK returns answers exactly as Alfred sends them. Method names, the `jobId` parameter and error properties stay camelCase.

The types are exported from the package: `JobSummary`, `JobFull`, `JobFile`, `JobPage`, `JobView`, `JobStage`, `JobPriority`, `JobFullPriority`, `JobExcludableField`, `SortDirection`, `BulkFileOperationName`, `FileStatus`, `FileGroupRole`, `CreateJob`, `CreateJobResult`, `GetJobOptions`, `ListJobsOptions`, `RestartJobOptions`, `RestartJobResult`, `CancelJobResult`, `CheckJobSourcesResult`, `BulkFileOperation` and `BulkFileOperationResult`.

## Summary and full view

A job comes in two sizes.

- The summary is the default. It holds the stage, the file counts and a few flags. It costs the same for a job of one file as for a job of ten thousand files.
- The full view is the complete record: files, metadata, file URLs and error messages. Ask for it with `view: JobView.Full`.

Who may ask for the full view: an API key, a user with the Account Admin role, or a platform Admin. Anyone else gets HTTP 403 (`PermissionError`). Alfred never answers with a summary instead.

`jobs.get()` and `jobs.getAll()` send no `view` unless you pass one, so Alfred's default (summary) applies.

### Summary fields

Type: `JobSummary`.

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Job id. |
| `correlation_id` | string | yes | Your reference for the job; `""` when there is none. See [Correlation ids](#correlation-ids). |
| `stage` | `JobStage` | yes | Where the job is. See [Job stages](#job-stages). |
| `channel` | string | yes | Channel the job came through, for example `api`. |
| `priority` | `JobPriority` | yes | `low`, `normal`, `high` or `urgent`, in lowercase. |
| `user_name` | string | yes | User or application that created the job. |
| `file_sources_count` | number | yes | Number of file sources (uploaded files or remote URLs). |
| `file_count` | number | yes | Number of files the job holds now. |
| `finished_files` | number | yes | Files that finished processing. |
| `has_failed_files` | boolean | yes | At least one file failed. |
| `failed_files_count` | number | yes | Number of failed files. |
| `has_confirmation_required_files` | boolean | yes | At least one file waits for a person to confirm it. |
| `confirmation_required_files_count` | number | yes | Number of such files. |
| `retries` | number | yes | Retries so far. |
| `exceeded_retries` | boolean | yes | The job used up its retries. |
| `merge` | boolean | yes | The files are merged into one document. |
| `decompose` | boolean | yes | PDFs are split into pages. |
| `propagate_metadata` | boolean | yes | The job's metadata is copied to every file. |
| `creation_date` | string | yes | ISO 8601, UTC. |
| `update_date` | string | yes | ISO 8601, UTC. |
| `start_date` | string | no | ISO 8601, UTC. Left out until the job starts. |

### Full view fields

Type: `JobFull`.

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id`, `correlation_id`, `stage`, `channel`, `user_name` | | yes | As in the summary. |
| `file_sources_count`, `file_count`, `finished_files`, `retries`, `exceeded_retries` | | yes | As in the summary. |
| `merge`, `decompose`, `propagate_metadata`, `has_failed_files` | | yes | As in the summary. |
| `creation_date`, `update_date` | string | yes | As in the summary. |
| `start_date` | string | no | As in the summary. |
| `priority` | `JobFullPriority` | yes | `Low`, `Normal`, `High` or `Urgent`, capitalised. |
| `cancellation_reason` | string | yes | Why the job was canceled; `""` when it was not. |
| `last_canceled_by` | string | yes | Who canceled it last; `""` when nobody did. |
| `last_cancellation_date` | string | no | When it was canceled last. |
| `company_id` | string | yes | Id of your workspace (tenant). |
| `bulk_id` | string | no | Bulk operation that created the job. |
| `deferred_session_id` | string | no | Session the job was created from. |
| `source`, `container`, `remote_file_name` | string | yes | Where remote input came from; `""` when the job has none. |
| `parent_file_prefix` | string | yes | Folder name put before the pages of split files; `""` when none. |
| `metadata` | string | yes | The metadata sent with the job, as JSON text. `""` when there is none or when you excluded it. |
| `total_file_count` | number | yes | Files including those created by splitting. |
| `metadata_objects_count` | number | yes | Number of metadata objects sent with the job. |
| `files` | `JobFile[]` | no | The job's files. Left out when excluded. |
| `cancel_count`, `restart_count`, `cached_restart_count`, `redownload_restart_count` | number | yes | How often the job was canceled and restarted (the last two split restarts by whether they downloaded again). |
| `restarted_by` | string | yes | Who restarted it last; `""` when nobody did. |
| `restarted_at` | string | no | When it was restarted last. |
| `file_urls` | string[] | no | URLs of the files. Left out when excluded. |
| `error_messages` | string[] | no | Errors recorded for the job. Left out when excluded. |
| `remote_sources_available` | boolean | no | Whether remote sources could be downloaded when last checked. Left out when the job has no remote URLs. |
| `unavailable_source_urls` | string[] | no | Sources that could not be downloaded. |
| `has_broken_input_sources` | boolean | yes | Some input source can no longer be read. |

Each entry of `files` is a `JobFile`:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | File id. |
| `creation_date`, `update_date` | string | yes | ISO 8601, UTC. |
| `file_name`, `content_type` | string | yes | Name and MIME type. |
| `tag_name` | string | yes | Name of the document type; `""` before classification. |
| `is_parent` | boolean | yes | The file was split into pages or children. |
| `is_children` | boolean | yes | The file is a page or child of a parent. |
| `group_role` | `FileGroupRole` | yes | `standalone`, `virtual` (a grouped document) or `member` (a page of one). |
| `group_id` | string | no | Group the file belongs to. |
| `parent_id` | string | no | Parent of a child file. |
| `is_processing_unit` | boolean | yes | The file is classified and extracted in its own right: not a split parent and not a member of a group. |
| `is_result_ready` | boolean | yes | An automated result exists; review may still be pending. |
| `status` | `FileStatus` | yes | Where the file is. One of `uploaded`, `metadata`, `pre_processing`, `pre_processed`, `decomposing`, `decomposed`, `transforming`, `transformed`, `classifying`, `classified`, `indexing`, `indexed`, `extracting`, `extracted`, `confirmation_required`, `confirmation_submitted`, `confirmed`, `finished`, `re_tagged`, `tag_removed`, `failed_classification`, `deleted`, `duplicate`, `waiting_to_be_sent_to_third_party`, `sent_to_third_party`, `re_queued`, `failed_extraction`, `failed_to_send_to_third_party`, `failed_file_operation`, `failed_transformation`, `failed_job`, `canceled_job`, `requeued_for_extraction`, `pending_job_validation`, `preparing`, `prepared`, `password_required`. |
| `is_reextracting` | boolean | yes | The file is queued to be extracted again. |

### Differences between the two views

- `priority` is lowercase in the summary (`JobPriority.High` is `high`) and capitalised in the full view (`JobFullPriority.High` is `High`). The SDK passes each as sent. Compare each with its own enum, or case-insensitively if you read both.
- The full view has no `failed_files_count`, `has_confirmation_required_files` or `confirmation_required_files_count`. Use `has_failed_files` and the `status` of each file.
- `metadata` exists only in the full view. It is a JSON text string, as Alfred sends it. The SDK does not parse it: call `JSON.parse` when you need an object, and guard for `""`.
- Alfred sends a text field with no value as `""`, and leaves out any other field with no value. Test text fields such as `correlation_id` and `last_canceled_by` for emptiness, not for a missing key.
- In a page with `view: JobView.Full`, items are full views without `files`, `file_urls` and `error_messages`, and without `last_cancellation_date`, `remote_sources_available` and `unavailable_source_urls`. `last_canceled_by` is `""`. `metadata` is included. Read the single job for the rest.

Changed in version 2: the lists of values (`JobStage`, `JobPriority`, `JobFullPriority`, `FileStatus`, `FileGroupRole`) are enums; plain text still compiles. Every field name above was camelCase in version 1 (`fileSourcesCount`, `companyId`). `correlation_id`, `tag_name`, `last_canceled_by` and `metadata` were typed as optional and are always present (`""` when empty). `group_role`, `is_processing_unit` and `is_result_ready` were typed as optional and are always present. A job's `metadata` text was never parsed and still is not.

## Job stages

Compare with the `JobStage` enum (`JobStage.Completed` is `completed`); every member is listed in [enums.md](enums.md).

`stage` is one of: `queued`, `started`, `downloading`, `downloaded`, `uploading`, `uploaded`, `in_progress`, `completed`, `failed`, `invalid`, `canceled`, `syncing`, `synced`, `in_revision`, `waiting_to_be_sent_to_third_party`, `sent_to_third_party`, `pre_completion`, `draft`, `expired`, `canceling`, `restarting`.

`completed`, `failed`, `invalid`, `canceled` and `expired` end a job unless someone restarts it. `canceling` and `restarting` are on the way to another stage.

`JobStage`, `JobPriority`, `JobFullPriority`, `FileStatus` and `FileGroupRole` are enums that list the values Alfred sends today, and the fields also accept any other text. Alfred can add a value in a later release, so handle a value you do not recognise (a `default` branch in a `switch`) instead of assuming the list is complete.

## Methods

### create

Turns the files of an open session into a job.

`jobs.create(job)`

| Option | Type | Required | Meaning |
|---|---|---|---|
| `session_id` | string | yes | Id of the session that holds the files. Alfred refuses a request without it. |
| `propagate_metadata` | boolean | no | Copy the job's metadata to every file. |
| `merge` | boolean | no | Merge the files into one document. Needs at least two files. Cannot be combined with `decompose`. |
| `decompose` | boolean | no | Split PDFs into pages. |
| `metadata` | object or array | no | One object, or one object per file. Sent exactly as you give it. |
| `channel` | string | no | Channel to record. Alfred uses `api` when you send none. |
| `parent_file_prefix` | string | no | Folder name put before the pages of split files. Alfred reads it only with `decompose`. |
| `page_rotation` | number | no | Rotation of split pages. Alfred reads it only with `decompose`. |
| `correlation_id` | string | no | Your reference. See [Correlation ids](#correlation-ids). |
| `password` | string | no | Password for protected PDF, zip or Office files. See below. |
| `priority` | `JobPriority` | no | `low`, `normal`, `high` or `urgent`. A workspace setting, when configured, overrides it. Alfred ignores a value it does not know. |

The keys of `metadata` reach Alfred unchanged. The SDK renames only the option names listed above, never anything inside `metadata`.

Returns `CreateJobResult` (HTTP 202):

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `job_id` | string | yes | Id of the new job. |
| `correlation_id` | string | yes | The correlation id you sent; `""` when you sent none. |

```ts
const { job_id } = await jobs.create({
  session_id: "0f767925-b464-4ffa-b621-1a0aeacac256",
  channel: "api",
  correlation_id: "erp:invoice:INV-1042",
  metadata: [{ invoice_id: "INV-1042" }],
});
```

Errors: `BadRequestError` (400) with Alfred's reason in `error.message` when it refuses the request. The reasons include: no `session_id`, a session that does not exist, belongs to another workspace, was already used or has expired (Alfred gives all four the same message), a session without files, `merge` together with `decompose`, metadata that is not an object or array or does not match the number of files, a `correlation_id` that is not a string or is longer than 512 characters, and a refused `password`. Nothing is created when Alfred refuses. See [errors](errors.md).

#### Password-protected files

Send the password of protected PDFs, zip archives and Office files as `password` when you create the job, not with each uploaded file. One password applies to every file of the job. Where the feature is off, or the value is not usable, Alfred answers 400 with the reason; it never accepts the request and drops the password. A protected file whose job has no working password ends with the status `password_required`.

Changed in version 2:

- Options are snake_case. The version 1 spellings `sessionId`, `propagateMetadata`, `parentFilePrefix`, `pageRotation` and `correlationId` still work, with a deprecation warning, and stop working in version 3.
- `session_id` is required in the type. Version 1 typed it as optional, but Alfred always refused a request without it.
- `container`, `file_name` and `file_names` are removed from the type. Alfred reads them only for jobs that come from a remote source, and a job created from a session cannot have one, so they never had an effect. If you still send `container`, `fileName`, `fileNames` (or the snake_case names), the SDK forwards them as version 1 did.
- `CreateJobResult` is `job_id` and `correlation_id`. In version 1 it was `jobId` and `correlationId`.

### get

Reads one job.

`jobs.get(jobId, options?)`

| Parameter | Type | Meaning |
|---|---|---|
| `jobId` | string | The job. A blank value, `.` or `..` throws before any request. |
| `options.view` | `JobView` (`"summary"` or `"full"`) | Nothing is sent when you leave it out, and Alfred answers with the summary. |
| `options.exclude` | array of `JobExcludableField` or comma-separated string | Collections to leave out of the full view: `files`, `metadata`, `file_urls`, `error_messages`. Alfred ignores names it does not know. Dropping `files` also saves Alfred from reading them. It has no effect on a summary. |

The return type follows the call: a summary request (no `view`, or `view: JobView.Summary`) is typed `JobSummary`, `view: JobView.Full` is typed `JobFull`, and a `GetJobOptions` value whose view is only known at run time is typed `JobSummary | JobFull`. The field tables are above.

```ts
import { JobExcludableField, JobView } from "@tagshelf/alfred";

const summary = await jobs.get("6f1c2d3e-0000-4000-8000-000000000001");
console.log(summary.stage, summary.finished_files, "/", summary.file_count);

const job = await jobs.get("6f1c2d3e-0000-4000-8000-000000000001", {
  view: JobView.Full,
  exclude: [JobExcludableField.FileUrls, JobExcludableField.ErrorMessages],
});
for (const file of job.files ?? []) console.log(file.file_name, file.status);
const metadata = job.metadata ? JSON.parse(job.metadata) : {};
```

The SDK checks the shape of the answer and throws an `Error`, without returning wrong data, when the server answers with the other view or with a record from before the views existed. Alfred versions before 1.130.0 send the full record whatever you ask; asking for the summary then throws with the message `This server did not return a job summary. Use jobs.get(id, { view: JobView.Full }).`

Errors:

| Error | Status | Cause |
|---|---|---|
| `BadRequestError` | 400 | `view` is not `summary` or `full`. |
| `PermissionError` | 403 | `view: JobView.Full` without the Account Admin role (an API key has it). |
| `NotFoundError` | 404 | The job does not exist or belongs to another workspace. |

Changed in version 2:

- `fileUrls` and `errorMessages` are now `file_urls` and `error_messages` in the answer, and `exclude` accepts those names. The SDK translates them to the tokens Alfred reads (`fileUrls`, `errorMessages`). Version 1 strings such as `"fileUrls,errorMessages"` are passed through as written and still work. Alfred reads the tokens in any case.
- `metadata` is typed as a string that is always present (`""` when empty or excluded). Version 1 typed it as optional.

### getAll

Reads one page of your jobs.

`jobs.getAll(options?)`

| Option | Type | Meaning |
|---|---|---|
| `page` | number | Page number, from 1. |
| `page_size` | number | Jobs per page, 10 to 100. Alfred uses 10 when you send none. |
| `sort_direction` | `SortDirection` (`"ASC"` or `"DESC"`) | Order by update date. `DESC` (newest first) when you send none. |
| `start_date` | string or `Date` | First day to include. |
| `end_date` | string or `Date` | Last day to include. Needs `start_date`. |
| `correlation_id` | string | Only jobs with exactly this id (case-sensitive). |
| `channel` | string | Only jobs of this channel. Combines with `correlation_id`. |
| `view` | `JobView` (`"summary"` or `"full"`) | Summary items by default. |

An option you leave out is not sent. A `Date` is sent as its UTC calendar date (`YYYY-MM-DD`). A string is sent as given. A page or page size you give is sent under both of its names, `page` and `currentPage`, `page_size` and `pageSize`: Alfred 1.130.0 and later read `page` and `page_size`, and older versions read only `currentPage` and `pageSize`. On a new server the new names win.

Returns a `JobPage`:

| Field | Type | Meaning |
|---|---|---|
| `items` | array | `JobSummary` items, or `JobFull` items (without the collections listed above) with `view: JobView.Full`. Empty when there are none. |
| `page` | number | The page returned. |
| `page_size` | number | Jobs per page. |
| `total` | number | Jobs that match the filters, across all pages. |
| `has_more` | boolean | `page * page_size < total`. |

```ts
const page = await jobs.getAll({ page: 1, page_size: 25, channel: "api" });
console.log(page.total, "jobs;", page.items.length, "on this page");
```

Alfred's rules for the filters. It answers 400 (`BadRequestError`) with the text in `error.message`:

| Rule | Message |
|---|---|
| Page is 1 or more | `Invalid page number. Page must be 1 or greater.` |
| Page size is 10 to 100 | `Invalid page size. Must be between 10 and 100.` |
| Sort direction is `ASC` or `DESC` | `Invalid sort direction. Must be 'ASC' or 'DESC'.` |
| Dates have no time part | `Time components are not supported. Please provide dates only (e.g., 2025-01-15).` |
| `end_date` needs `start_date` | `Start date is required when end date is provided.` |
| No dates in the future | `Start date cannot be in the future.` and `End date cannot be in the future.` |
| Start is not after end | `Start date cannot be after end date.` |

A `correlation_id` longer than 512 characters is also refused with 400, and so is an unknown `view`. `view: JobView.Full` without the Account Admin role is 403 (`PermissionError`). Dates cover whole UTC days; with only `start_date` the range runs to the end of today.

An Alfred older than 1.130.0 answers with `{ result, total, is_empty }`. The SDK converts that shape into the page above for summaries. It throws for `view: JobView.Full` on such a server, because that server cannot list full views.

Changed in version 2:

- Options are snake_case. `pageSize`, `sortDirection`, `startDate`, `endDate` and `correlationId` still work, with a deprecation warning, and stop working in version 3.
- The page is `items`, `page`, `page_size`, `total`, `has_more`. Version 1 had `pageSize` and `hasMore`.

### Paging through all jobs

```ts
import type { JobSummary, ListJobsOptions } from "@tagshelf/alfred";

async function* allJobs(
  filters: Omit<ListJobsOptions, "page" | "page_size" | "view"> = {}
): AsyncGenerator<JobSummary> {
  for (let page = 1; ; page++) {
    const result = await jobs.getAll({ ...filters, page, page_size: 100 });
    for (const job of result.items) yield job;
    if (!result.has_more) return;
  }
}

for await (const job of allJobs({ channel: "api", start_date: "2026-11-01" })) {
  console.log(job.id, job.stage);
}
```

New jobs move the newest-updated-first order while you walk it, so a job can show up on two pages or be missed. When that matters, filter with `start_date` and `end_date` on days that are over, so the set does not change while you read it.

### cancel

Cancels a job.

`jobs.cancel(jobId)`

Returns `{ canceled: boolean }`. `canceled: false` means Alfred did not cancel the job, for example because it is restarting. Alfred takes no cancellation reason.

```ts
const { canceled } = await jobs.cancel("6f1c2d3e-0000-4000-8000-000000000001");
if (!canceled) console.log("The job was not canceled");
```

Errors: `PermissionError` (403) when the caller may not cancel the job, `NotFoundError` (404) when the job is not available to the caller.

### restart

Restarts a job.

`jobs.restart(jobId, options?)`

| Option | Type | Meaning |
|---|---|---|
| `redownload_remote_files` | boolean | Download the remote files again instead of reusing the stored copies. Defaults to `false`. |

Returns `{ restarted: boolean }`. `restarted: false` means the job cannot be rerun.

```ts
const { restarted } = await jobs.restart("6f1c2d3e-0000-4000-8000-000000000001", {
  redownload_remote_files: true,
});
```

Alfred can refuse a restart. The refusal is an error, and the body has `restarted: false`, `refused: true`, a `reason` and a `message`. The SDK puts the reason on `error.reason`.

| Error | Status | `error.reason` | Cause |
|---|---|---|---|
| `ConflictError` | 409 | `sources-missing` | A restart that downloads the files again found that the sources are gone. `error.data.missing_sources` lists the URLs. It can work later if the sources come back. |
| `BadRequestError` | 400 | `csv-requires-ingestor`, `office-requires-ingestor`, `image-requires-ingestor`, `csv-merge-not-allowed` or `password-requires-ingestor` | The job's files or options need a pipeline the job is not on. |
| `PermissionError` | 403 | | The caller may not restart the job. |
| `NotFoundError` | 404 | | The job is not available to the caller. |

Changed in version 2: the option is `redownload_remote_files`. `redownloadRemoteFiles` still works, with a deprecation warning.

### checkSources

Checks whether the remote sources of a job can still be downloaded.

`jobs.checkSources(jobId)`

| Field | Type | Meaning |
|---|---|---|
| `available` | boolean | Every source can be downloaded. |
| `unavailable_urls` | string[] | The URLs that cannot. `[]` when all can. |

```ts
const check = await jobs.checkSources("6f1c2d3e-0000-4000-8000-000000000001");
if (!check.available) console.log("Unreachable:", check.unavailable_urls ?? []);
```

Errors: `NotFoundError` (404, empty body) when the job does not exist or belongs to another workspace.

Changed in version 2: `unavailableUrls` is now `unavailable_urls`.

### bulkFileOperation

Runs extraction again (`reextract`) or the whole pipeline again (`reprocess`) on files you choose from one job.

`jobs.bulkFileOperation(jobId, operation)`

| Field of `operation` | Type | Required | Meaning |
|---|---|---|---|
| `op` | `BulkFileOperationName` (`"reextract"` or `"reprocess"`) | yes | The operation. Alfred ignores case and surrounding spaces. |
| `file_ids` | string[] | no | Files of the job to act on. An empty or missing list does nothing and answers `{ results: [] }`. A file that is not in the job is skipped. |
| `request_review` | boolean | no | Hold every affected file for human review, whatever its document type's validation settings say. Defaults to `false`. |

Alfred answers in one of two shapes. Tell them apart with `"operation_id" in result`.

Done within the request (HTTP 200), `BulkFileOperationDone`:

| Field | Type | Meaning |
|---|---|---|
| `results` | array | One entry per requested file. |

Run in the background (HTTP 202), `BulkFileOperationAccepted`. Alfred does this for workspaces that run bulk operations in the background. The accepted files are processed after the answer.

| Field | Type | Meaning |
|---|---|---|
| `operation_id` | string | Id of the background operation. |
| `accepted` | number | Files accepted. |
| `results` | array | Only the files refused up front. Accepted files are not listed. |

Each entry of `results`:

| Field | Type | Meaning |
|---|---|---|
| `id` | string | File id. |
| `outcome` | `BulkFileOutcome` | `done` (queued), `skipped` (not eligible for the operation, or not in this job) or `failed` (the operation raised an error). |
| `reason` | string | Why a file was skipped or failed; `""` when it is `done`. |

```ts
import { BulkFileOperationName, BulkFileOutcome } from "@tagshelf/alfred";

const result = await jobs.bulkFileOperation("6f1c2d3e-0000-4000-8000-000000000001", {
  op: BulkFileOperationName.Reextract,
  file_ids: ["a1b2c3d4-0000-4000-8000-000000000001"],
});
if ("operation_id" in result) {
  console.log("Running in the background:", result.operation_id, result.accepted);
}
for (const file of result.results) {
  if (file.outcome !== BulkFileOutcome.Done) console.log(file.id, file.outcome, file.reason);
}
```

Who may use each operation. Alfred checks a separate permission for each: `file.reextract` for `reextract` and `file.reprocess` for `reprocess`. Users hold them through their roles. For an API key, the permission rules Alfred ships (release 1.128.4) admit `reextract` and refuse `reprocess` by design, so expect a `PermissionError` when an API key asks for `reprocess`. That rule lives in a database script the Alfred operator applies, so confirm it against your environment before you rely on it.

Errors:

| Error | Status | Cause |
|---|---|---|
| `BadRequestError` | 400 | `op` is neither `reextract` nor `reprocess` (`Unsupported operation. Use 'reprocess' or 'reextract'.`). |
| `ConflictError` | 409 | Another operation is running on the job and nothing was started. `error.data.operation_id` names it. Try again when it finishes. |
| `PermissionError` | 403 | The caller may not run the operation. |
| `NotFoundError` | 404 | The job is not available to the caller. |

This method is new in version 2. Each file also goes through its own eligibility check: for example, `reextract` skips a file that never reached extraction, and the `reason` says so.

## Correlation ids

A correlation id ties a job to something in your own system, such as an invoice or an email. Send it as `correlation_id` in `create`, read it back with `get`, and search with `getAll({ correlation_id })`.

- At most 512 characters after trimming. Surrounding spaces are removed, and a blank value means none.
- Opaque and case-sensitive. Alfred never changes or makes one up, and the filter is an exact match, not a prefix search.
- Not unique. Several jobs can share one id, and Alfred does not deduplicate on it.
- Not unique across producers either. Prefix it with the source system, for example `erp:invoice:INV-1042`.
- Fixed when the job is created. Updates and retries keep the saved value.

```ts
await jobs.create({
  session_id: "0f767925-b464-4ffa-b621-1a0aeacac256",
  correlation_id: "erp:invoice:INV-1042",
});

const page = await jobs.getAll({
  correlation_id: "erp:invoice:INV-1042",
  channel: "api",
});
for (const job of page.items) console.log(job.id, job.stage);
```

Where the correlation id appears:

| Where | How |
|---|---|
| `jobs.create`, `files.upload` | You send it as the `correlation_id` option. The answer returns it. |
| `jobs.get`, `jobs.getAll` | `correlation_id` on the job, in the summary and in the full view. |
| `jobs.getAll({ correlation_id })` | Filter. Exact match. |
| Real-time job events and webhook deliveries of job events | `correlation_id` on every job event. Missing or `null` when the job has none. See [realtime.md](realtime.md#job-events). |
| `classifications.create`, `classifications.createFromFile` | The request's own `correlation_id`, returned in the answer. See [classification.md](classification.md). |

File events and file details do not carry the correlation id, because it belongs to the job. They carry `job_id`. Read the job when you need the correlation id of a file.

With events you can match a job to your own record without polling:

```ts
import { AlfredEvent, AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";
import type { FileDoneEvent, JobFinishedEvent } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY ?? ""
);

// A job event carries the correlation id.
realtime.on<JobFinishedEvent>(AlfredEvent.JobFinished, (event) => {
  if (event.correlation_id === "erp:invoice:INV-1042") {
    console.log("invoice INV-1042 was processed by job", event.job_id);
  }
});

// A file event carries the job id. Read the job for its correlation id.
realtime.on<FileDoneEvent>(AlfredEvent.FileDone, async (event) => {
  if (!event.job_id) return;
  const job = await jobs.get(event.job_id);
  console.log(event.file_id, "belongs to", job.correlation_id);
});
```

## Waiting for a job to finish

Poll with the summary. It is cheap and has the stage. Stop on `completed`, `failed`, `invalid`, `canceled` or `expired`, which are `JobStage.Completed`, `JobStage.Failed`, `JobStage.Invalid`, `JobStage.Canceled` and `JobStage.Expired`.

```ts
import { JobStage } from "@tagshelf/alfred";

const finished = new Set<string>([
  JobStage.Completed,
  JobStage.Failed,
  JobStage.Invalid,
  JobStage.Canceled,
  JobStage.Expired,
]);

async function waitForJob(jobId: string, intervalMs = 5000, timeoutMs = 600000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await jobs.get(jobId);
    if (finished.has(job.stage)) return job;
    if (Date.now() > deadline) throw new Error(`Job ${jobId} did not finish in time.`);
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
```

To learn about changes without polling, see [realtime](realtime.md) and [webhooks](webhooks.md).

## See also

- [sessions](sessions.md): open a session and upload the files a job is made from.
- [files](files.md): read, re-extract and re-process a single file.
- [errors](errors.md): the error classes the methods throw.
- [realtime](realtime.md) and [webhooks](webhooks.md): job events.
