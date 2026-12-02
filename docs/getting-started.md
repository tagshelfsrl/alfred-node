# Getting started

This page takes you from installation to extracted data. You open a session, upload local files into it, create a job from the session, wait for the job and read the results. A second flow does the same for files at URLs, and a third waits with events instead of polling. Every step says what it returns and why it is needed.

The snippets build on each other. Paste them in order into one file. Lines that use `await` go inside one `async function main()`; the imports, `client`, `ended` and `waitForJob` can stay outside it. The whole program is at the end of the walkthrough.

## Install

```bash
npm install @tagshelf/alfred
```

The library needs Node 18 or newer and includes its TypeScript declarations. See [compatibility.md](compatibility.md).

## Create a client

You need an API key for your Alfred workspace. Put it in the `ALFRED_API_KEY` environment variable. Other ways to sign in are in [authentication.md](authentication.md).

```ts
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { AlfredClient, Configuration, Environment, JobStage, JobView, NotFoundError } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

`Configuration.v1(Environment.Production)` points at `https://app.tagshelf.com`. Use `Configuration.v1(Environment.Staging)` to test against staging, and see [configuration.md](configuration.md) for timeouts, retries and other URLs. The client has these accessors: `client.sessions`, `client.files`, `client.jobs`, `client.dataPoints`, `client.tags`, `client.search`, `client.sources`, `client.classifications` and `client.accounts`. This page uses the first four.

Names in answers are Alfred's own snake_case names, such as `session_id` and `file_id`. See the [conventions](README.md#conventions-in-these-pages).

## The flow

Alfred processes documents as jobs, and a job groups one or more files. For files on your machine the flow has four steps:

1. open a session, a container that collects uploads;
2. upload each file into the session;
3. create a job from the session, which closes it and starts processing;
4. wait for the job, then read the results.

A job is created once, with all its files. A session lets you upload them one at a time, or from different processes, before that happens. If your files are at public URLs, skip the session: see [Files at URLs](#files-at-urls).

### Open a session

```ts
const { session_id } = await client.sessions.create();
```

`create` returns `{ session_id }`. The id ties the uploads and the job together. See [sessions.md](sessions.md).

### Upload the files

```ts
const uploaded: { path: string; file_id: string }[] = [];

for (const path of ["invoice-1042.pdf", "invoice-1043.pdf"]) {
  const { file_id } = await client.files.uploadFile({
    session_id,
    file: {
      buffer: await readFile(path),
      original_name: basename(path),
      mimetype: "application/pdf",
    },
    metadata: { source: "getting-started" },
  });
  uploaded.push({ path, file_id });
}

console.log(uploaded);
```

Each call returns the `file_id` of the stored file. Keep these ids: you need them to read details and values. `original_name` is the name Alfred stores the file under, and `mimetype` is its type. `metadata` is your own data. Alfred stores it with the file and gives it back, with its keys unchanged, in the file's details. More in [files.md](files.md#uploadfile).

The files are stored but not processed yet. Alfred waits for you to create the job.

### Create the job

```ts
const { job_id } = await client.jobs.create({
  session_id,
  correlation_id: "getting-started:invoices",
});

console.log(job_id);
```

`create` returns `{ job_id, correlation_id }`. Creating the job closes the session and starts processing. You cannot upload more files into that session afterwards: open a new one for the next batch. The correlation id is your own reference for the job. You can search for it later with `jobs.getAll`. If a file is a password-protected PDF, zip or Office file, send `password` here as well. The other options (merge, split, metadata for the whole job) are in [jobs.md](jobs.md#create).

### Wait for the job

Processing is asynchronous. The simplest way to wait is to poll the job's `stage`:

```ts
const ended = new Set<string>([
  JobStage.Completed,
  JobStage.Failed,
  JobStage.Invalid,
  JobStage.Canceled,
  JobStage.Expired,
]);

async function waitForJob(jobId: string, intervalMs = 5000, timeoutMs = 10 * 60 * 1000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await client.jobs.get(jobId);
    if (ended.has(job.stage)) return job;
    if (Date.now() > deadline) {
      throw new Error(`Job ${jobId} did not end in time (stage: ${job.stage}).`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

const job = await waitForJob(job_id);
console.log(job.stage, `${job.finished_files} of ${job.file_count} files finished`);
```

`ended` lists the stages after which the job does no more work unless someone restarts it. It is built from the `JobStage` enum (`JobStage.Completed` is `completed`); [jobs.md](jobs.md#job-stages) lists every stage. By default `jobs.get` returns the job summary, which is cheap to read often. Polling costs one request per check and counts against your rate limit, so keep the interval at a few seconds or more. To avoid polling, see [Waiting with events](#waiting-with-events).

Check how the job ended before you read results. `completed` means the files were processed. `failed`, `invalid`, `canceled` and `expired` mean they were not. See [errors.md](errors.md) and [jobs.md](jobs.md) for what to do with each.

### Read the job and its files

```ts
if (job.stage !== JobStage.Completed) {
  throw new Error(`Job ${job_id} ended as ${job.stage}.`);
}

const fullJob = await client.jobs.get(job_id, { view: JobView.Full });
for (const file of fullJob.files ?? []) {
  console.log(file.id, file.file_name, file.status, file.tag_name);
}
```

The full view adds the job's `files`. An API key may ask for it. A signed-in user needs the Account Admin role. A document that Alfred split into several files produces more files than you uploaded: each has a `parent_id` that points at the original.

### Read the file details

```ts
for (const { path, file_id } of uploaded) {
  const file = await client.files.get(file_id);
  console.log(path, file.status, file.tag_name, file.classification_score);
}
```

`status` is where the file ended (`finished` means processing is complete), `tag_name` is the document type Alfred assigned, and `classification_score` is how sure it is, from 0 to 1. `tag_name` is `""` when there is no document type. `is_result_ready` says whether values can be read. See [files.md](files.md#file-details).

### Read the data point values

```ts
for (const { path, file_id } of uploaded) {
  try {
    const values = await client.dataPoints.getValues(file_id);
    const byKey = Object.fromEntries(values.map((v) => [v.field_key, v.value]));
    console.log(path, byKey);
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    console.log(path, "has no values");
  }
}
```

`getValues` returns one row per data point of the file's document type. Key your code on `field_key`, which is stable. A data point that Alfred did not find in the document has an empty `value`, and every row has a `classification_score` for how sure the extractor is of it. A file with no document type, or one that has not finished, has no values: Alfred answers 404 and the library throws `NotFoundError`. See [data-points.md](data-points.md).

To keep the original, `client.files.download(file_id)` returns the bytes and the original name ([files.md](files.md#download)).

## Files at URLs

If Alfred can reach the files, there is no session. One call creates the job:

```ts
const result = await client.files.upload({
  urls: [
    "https://files.example.com/invoices/invoice-1042.pdf",
    "https://files.example.com/invoices/invoice-1043.pdf",
  ],
  correlation_id: "getting-started:urls",
});

const urlJob = await waitForJob(result.job_id);
if (urlJob.stage === JobStage.Completed) {
  const detail = await client.jobs.get(result.job_id, { view: JobView.Full });
  for (const file of detail.files ?? []) {
    if (file.is_processing_unit && file.is_result_ready) {
      console.log(file.file_name, await client.dataPoints.getValues(file.id));
    }
  }
}
```

The answer has a `job_id` and no file ids, so read the job's files to find them. A file with `is_processing_unit: false` is an original that Alfred split, or a page of a grouped document, and holds no values of its own. Cloud storage that you saved as a source works the same way, with `source`, `container` and `file_name` instead of `urls` ([files.md](files.md#upload), [sources.md](sources.md)).

## Waiting with events

The real-time client tells you when a job ends, so you do not poll. Subscribe before you create the job, so no event is missed.

```ts
import { AlfredEvent, AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";
import type { JobFinishedEvent } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY ?? ""
);

const finishedJobs = new Set<string>();
realtime.on<JobFinishedEvent>(AlfredEvent.JobFinished, (event) => {
  finishedJobs.add(event.job_id);
});

await realtime.waitUntilConnected();
```

Then check `finishedJobs.has(job_id)` when you need to know, or call your own code from the callback. Events that arrive while you are disconnected are not replayed, so keep polling `jobs.get` as a safety net for anything important. The failed, invalid, canceled and expired jobs have events of their own. [realtime.md](realtime.md) has the catalogue, the payloads, reconnection and delivery guarantees, and [webhooks.md](webhooks.md) shows how to have Alfred post events to your URL instead.

## The whole program

This is the local-file flow as one program. Run it with a PDF named `invoice-1042.pdf` in the current folder.

```ts
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { AlfredClient, Configuration, Environment, JobStage, NotFoundError } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const ended = new Set<string>([
  JobStage.Completed,
  JobStage.Failed,
  JobStage.Invalid,
  JobStage.Canceled,
  JobStage.Expired,
]);

async function waitForJob(jobId: string, intervalMs = 5000, timeoutMs = 10 * 60 * 1000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await client.jobs.get(jobId);
    if (ended.has(job.stage)) return job;
    if (Date.now() > deadline) {
      throw new Error(`Job ${jobId} did not end in time (stage: ${job.stage}).`);
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

async function main() {
  const { session_id } = await client.sessions.create();

  const { file_id } = await client.files.uploadFile({
    session_id,
    file: {
      buffer: await readFile("invoice-1042.pdf"),
      original_name: basename("invoice-1042.pdf"),
      mimetype: "application/pdf",
    },
  });

  const { job_id } = await client.jobs.create({ session_id });

  const job = await waitForJob(job_id);
  if (job.stage !== JobStage.Completed) throw new Error(`Job ${job_id} ended as ${job.stage}.`);

  const file = await client.files.get(file_id);
  console.log(file.status, file.tag_name, file.classification_score);

  try {
    for (const value of await client.dataPoints.getValues(file_id)) {
      console.log(`${value.field_key}: ${value.value}`);
    }
  } catch (error) {
    if (!(error instanceof NotFoundError)) throw error;
    console.log("This file has no values.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

## When something fails

- Every failure is an `AlfredError`. A wrong or revoked key is an `AuthenticationError` on the first call. [errors.md](errors.md) lists the classes and how to handle each.
- Uploads and job creation are `POST` requests, and the client does not retry them. If one times out, check what arrived before you repeat it, or you may create a duplicate. Reads are retried for you.
- File transfers have no timeout unless you set one. Ordinary calls time out after 60 seconds by default. Both are set in [configuration.md](configuration.md#timeouts-and-retries).
- A blank or malformed id throws a plain `Error` before anything is sent.

## Next steps

- [Real-time events](realtime.md) and [webhooks](webhooks.md): stop polling.
- [Files](files.md), [sessions](sessions.md), [jobs](jobs.md) and [data points](data-points.md): each area in full.
- [Document types](document-types.md) and [search](search.md): find documents by their values.
- [Classification](classification.md): classify a text or a file against classes you send, without setting up document types.
- [Authentication](authentication.md) and [configuration](configuration.md).
- Coming from version 1? Read [migrating-to-v2.md](migrating-to-v2.md).
