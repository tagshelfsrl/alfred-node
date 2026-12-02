# Real-time events

Alfred processes documents in the background. The real-time client keeps a socket open to Alfred and calls your function when something happens to a job or a file: a job starts, changes stage, finishes or fails; a file is classified, moved or done. It is the `AlfredRealTimeClient` class.

If you would rather have Alfred post events to a URL of your own, see [webhooks](webhooks.md).

## When to use it instead of polling

| | Polling (`client.jobs.get` in a loop) | Real-time events |
| --- | --- | --- |
| Latency | Up to your polling interval | As soon as Alfred emits the event |
| Cost | A request per check | One long-lived connection |
| Missed events | Never: you ask for the current state | Possible: events sent while you are disconnected are not replayed (see [Delivery guarantees](#delivery-guarantees)) |
| Credentials | API key, OAuth or HMAC | API key only |

Use real-time events when many jobs are in flight or when you want to react to intermediate steps. Use polling for a short script with one job, and next to events as a safety net. See [jobs](jobs.md).

## Setup

```ts
import { AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY ?? ""
);
```

The constructor starts connecting in the background and returns at once. The client is not connected yet when it returns. The server address is `realTimeURL` of the configuration (`https://sockets.tagshelf.io` in production, `https://sockets.tagshelf.dev` in staging). Override it with `Configuration.v1(Environment.Production, { realTimeURL })`. See [configuration](configuration.md).

Only API keys work with the real-time client. The key is sent in the query string of the connection address (`?apiKey=...`), so it can appear in logs of proxies on the way. The client keeps the key out of its own errors, its `console.error` output and the output of `console.log(realtime)` (which prints only `realTimeURL` and `connected`).

## Waiting for the connection

`waitUntilConnected(timeoutMs = 10000)` resolves once the client is connected, at once if it already is. It rejects when:

- the time passes first;
- the server refuses the connection and no further attempt will be made (a wrong API key, see [A wrong API key](#a-wrong-api-key));
- `disconnect()` is called.

```ts
await realtime.waitUntilConnected(15000);
console.log("connected:", realtime.connected);
```

You do not have to wait before you subscribe: register your callbacks first, then wait.

## Subscribing

### A whole stream

Alfred sends every event on one of three streams, named by the `EventType` enum. Each of these methods subscribes to one stream:

| Method | Stream | Callback receives |
| --- | --- | --- |
| `onJobEvent(callback)` | `job_event` (`EventType.JobEvent`) | `JobEvent` |
| `onFileEvent(callback)` | `file_event` (`EventType.FileEvent`) | `FileEvent` |
| `onBulkTaskEvent(callback)` | `bulk_task_event` (`EventType.BulkTaskEvent`) | `BulkTaskEvent` |

Alfred sends nothing on `bulk_task_event` today, so a callback registered with `onBulkTaskEvent` is never called. The method is kept so that code that uses it keeps working.

```ts
import type { FileEvent, JobEvent } from "@tagshelf/alfred";

realtime.onJobEvent((event: JobEvent) => {
  console.log(event.event_name, event.job_id);
});

realtime.onFileEvent((event: FileEvent) => {
  console.log(event.event_name, event.company_id);
});
```

`JobEvent` and `FileEvent` are unions that are told apart by `event_name`, so a check on `event_name` gives you the fields of that event:

```ts
import { AlfredEvent } from "@tagshelf/alfred";
import type { FileEvent } from "@tagshelf/alfred";

realtime.onFileEvent((event: FileEvent) => {
  if (event.event_name === AlfredEvent.FileFailed) {
    console.log(event.file_id, event.error_messages ?? []);
  }
});
```

### One kind of event

`on(eventName, callback)` subscribes to one event. `eventName` is a member of `AlfredEvent`, the same text as a string, or a stream name (a member of `EventType`).

```ts
import { AlfredEvent } from "@tagshelf/alfred";
import type { FileDoneEvent, JobFinishedEvent } from "@tagshelf/alfred";

realtime.on<JobFinishedEvent>(AlfredEvent.JobFinished, (event) => {
  console.log("job finished:", event.job_id);
});

realtime.on<FileDoneEvent>("alfred_event_file_done", (event) => {
  console.log("file done:", event.file_id, event.tag_name ?? "no type");
});
```

Prefer the member. The text form is for code that receives an event name as data. Alfred has no per-event subscription: the SDK listens to the three streams and calls your callback only for payloads whose `event_name` matches. Every event of a stream still travels over the connection.

Rules:

- Subscriptions add up. Every callback registered for a name is called, in the order you registered them. A callback is called at most once per event, even when it is registered under two names that both match.
- A stream callback and an event callback are separate subscriptions. A finished job calls both, the stream callback first when it was registered first.
- `off(eventName, callback?)` removes one callback, or every callback of the name when you leave the callback out.
- A name that Alfred never sends is accepted and its callback is never called.
- A payload that is not an object, or has no text `event_name`, reaches only the callbacks of its stream.

### Comparing states

The stage of a job and the status of a file are the same enums the REST API uses: `JobStage` and `FileStatus`. Compare with a member, as you would with the answer of `jobs.get` or `files.get`.

```ts
import { AlfredEvent, FileStatus, JobStage } from "@tagshelf/alfred";
import type { FileStatusUpdateEvent, JobStageUpdateEvent } from "@tagshelf/alfred";

realtime.on<JobStageUpdateEvent>(AlfredEvent.JobStageUpdate, (event) => {
  switch (event.stage) {
    case JobStage.Completed:
      console.log("job completed:", event.job_id);
      break;
    case JobStage.Failed:
    case JobStage.Invalid:
      console.log("job did not finish:", event.job_id, event.stage);
      break;
    default:
      // On its way, or a stage this version of the library does not know yet.
      break;
  }
});

realtime.on<FileStatusUpdateEvent>(AlfredEvent.FileStatusUpdate, (event) => {
  if (event.file_status === FileStatus.ConfirmationRequired) {
    console.log("file is waiting for review:", event.file_id);
  }
});
```

### Events sent under another name before Alfred 1.131.0

Two events had no name of their own before Alfred 1.131.0. The SDK recognises both, so your code works on every version:

| Subscribe to | Alfred before 1.131.0 sends | Recognised by |
| --- | --- | --- |
| `AlfredEvent.JobExceededRetries` | `alfred_event_job_retry` | `exceeded_retries` is `true` |
| `AlfredEvent.FileRemoveTag` | `alfred_event_file_change_tag` | `tag_being_removed_id` is set and `new_tag_id` is missing or `null` |

The SDK does not change the payload: `event_name` is always the one Alfred sent. A removal sent under the old name also calls the callbacks of `AlfredEvent.FileChangeTag`, and a retry sent under the old name also calls those of `AlfredEvent.JobRetry`.

## Event catalogue

Every event has a name (the `event_name` field), a member of `AlfredEvent`, and a stream. Names that the API defines but does not publish today are marked "not sent". Subscribing to them is allowed and does nothing.

Job events, on `job_event`:

| `event_name` | `AlfredEvent` member | When it fires |
| --- | --- | --- |
| `alfred_event_job_create` | `JobCreate` | A job is created, or a draft job is submitted. |
| `alfred_event_job_stage_update` | `JobStageUpdate` | A job moves to another stage. |
| `alfred_event_job_start` | `JobStart` | A job starts. |
| `alfred_event_job_finished` | `JobFinished` | A job completes. |
| `alfred_event_job_failed` | `JobFailed` | A job fails. |
| `alfred_event_job_exceeded_retries` | `JobExceededRetries` | A job failed and used up its retries. Sent right after `alfred_event_job_failed`. |
| `alfred_event_job_invalid` | `JobInvalid` | A job is found invalid. |
| `alfred_event_job_cancelled` (two "l") | `JobCancelled` | A job is canceled. |
| `alfred_event_job_expired` | `JobExpired` | A job expires. |
| `alfred_event_job_retry` | `JobRetry` | Not sent from Alfred 1.131.0. Before that it was the name of the exceeded-retries event. |

File events, on `file_event`:

| `event_name` | `AlfredEvent` member | When it fires |
| --- | --- | --- |
| `alfred_event_file_status_update` | `FileStatusUpdate` | The status of a file changes. |
| `alfred_event_file_done` | `FileDone` | A file finishes processing. |
| `alfred_event_file_decomposed` | `FileDecomposed` | A file is split into its documents. |
| `alfred_event_file_failed` | `FileFailed` | A file fails (failed classification, extraction, file operation, job or transformation, a failed send to a third party, or a password required). |
| `alfred_event_file_change_tag` | `FileChangeTag` | A person changes the document type of a file. |
| `alfred_event_file_remove_tag` | `FileRemoveTag` | A document type is removed from a file. |
| `alfred_event_file_added_to_job` | `FileAddedToJob` (also `FileAddToJob`, the same value) | A file is linked to a job. |
| `alfred_event_file_move` | `FileMove` | A file moves between folders. |
| `alfred_event_file_move_to_pending` | `FileMoveToPending` | A file is moved to Pending. |
| `alfred_event_file_move_to_decomposed` | `FileMoveToDecomposed` | A file is moved to Decomposed. |
| `alfred_event_file_move_to_recycle_bin` | `FileMoveToRecycleBin` | A file is moved to the recycle bin. |
| `alfred_event_file_property_create` | `FilePropertyCreate` | A property (a data point value) is added to a file. |
| `alfred_event_file_property_delete` | `FilePropertyDelete` | A property is removed from a file. |
| `alfred_event_file_category_create` | `FileCategoryCreate` | A category (a classifier label) is added to a file. |
| `alfred_event_file_category_delete` | `FileCategoryDelete` | A category is removed from a file. |
| `alfred_event_file_extracted_data_create` | `FileExtractedDataCreate` | Extracted data is stored for a file. |
| `alfred_event_file_extracted_data_delete` | `FileExtractedDataDelete` | Extracted data is removed from a file. |
| `alfred_event_file_create` | `FileCreate` | Not sent. The API defines it and never publishes it. |
| `alfred_event_file_update` | `FileUpdate` | Not sent. The API defines it and never publishes it. |

Bulk task events, on `bulk_task_event`: `alfred_event_bulk_task_create`, `alfred_event_bulk_task_update`, `alfred_event_bulk_task_start` and `alfred_event_bulk_task_closed` (`AlfredEvent.BulkTaskCreate`, `BulkTaskUpdate`, `BulkTaskStart`, `BulkTaskClosed`). The API defines these four names. Nothing publishes them and no payload is defined, so nothing is sent on this stream today. The `BulkTaskEvent` type is loose for that reason.

Only the events of the account that owns the API key reach you.

## Payload fields

Field names are the ones Alfred sends, in snake_case. The client does not rename any of them.

### Every event

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `event_name` | string | yes | What happened (see the catalogue). |
| `timestamp` | string (date) | yes | When Alfred built the event. Before Alfred 1.131.0 it was never set and reads `0001-01-01T00:00:00Z`. |
| `company_id` | string | yes | The account the event belongs to. |
| `company_name` | string or `null` | no | The account's name. |

### Job events

All job events also carry the fields below, with `job_id` and the two dates always present.

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `job_id` | string | yes | The job. |
| `correlation_id` | string or `null` | no | The correlation id the caller gave the job, as sent in `jobs.create` or `files.upload`. Use it to match the event to your own record. See [jobs.md](jobs.md#correlation-ids). |
| `creation_date` | string (date) | yes | When the job was created. |
| `update_date` | string (date) | yes | When the job was last updated. |

Fields of single events:

| Event | Field | Type | Always present | Meaning |
| --- | --- | --- | --- | --- |
| create, exceeded retries | `user_name` | string or `null` | no | The user who submitted the job. |
| create, exceeded retries | `merge` | boolean | yes | Whether the files are merged into one document. |
| create, exceeded retries | `metadata` | string or `null` | no | The job's metadata as JSON text. |
| create, exceeded retries | `file_count` | number | yes | Files in the job. |
| create, exceeded retries | `file_urls` | string[] | yes | The input URLs. May be empty. |
| stage update | `stage` | `JobStage` | yes | The stage the job moved to. One of `queued`, `started`, `downloading`, `downloaded`, `uploading`, `uploaded`, `in_progress`, `completed`, `failed`, `invalid`, `canceled`, `syncing`, `synced`, `in_revision`, `waiting_to_be_sent_to_third_party`, `sent_to_third_party`, `pre_completion`, `draft`, `expired`, `canceling`, `restarting`. |
| failed, invalid, exceeded retries | `retries` | number | yes | How many times the job was retried. |
| failed, invalid, exceeded retries | `exceeded_retries` | boolean | yes | Whether the retries are used up. |
| failed, invalid, exceeded retries, cancelled | `error_messages` | string[] | no | The errors recorded on the job. |
| invalid | `has_broken_input_sources` | boolean | yes | Whether an input URL could not be read. |
| cancelled | `cancellation_reason` | string or `null` | no | Why the job was canceled. |
| expired | `previous_stage` | `JobStage` | yes | The stage the job was in (same values as `stage`). |
| expired | `attempt_started_at` | string (date) | yes | When the current attempt started. |
| expired | `expiration_days` | number | yes | The number of days after which a job of the account expires. |

### File events

| Field | Type | Always present | Carried by | Meaning |
| --- | --- | --- | --- | --- |
| `file_id` | string | yes | all file events except those that carry `file_log_id` | The file. |
| `file_log_id` | string | yes | property, category and extracted data events (and the unsent update event) | The file's log entry the change belongs to. |
| `job_id` | string or `null` | no | all file events except decomposed | The job the file belongs to. Always present on `alfred_event_file_added_to_job`. File events do not carry the job's correlation id: read the job with `jobs.get(job_id)` when you need it. |
| `creation_date`, `update_date` | string (date) | yes | all file events except added to job, change tag and remove tag | The dates of the file. For property, category and extracted data events, the dates of that entry. |
| `file_name`, `file_name_without_extension` | string | yes | move events, decomposed | The name, with and without extension. |
| `blob_name`, `blob_url` | string | yes | status update, done, failed, move events, decomposed | The file in storage. |
| `previous_file_directory`, `new_file_directory` | string | yes | move | The folders left and entered. |
| `tag_id`, `tag_name` | string or `null` | no | status update, done, failed | The document type. Missing or `null` while the file has none. |
| `manual_classification` | boolean | yes | status update | Whether a person chose the type. |
| `classification_score` | number | yes | status update, failed, change tag, remove tag | The classifier's confidence, 0 to 1. |
| `classification_status` | `FileEventClassificationStatus` | yes | status update, failed | `waiting`, `classified`, `no_tag` or `failed`. |
| `file_status` | `FileStatus` | yes | status update, done, failed | The status of the file. See below. |
| `error_messages` | string[] or `null` | no | failed | The errors on the file's log. Missing when the file has no log. |
| `previous_tag_id` | string | yes | change tag | The type before. `00000000-0000-0000-0000-000000000000` when there was none. |
| `previous_tag_name` | string or `null` | no | change tag | The name of that type. |
| `proposed_tag_id` | string | yes | change tag | The type the classifier proposed. All zeros when none. |
| `new_tag_id`, `new_tag_name` | string | yes | change tag | The type after. |
| `tag_being_removed_id`, `tag_being_removed_name` | string | yes | remove tag | The type removed. |
| `name` | string | yes | property create and delete | The property's name. |
| `value` | string or `null` | no | property create and delete | The property's value. |
| `description` | string or `null` | no | category create and delete | The category's label. |
| `confidence` | number | yes | category create and delete | The confidence, 0 to 1. |
| `content` | string or `null` | no | extracted data create and delete | The extracted content, often JSON text. |
| `provider` | string or `null` | no | extracted data create and delete | The extractor that produced it. |

`file_status` is a `FileStatus` and is one of `uploaded`, `metadata`, `pre_processing`, `pre_processed`, `decomposing`, `decomposed`, `transforming`, `transformed`, `classifying`, `classified`, `indexing`, `indexed`, `extracting`, `extracted`, `confirmation_required`, `confirmation_submitted`, `confirmed`, `finished`, `re_tagged`, `tag_removed`, `failed_classification`, `deleted`, `duplicate`, `waiting_to_be_sent_to_third_party`, `sent_to_third_party`, `re_queued`, `failed_extraction`, `failed_to_send_to_third_party`, `failed_file_operation`, `failed_transformation`, `failed_job`, `canceled_job`, `requeued_for_extraction`, `pending_job_validation`, `preparing`, `prepared` or `password_required`.

Compare with the enums (`JobStage.Completed` is `completed`, `FileStatus.Finished` is `finished`, `FileEventClassificationStatus` has the four values above); every member is listed in [enums.md](enums.md).

Document types are called "tags" in field names. See [document types](document-types.md).

### Dates

Every date is ISO 8601 text, as in the REST API. The client never turns one into a `Date`. One correction is applied because it prevents a real bug. Some Alfred processes send a date and time with no timezone designator, for example `2026-11-26T16:34:41.94`. It is UTC, but JavaScript reads such text as local time. The client therefore appends `Z` to a string that is an ISO date and time without a designator, in the fields `creation_date`, `update_date`, `timestamp` and `attempt_started_at`, at any depth. Every other value is left as it arrived: text that already ends in `Z` or an offset, `null`, missing fields and values that are not text.

`timestamp` has up to 7 fractional digits (`2026-11-24T17:25:31.1234567Z`). `new Date(text)` reads such text in Node 18 and later, and keeps milliseconds.

```ts
realtime.onJobEvent((event) => {
  const updated = new Date(event.update_date);
  console.log(updated.toISOString());
});
```

### Fields that can be missing or null

Alfred builds events in more than one process. The web application leaves out a member that has no value. Other processes send `null` for it. The same event can therefore arrive either way, and the real-time server does not change it. These fields are typed `?: T | null`: test them with `event.tag_id == null` or `?? `, not with `=== undefined`. Alfred never sends `""` for them in events.

## Connection lifecycle and reconnection

| Method | Called when | Argument |
| --- | --- | --- |
| `onConnect(callback)` | Each time a connection is established, including after a reconnection. | none |
| `onDisconnect(callback)` | The connection closes. | socket.io's reason, for example `transport close` |
| `onConnectError(callback)` | A connection attempt fails. | an `Error` without the API key |
| `onReconnectAttempt(callback)` | A reconnection attempt starts. | the attempt number |
| `onReconnect(callback)` | A reconnection succeeds. | the number of attempts it took |
| `disconnect()` | Closes the connection and rejects pending `waitUntilConnected` calls. | |

`connected` is `true` while the client is connected.

When the connection drops, socket.io reconnects by itself with its default settings. The client never closes the socket on an error. Events sent while you are away are not replayed: when `onConnect` fires after a reconnection, read the state you care about through the REST API.

```ts
realtime.onDisconnect((reason) => console.warn("disconnected:", reason));
realtime.onReconnect((attempts) => {
  console.log("back after", attempts, "attempts; check your jobs again");
});
```

## Errors in callbacks

A callback that throws, or returns a promise that rejects, never stops the others and never stops the client. The error goes to the handlers registered with `onError(callback)`. Without one, it is written with `console.error`. The error never contains the API key. This applies to event callbacks and to lifecycle callbacks.

```ts
realtime.onError((error) => console.error("callback failed:", error.message));
```

## A wrong API key

The real-time server checks the key once, when the client connects. If it does not accept the key, it refuses the connection and socket.io makes no further attempt. Then:

- `onConnectError` callbacks are called with the error;
- a pending `waitUntilConnected` rejects with that error, and a later call rejects at once;
- if nothing is waiting and no `onConnectError` callback exists, the client writes "the connection was refused and will not be retried" with `console.error`.

A failed attempt for another reason (a network problem) is retried by socket.io, and `onConnectError` is called for each attempt.

## Delivery guarantees

- Events are delivered while you are connected. Events sent while you are not connected are not replayed by this client.
- The relay forwards only the event itself. The `event_id`, `event_time` and `sequence` that Alfred puts around it are not forwarded, so a socket client has nothing to recognise a repeated event by.
- Alfred delivers events at least once, so the same event can arrive more than once. Events of one file can also arrive out of order after a failure on Alfred's side. Alfred's own answer to both is an id and a `sequence` on the event, which a socket client does not get.

What to do:

- Make your handler idempotent: doing the same thing twice must be harmless.
- Do not trust the order of events or act on the event alone. When something important depends on an event, read the job or file through the API (`client.jobs.get`, `client.files.get`) and act on what it says. See [jobs](jobs.md) and [files](files.md).
- If you need an id to recognise a repeat, use a webhook, which carries `event_id` and sometimes `sequence`. See [webhooks](webhooks.md).

## Changed in version 2

- Payload names. Version 1 renamed every key to camelCase (`eventName`, `jobId`, `tagBeingRemovedId`, `fileNameWithoutExtension`). Version 2 does not rename anything: use `event_name`, `job_id`, `tag_being_removed_id`, `file_name_without_extension`. This applies to `AlfredEvent` checks in your callbacks too: compare `event.event_name`, not `event.eventName`.
- Dates. Version 1 turned `creationDate`, `updateDate` and `timestamp` into `Date` objects. Version 2 keeps them as ISO 8601 text (`creation_date`, `update_date`, `timestamp`), and so does `attempt_started_at`, which version 1 already left as text. Wrap a value in `new Date(...)` where you need a `Date`. A date with no timezone designator now has `Z` appended, which is how version 1 read it too.
- Types. `tag_id` and `tag_name` are typed as possibly missing or `null`. `stage` and `previous_stage` are a `JobStage`, `file_status` is a `FileStatus` and `classification_status` is a `FileEventClassificationStatus`. Each is an enum that also accepts any other text, because Alfred can add values, so keep a branch for a value you do not know. Plain text still compiles in a comparison; see [enums.md](enums.md). The `eventId` and `eventTime` fields of the version 1 types and the misspelt `bloUrl` are gone: Alfred never sent them on a socket.
- Unchanged: the method names, additive subscriptions, the error handling, the connection lifecycle and the removal of the API key from errors and output.

## See also

- [webhooks](webhooks.md) for events posted to your own URL.
- [jobs](jobs.md) and [files](files.md) for reading the current state.
- [errors](errors.md).
