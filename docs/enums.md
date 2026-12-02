# Enums

Alfred describes states with fixed lists of text values: a job's stage is `completed`, a file's status is `finished`, a session is `open`. The library exports an enum for each list, so your code names a value instead of quoting it. A misspelt member does not compile, and your editor lists the choices.

This page lists every enum and its values. Each area's own page explains what the values mean.

## Using them

Import an enum from the package and compare with its members:

```ts
import { AlfredClient, Configuration, Environment, JobStage } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const job = await client.jobs.get("0f767925-b464-4ffa-b621-1a0aeacac256");
if (job.stage === JobStage.Completed) {
  console.log("done");
} else if (job.stage === JobStage.Failed || job.stage === JobStage.Invalid) {
  console.log("did not finish:", job.stage);
}
```

The same enums serve the REST API and real-time events. A job's stage is a `JobStage` in the answer of `jobs.get` and in a stage update event, and a file's status is a `FileStatus` in both:

```ts
import { AlfredEvent, AlfredRealTimeClient, Configuration, Environment, FileStatus, JobStage } from "@tagshelf/alfred";
import type { FileStatusUpdateEvent, JobStageUpdateEvent } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY ?? ""
);

realtime.on<JobStageUpdateEvent>(AlfredEvent.JobStageUpdate, (event) => {
  if (event.stage === JobStage.InRevision) console.log(event.job_id, "is waiting for review");
});

realtime.on<FileStatusUpdateEvent>(AlfredEvent.FileStatusUpdate, (event) => {
  if (event.file_status === FileStatus.Finished) console.log(event.file_id, "is finished");
});
```

Options take them too:

```ts
import { JobPriority, JobView, SortDirection } from "@tagshelf/alfred";

const full = await client.jobs.get("0f767925-b464-4ffa-b621-1a0aeacac256", { view: JobView.Full });
const page = await client.jobs.getAll({ sort_direction: SortDirection.Desc });
await client.jobs.create({
  session_id: "5a0c7b0e-5a5c-4d8e-9d3c-0d6b3a0f8f11",
  priority: JobPriority.High,
});
```

## How they are typed

An enum member is the text Alfred uses, so `JobStage.Completed === "completed"` is `true`. Nothing is converted on the way in or out, and what you log or store is Alfred's own value.

- **Values Alfred sends** depend on the field. A job's `stage` and a file's `status` accept strings beyond the known members; use a `default` branch to handle an unfamiliar value. In a [classification response](classification.md), `error.code` and `input.mode` are open in the same way, but `status` and `input.kind` accept only their listed values.
- **Values you send** (options) are typed as the enum member or its text, and nothing else. `{ view: JobView.Full }` and `{ view: "full" }` both compile. `{ view: "everything" }` does not.
- **Plain text still compiles** in comparisons, so `job.stage === "completed"` keeps working. Prefer the member: the compiler cannot catch a typo inside a quoted string that is compared with an open list.
- **Existing type annotations still accept text.** For example, `const stage: JobStage = "completed"` and `const env: Environment = "staging"` both compile without a cast. `JobStage` also accepts a stage the server adds later; `Environment` still accepts only `"staging"` or `"production"`.

```ts
import { JobStage } from "@tagshelf/alfred";

const job = await client.jobs.get("0f767925-b464-4ffa-b621-1a0aeacac256");
switch (job.stage) {
  case JobStage.Completed:
    console.log("done");
    break;
  case JobStage.Failed:
  case JobStage.Invalid:
  case JobStage.Canceled:
  case JobStage.Expired:
    console.log("stopped:", job.stage);
    break;
  default:
    // Still running, or a stage this version of the library does not know yet.
    console.log("in progress:", job.stage);
}
```

To test a value against several members, keep them in a set or list typed as text. A `Set<JobStage>` would refuse `job.stage`, which can also be a value this version does not know:

```ts
import { JobStage } from "@tagshelf/alfred";

const ended = new Set<string>([
  JobStage.Completed,
  JobStage.Failed,
  JobStage.Invalid,
  JobStage.Canceled,
  JobStage.Expired,
]);

const job = await client.jobs.get("0f767925-b464-4ffa-b621-1a0aeacac256");
if (ended.has(job.stage)) console.log("the job ended as", job.stage);
```

In JavaScript the enums are plain objects, used the same way: `const { JobStage } = require("@tagshelf/alfred")`.

Two lists come in two spellings, because Alfred sends them differently in different places:

- A job's priority is lower case in the summary (`JobPriority`) and capitalised in the full view (`JobFullPriority`).
- The kind of a data point is snake_case on a document type (`TagDataPointFieldType`) and a .NET name in the data point definitions (`DataPointFieldType`).

Compare each field with the enum named in its page, or the comparison is always `false`.

## Jobs

Guide: [jobs.md](jobs.md).

### `JobStage`

The `stage` of a job in every answer of `client.jobs`, and `stage` and `previous_stage` in real-time job events.

| Member | Value |
| --- | --- |
| `JobStage.Queued` | `queued` |
| `JobStage.Started` | `started` |
| `JobStage.Downloading` | `downloading` |
| `JobStage.Downloaded` | `downloaded` |
| `JobStage.Uploading` | `uploading` |
| `JobStage.Uploaded` | `uploaded` |
| `JobStage.InProgress` | `in_progress` |
| `JobStage.Completed` | `completed` |
| `JobStage.Failed` | `failed` |
| `JobStage.Invalid` | `invalid` |
| `JobStage.Canceled` | `canceled` |
| `JobStage.Syncing` | `syncing` |
| `JobStage.Synced` | `synced` |
| `JobStage.InRevision` | `in_revision` |
| `JobStage.WaitingToBeSentToThirdParty` | `waiting_to_be_sent_to_third_party` |
| `JobStage.SentToThirdParty` | `sent_to_third_party` |
| `JobStage.PreCompletion` | `pre_completion` |
| `JobStage.Draft` | `draft` |
| `JobStage.Expired` | `expired` |
| `JobStage.Canceling` | `canceling` |
| `JobStage.Restarting` | `restarting` |

### `JobView`

The `view` option of `jobs.get` and `jobs.getAll`.

| Member | Value |
| --- | --- |
| `JobView.Summary` | `summary` |
| `JobView.Full` | `full` |

### `JobPriority`

The `priority` option of `jobs.create` and `files.upload`, and the `priority` of a job summary.

| Member | Value |
| --- | --- |
| `JobPriority.Low` | `low` |
| `JobPriority.Normal` | `normal` |
| `JobPriority.High` | `high` |
| `JobPriority.Urgent` | `urgent` |

### `JobFullPriority`

The `priority` of a job read with `view: JobView.Full`. Alfred capitalises it in that view, so it has an enum of its own.

| Member | Value |
| --- | --- |
| `JobFullPriority.Low` | `Low` |
| `JobFullPriority.Normal` | `Normal` |
| `JobFullPriority.High` | `High` |
| `JobFullPriority.Urgent` | `Urgent` |

### `JobExcludableField`

The `exclude` option of `jobs.get`.

| Member | Value |
| --- | --- |
| `JobExcludableField.Files` | `files` |
| `JobExcludableField.Metadata` | `metadata` |
| `JobExcludableField.FileUrls` | `file_urls` |
| `JobExcludableField.ErrorMessages` | `error_messages` |

### `SortDirection`

The `sort_direction` option of `jobs.getAll`.

| Member | Value |
| --- | --- |
| `SortDirection.Asc` | `ASC` |
| `SortDirection.Desc` | `DESC` |

### `BulkFileOperationName`

The `op` of `jobs.bulkFileOperation`.

| Member | Value | Notes |
| --- | --- | --- |
| `BulkFileOperationName.Reextract` | `reextract` | Runs extraction again. |
| `BulkFileOperationName.Reprocess` | `reprocess` | Runs the whole pipeline again. |

### `BulkFileOutcome`

The `outcome` of each file in the answer of `jobs.bulkFileOperation`.

| Member | Value |
| --- | --- |
| `BulkFileOutcome.Done` | `done` |
| `BulkFileOutcome.Skipped` | `skipped` |
| `BulkFileOutcome.Failed` | `failed` |

## Files

Guide: [files.md](files.md).

### `FileStatus`

The `status` of a file in the answers of `client.files` and in the files of a job, and `file_status` in real-time file events.

| Member | Value |
| --- | --- |
| `FileStatus.Uploaded` | `uploaded` |
| `FileStatus.Metadata` | `metadata` |
| `FileStatus.PreProcessing` | `pre_processing` |
| `FileStatus.PreProcessed` | `pre_processed` |
| `FileStatus.Decomposing` | `decomposing` |
| `FileStatus.Decomposed` | `decomposed` |
| `FileStatus.Transforming` | `transforming` |
| `FileStatus.Transformed` | `transformed` |
| `FileStatus.Classifying` | `classifying` |
| `FileStatus.Classified` | `classified` |
| `FileStatus.Indexing` | `indexing` |
| `FileStatus.Indexed` | `indexed` |
| `FileStatus.Extracting` | `extracting` |
| `FileStatus.Extracted` | `extracted` |
| `FileStatus.ConfirmationRequired` | `confirmation_required` |
| `FileStatus.ConfirmationSubmitted` | `confirmation_submitted` |
| `FileStatus.Confirmed` | `confirmed` |
| `FileStatus.Finished` | `finished` |
| `FileStatus.ReTagged` | `re_tagged` |
| `FileStatus.TagRemoved` | `tag_removed` |
| `FileStatus.FailedClassification` | `failed_classification` |
| `FileStatus.Deleted` | `deleted` |
| `FileStatus.Duplicate` | `duplicate` |
| `FileStatus.WaitingToBeSentToThirdParty` | `waiting_to_be_sent_to_third_party` |
| `FileStatus.SentToThirdParty` | `sent_to_third_party` |
| `FileStatus.ReQueued` | `re_queued` |
| `FileStatus.FailedExtraction` | `failed_extraction` |
| `FileStatus.FailedToSendToThirdParty` | `failed_to_send_to_third_party` |
| `FileStatus.FailedFileOperation` | `failed_file_operation` |
| `FileStatus.FailedTransformation` | `failed_transformation` |
| `FileStatus.FailedJob` | `failed_job` |
| `FileStatus.CanceledJob` | `canceled_job` |
| `FileStatus.RequeuedForExtraction` | `requeued_for_extraction` |
| `FileStatus.PendingJobValidation` | `pending_job_validation` |
| `FileStatus.Preparing` | `preparing` |
| `FileStatus.Prepared` | `prepared` |
| `FileStatus.PasswordRequired` | `password_required` |

### `FileInputType`

The `input_type` of a file.

| Member | Value | Notes |
| --- | --- | --- |
| `FileInputType.SingleUnit` | `single_unit` | A file processed as it is. |
| `FileInputType.Primary` | `primary` | An original that was split into parts. |
| `FileInputType.Derived` | `derived` | A part of a split original. |
| `FileInputType.Virtual` | `virtual` | A document composed from other files. |

### `FileExtractionType`

The `extraction_type` of a file.

| Member | Value |
| --- | --- |
| `FileExtractionType.None` | `none` |
| `FileExtractionType.Text` | `text` |
| `FileExtractionType.Multimodal` | `multimodal` |
| `FileExtractionType.Reused` | `reused` |

### `FileGroupRole`

The `group_role` of a file, in file details and in the files of a job.

| Member | Value | Notes |
| --- | --- | --- |
| `FileGroupRole.Standalone` | `standalone` | A file on its own. |
| `FileGroupRole.Virtual` | `virtual` | The grouped document itself. |
| `FileGroupRole.Member` | `member` | One of the pages of a grouped document. |

## Sessions

Guide: [sessions.md](sessions.md).

### `SessionStatus`

The `status` of a session.

| Member | Value | Notes |
| --- | --- | --- |
| `SessionStatus.Open` | `open` | Files can still be uploaded into it. |
| `SessionStatus.Closed` | `closed` | A job was created from it. |
| `SessionStatus.Expired` | `expired` | It was never used. |

## Classification

Guide: [classification.md](classification.md).

### `ClassificationStatus`

The `status` of a classification request. It tells the three shapes of the answer apart.

| Member | Value | Notes |
| --- | --- | --- |
| `ClassificationStatus.Queued` | `queued` | Every state until the request completes or fails. |
| `ClassificationStatus.Completed` | `completed` |  |
| `ClassificationStatus.Failed` | `failed` |  |

### `ClassificationFailureCode`

`error.code` of a failed classification.

| Member | Value | Notes |
| --- | --- | --- |
| `ClassificationFailureCode.ClassificationFailed` | `classification_failed` | The classifier failed, its answer could not be applied or the request never reached it. |
| `ClassificationFailureCode.Canceled` | `canceled` | The job was cancelled or expired first. |
| `ClassificationFailureCode.Failed` | `failed` | Any other failure. |

### `ClassificationInputKind`

`input.kind` of a classification made from a file.

| Member | Value |
| --- | --- |
| `ClassificationInputKind.File` | `file` |

### `ClassificationInputMode`

`input.mode` of a classification made from a file.

| Member | Value | Notes |
| --- | --- | --- |
| `ClassificationInputMode.NativeText` | `native_text` | The file's own text was used. |
| `ClassificationInputMode.OcrText` | `ocr_text` | OCR was needed. |

## Document types and data points

Guide: [document-types.md](document-types.md) and [data-points.md](data-points.md).

### `TagExpansion`

The `expand` option of `tags.get`.

| Member | Value |
| --- | --- |
| `TagExpansion.DataPoints` | `datapoints` |
| `TagExpansion.VisualExtraction` | `visual_extraction` |

### `TagDataPointDataType`

The `data_type` of a data point of a document type.

| Member | Value |
| --- | --- |
| `TagDataPointDataType.Decimal` | `decimal` |
| `TagDataPointDataType.String` | `string` |
| `TagDataPointDataType.DateTime` | `date_time` |
| `TagDataPointDataType.Boolean` | `boolean` |
| `TagDataPointDataType.Integer` | `integer` |

### `TagDataPointFieldType`

The `field_type` of a data point of a document type.

| Member | Value |
| --- | --- |
| `TagDataPointFieldType.SimpleValue` | `simple_value` |
| `TagDataPointFieldType.MultipleValues` | `multiple_values` |
| `TagDataPointFieldType.LineItems` | `line_items` |
| `TagDataPointFieldType.CapturedFeature` | `captured_feature` |
| `TagDataPointFieldType.StructuredObject` | `structured_object` |

### `TagDataPointValueSource`

The `value_source` of a data point of a document type.

| Member | Value |
| --- | --- |
| `TagDataPointValueSource.None` | `none` |
| `TagDataPointValueSource.System` | `system` |
| `TagDataPointValueSource.Data` | `data` |
| `TagDataPointValueSource.User` | `user` |
| `TagDataPointValueSource.Visual` | `visual` |

### `DataPointFieldType`

The `field_type` in the answers of `dataPoints.getDefinitions` and `dataPoints.getDefinition`. The same five kinds as `TagDataPointFieldType`, written the way that endpoint sends them.

| Member | Value |
| --- | --- |
| `DataPointFieldType.SimpleValue` | `SimpleValue` |
| `DataPointFieldType.MultipleValues` | `MultipleValues` |
| `DataPointFieldType.LineItems` | `LineItems` |
| `DataPointFieldType.CapturedFeature` | `CapturedFeature` |
| `DataPointFieldType.StructuredObject` | `StructuredObject` |

### `DataPointValidationStatus`

`Status` of the validation of a value.

| Member | Value |
| --- | --- |
| `DataPointValidationStatus.Passed` | `passed` |
| `DataPointValidationStatus.Failed` | `failed` |
| `DataPointValidationStatus.Skipped` | `skipped` |

### `DataPointValidationSeverity`

`Severity` of one validator's result. A number.

| Member | Value |
| --- | --- |
| `DataPointValidationSeverity.Info` | `0` |
| `DataPointValidationSeverity.Warning` | `1` |
| `DataPointValidationSeverity.Error` | `2` |

### `DataPointValidationSeverityName`

`HighestSeverityFailed` in the summary of a validation.

| Member | Value |
| --- | --- |
| `DataPointValidationSeverityName.Info` | `info` |
| `DataPointValidationSeverityName.Warning` | `warning` |
| `DataPointValidationSeverityName.Error` | `error` |

## Account

Guide: [account.md](account.md).

### `AuthenticationType`

`authentication_type` in the answer of `accounts.whoAmI`.

| Member | Value |
| --- | --- |
| `AuthenticationType.ApiKey` | `ApiKey` |
| `AuthenticationType.Bearer` | `Bearer` |
| `AuthenticationType.Hmac` | `HMAC` |

### `AccountStatus`

`status` in the answer of `accounts.whoAmI`.

| Member | Value |
| --- | --- |
| `AccountStatus.Active` | `active` |
| `AccountStatus.Suspended` | `suspended` |
| `AccountStatus.Purged` | `purged` |

### `DatabaseStatus`

`db_status` in the answer of `accounts.status`.

| Member | Value | Notes |
| --- | --- | --- |
| `DatabaseStatus.Online` | `online` | The database answers promptly. |
| `DatabaseStatus.Degraded` | `degraded` | The database is slow or under strain. |
| `DatabaseStatus.Offline` | `offline` | The API cannot reach the database. |

## Remote sources

Guide: [sources.md](sources.md).

### `RemoteSourceType`

The `type` of `sources.create`.

| Member | Value |
| --- | --- |
| `RemoteSourceType.Aws` | `aws` |
| `RemoteSourceType.DigitalOcean` | `digital_ocean` |
| `RemoteSourceType.Azure` | `azure` |

## Real-time events

Guide: [realtime.md](realtime.md).

### `EventType`

The stream an event arrives on: accepted by `on` and `off` of the real-time client, and the `event_type` of a webhook delivery.

| Member | Value |
| --- | --- |
| `EventType.JobEvent` | `job_event` |
| `EventType.FileEvent` | `file_event` |
| `EventType.BulkTaskEvent` | `bulk_task_event` |

### `AlfredEvent`

The `event_name` of an event, and the argument of `on` to subscribe to one kind of event.

| Member | Value | Notes |
| --- | --- | --- |
| `AlfredEvent.JobStart` | `alfred_event_job_start` |  |
| `AlfredEvent.JobFinished` | `alfred_event_job_finished` |  |
| `AlfredEvent.JobCreate` | `alfred_event_job_create` |  |
| `AlfredEvent.JobStageUpdate` | `alfred_event_job_stage_update` |  |
| `AlfredEvent.JobExceededRetries` | `alfred_event_job_exceeded_retries` | A job that used up its retries. Alfred before 1.131.0 sends it under the name `alfred_event_job_retry` (with `exceeded_retries: true`); the SDK delivers both to subscribers of this name. |
| `AlfredEvent.JobFailed` | `alfred_event_job_failed` |  |
| `AlfredEvent.JobInvalid` | `alfred_event_job_invalid` |  |
| `AlfredEvent.JobCancelled` | `alfred_event_job_cancelled` |  |
| `AlfredEvent.JobExpired` | `alfred_event_job_expired` |  |
| `AlfredEvent.JobRetry` | `alfred_event_job_retry` | Deprecated. The API defines this name, but Alfred from 1.131.0 does not send it. Before that version it was only sent for a job that used up its retries; subscribe to `AlfredEvent.JobExceededRetries` instead. |
| `AlfredEvent.FileCreate` | `alfred_event_file_create` | A file was created. The API defines this name but does not send it today. |
| `AlfredEvent.FileStatusUpdate` | `alfred_event_file_status_update` |  |
| `AlfredEvent.FileMove` | `alfred_event_file_move` |  |
| `AlfredEvent.FileDone` | `alfred_event_file_done` |  |
| `AlfredEvent.FileUpdate` | `alfred_event_file_update` | A file was updated. The API defines this name but does not send it today. |
| `AlfredEvent.FileRemoveTag` | `alfred_event_file_remove_tag` | A document type removed from a file. Alfred before 1.131.0 sends it under the name `alfred_event_file_change_tag` (with `tag_being_removed_id`); the SDK delivers both to subscribers of this name. |
| `AlfredEvent.FilePropertyDelete` | `alfred_event_file_property_delete` |  |
| `AlfredEvent.FilePropertyCreate` | `alfred_event_file_property_create` |  |
| `AlfredEvent.FileMoveToRecycleBin` | `alfred_event_file_move_to_recycle_bin` |  |
| `AlfredEvent.FileMoveToPending` | `alfred_event_file_move_to_pending` |  |
| `AlfredEvent.FileMoveToDecomposed` | `alfred_event_file_move_to_decomposed` |  |
| `AlfredEvent.FileDecomposed` | `alfred_event_file_decomposed` |  |
| `AlfredEvent.FileFailed` | `alfred_event_file_failed` |  |
| `AlfredEvent.FileExtractedDataDelete` | `alfred_event_file_extracted_data_delete` |  |
| `AlfredEvent.FileExtractedDataCreate` | `alfred_event_file_extracted_data_create` |  |
| `AlfredEvent.FileChangeTag` | `alfred_event_file_change_tag` |  |
| `AlfredEvent.FileCategoryDelete` | `alfred_event_file_category_delete` |  |
| `AlfredEvent.FileAddToJob` | `alfred_event_file_added_to_job` | A file linked to a job. Same value as `AlfredEvent.FileAddedToJob`. |
| `AlfredEvent.FileAddedToJob` | `alfred_event_file_added_to_job` | A file linked to a job. |
| `AlfredEvent.FileCategoryCreate` | `alfred_event_file_category_create` |  |
| `AlfredEvent.BulkTaskCreate` | `alfred_event_bulk_task_create` | A bulk task was created. The API defines this name but does not send it today. |
| `AlfredEvent.BulkTaskUpdate` | `alfred_event_bulk_task_update` | A bulk task was updated. The API defines this name but does not send it today. |
| `AlfredEvent.BulkTaskStart` | `alfred_event_bulk_task_start` | A bulk task started. The API defines this name but does not send it today. |
| `AlfredEvent.BulkTaskClosed` | `alfred_event_bulk_task_closed` | A bulk task closed. The API defines this name but does not send it today. |

### `FileEventClassificationStatus`

`classification_status` in file events.

| Member | Value |
| --- | --- |
| `FileEventClassificationStatus.Waiting` | `waiting` |
| `FileEventClassificationStatus.Classified` | `classified` |
| `FileEventClassificationStatus.NoTag` | `no_tag` |
| `FileEventClassificationStatus.Failed` | `failed` |

## Webhooks

Guide: [webhooks.md](webhooks.md).

### `WebhookRequestType`

The `type` of a request to a webhook URL that is not an event.

| Member | Value | Notes |
| --- | --- | --- |
| `WebhookRequestType.UrlVerification` | `url_verification` | The check Alfred sends when a webhook URL is registered. |

## Client configuration

Guide: [configuration.md](configuration.md).

### `Environment`

The argument of `Configuration.v1` and `Configuration.default`.

| Member | Value |
| --- | --- |
| `Environment.Staging` | `staging` |
| `Environment.Production` | `production` |

## See also

- [jobs.md](jobs.md), [files.md](files.md) and [sessions.md](sessions.md) for what each stage and status means.
- [realtime.md](realtime.md) for the events and their fields.
- [migrating-to-v2.md](migrating-to-v2.md) if you are coming from version 1.
