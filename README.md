# @tagshelf/alfred

[![npm version](https://img.shields.io/npm/v/@tagshelf/alfred)](https://www.npmjs.com/package/@tagshelf/alfred) [![Build](https://github.com/tagshelfsrl/alfred-node/actions/workflows/on-merge.yml/badge.svg?branch=master)](https://github.com/tagshelfsrl/alfred-node/actions/workflows/on-merge.yml) [![Node version](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](docs/compatibility.md) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Alfred is TagShelf's document processing platform: it classifies documents and extracts their data. This library is the Node.js and TypeScript client for it. It covers the REST API (sessions, files, jobs, data points, document types, search, remote sources, standalone classification and account calls) and the real-time event stream. It is typed, it never logs your credentials, and it has timeouts and retries built in.

[Install](#install) · [Quick start](#quick-start) · [Examples](#examples) · [What you can do](#what-you-can-do) · [Documentation](#documentation) · [Upgrading from version 1](#upgrading-from-version-1)

## Install

```bash
npm install @tagshelf/alfred
```

- Node 18 or newer. The TypeScript declarations are included.
- You need an API key of your Alfred workspace. The examples read it from the `ALFRED_API_KEY` environment variable.
- The package is CommonJS and works with `import` in TypeScript, with `require`, and with named imports in ES modules. It is for Node, not for browsers. See [configuration](docs/configuration.md#using-the-library-from-typescript-and-javascript).

## Quick start

This program sends a PDF from your disk to Alfred, waits until it is processed, and prints the document type Alfred chose and the values it extracted.

```ts
import { readFile } from "node:fs/promises";
import { AlfredClient, Configuration, Environment, JobStage } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

// The stages after which a job does no more work.
const ended: string[] = [JobStage.Completed, JobStage.Failed, JobStage.Invalid, JobStage.Canceled, JobStage.Expired];

// Reads the job every five seconds until it ends, for at most ten minutes.
async function waitForJob(jobId: string, timeoutMs = 10 * 60 * 1000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const job = await client.jobs.get(jobId);
    if (ended.includes(job.stage)) return job;
    if (Date.now() > deadline) throw new Error(`Job ${jobId} is still ${job.stage}.`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

async function main() {
  // 1. Open a session, upload the file into it, and create the job.
  const { session_id } = await client.sessions.create();
  const { file_id } = await client.files.uploadFile({
    session_id,
    file: {
      buffer: await readFile("invoice-1042.pdf"),
      original_name: "invoice-1042.pdf",
      mimetype: "application/pdf",
    },
  });
  const { job_id } = await client.jobs.create({ session_id });

  // 2. Wait for the job to end.
  const job = await waitForJob(job_id);
  if (job.stage !== JobStage.Completed) throw new Error(`Job ${job_id} ended as ${job.stage}.`);

  // 3. Read the document type Alfred chose and the values it extracted.
  const file = await client.files.get(file_id);
  console.log(`${file.tag_name} (score ${file.classification_score})`);
  if (file.is_result_ready) {
    for (const { field_key, value } of await client.dataPoints.getValues(file_id)) {
      console.log(`${field_key}: ${value}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

Put a PDF named `invoice-1042.pdf` next to the program and run it. It prints the document type and one line for each of its data points, for example:

```text
Invoice (score 0.97)
invoice_number: INV-1042
issue_date: 2026-11-30
total: 18.40 USD
```

The keys are the data points your workspace defined for that document type.

[Getting started](docs/getting-started.md) explains each step and what it returns.

## Examples

The examples continue from the quick start. They use its `client`, `waitForJob`, `file_id` and `job_id`, and their `await` lines go inside an `async` function. They are TypeScript: in JavaScript, leave out the type annotations and the `import type` lines.

### Check your API key

```ts
const me = await client.accounts.whoAmI();
console.log(`Signed in to ${me.company_name} with ${me.authentication_type}.`);
```

A wrong or revoked key throws an `AuthenticationError`. See [account](docs/account.md).

### Process files that are at a URL

When Alfred can reach the files itself, there is no session. One call creates the job.

```ts
import { JobView } from "@tagshelf/alfred";

const { job_id } = await client.files.upload({
  urls: [
    "https://files.example.com/invoices/invoice-1042.pdf",
    "https://files.example.com/invoices/invoice-1043.pdf",
  ],
});
await waitForJob(job_id);

// The answer has no file ids. The full view of the job lists its files.
const { files = [] } = await client.jobs.get(job_id, { view: JobView.Full });
for (const file of files) {
  console.log(file.id, file.file_name, file.status, file.tag_name);
}
```

Files in cloud storage that you saved as a source work the same way, with `source`, `container` and `file_name` instead of `urls`. See [files](docs/files.md#upload) and [remote sources](docs/sources.md).

### Send several files as one job, with your own reference

A session collects local uploads until you create the job. `metadata` is your own data for a file. `correlation_id` is your own reference for the job: Alfred returns it with the job and on every job event, and you can search by it.

```ts
import { JobPriority } from "@tagshelf/alfred";

const { session_id } = await client.sessions.create();
for (const name of ["invoice-1042.pdf", "invoice-1043.pdf"]) {
  await client.files.uploadFile({
    session_id,
    file: { buffer: await readFile(name), original_name: name, mimetype: "application/pdf" },
    metadata: { customer: "C-2291" },
  });
}
await client.jobs.create({
  session_id,
  correlation_id: "erp:batch:2026-11-30",
  priority: JobPriority.High,
});

// Later, from any process: find the job by your reference.
const { items } = await client.jobs.getAll({ correlation_id: "erp:batch:2026-11-30" });
for (const job of items) {
  console.log(job.id, job.stage, `${job.finished_files} of ${job.file_count} files finished`);
}
```

See [sessions](docs/sessions.md) and [jobs](docs/jobs.md#correlation-ids).

### Read the extracted values

`getValues` returns one row for each data point of the file's document type. Key your code on `field_key`, which does not change when someone renames the data point.

```ts
import { writeFile } from "node:fs/promises";

const values = await client.dataPoints.getValues(file_id);

// One object, keyed by data point.
const invoice = Object.fromEntries(values.map((v) => [v.field_key, v.value]));
console.log(invoice.invoice_number, invoice.total);

// Each value has a score from 0 to 1. A data point Alfred did not find has an empty value.
const unsure = values.filter((v) => v.value !== "" && v.classification_score < 0.8);
console.log("check by hand:", unsure.map((v) => v.field_key));

// The original file.
const original = await client.files.download(file_id);
await writeFile(original.original_name || "original.pdf", original.buffer);
```

A file with no document type has no values, and `getValues` throws a `NotFoundError`. Validation results are in [data points](docs/data-points.md), and download and sharing are in [files](docs/files.md).

### Follow jobs with real-time events

The real-time client keeps a connection open, and Alfred tells you when something happens to a job or a file, so you do not poll. It receives the events of every job and file in your workspace, not only of the ones this process created.

```ts
import { AlfredEvent, AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";
import type { FileDoneEvent } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY ?? ""
);

// Every job event, told apart by its name.
realtime.onJobEvent((event) => {
  switch (event.event_name) {
    case AlfredEvent.JobFinished:
      console.log("finished:", event.job_id, event.correlation_id);
      break;
    case AlfredEvent.JobFailed:
    case AlfredEvent.JobInvalid:
      console.error("not processed:", event.job_id, event.error_messages);
      break;
  }
});

// One kind of file event.
realtime.on<FileDoneEvent>(AlfredEvent.FileDone, (event) => {
  console.log("file done:", event.file_id, event.tag_name);
});

// Subscribe first, then wait for the connection, then create the job, so that no event is missed.
await realtime.waitUntilConnected();
await client.files.upload({
  url: "https://files.example.com/invoices/invoice-1042.pdf",
  correlation_id: "erp:invoice:INV-1042",
});
```

The open connection keeps the process running, and the callbacks are called for this job and for every later one. Call `realtime.disconnect()` to stop listening. Events sent while you are disconnected are not replayed, so read the job once with `client.jobs.get` when a missed event would matter. [Real-time events](docs/realtime.md) has the event catalogue, the payloads, reconnection and the delivery guarantees.

### Receive events at your own URL

Alfred can post the same events to a URL of yours instead. This receiver uses only Node's `http` module. A delivery is not signed, so keep the path secret and read the job from the API before you act.

```ts
import { createServer } from "node:http";
import { AlfredEvent, isUrlVerification, urlVerificationResponse } from "@tagshelf/alfred";
import type { WebhookDelivery } from "@tagshelf/alfred";

const path = "/alfred/replace-with-a-long-random-string";

const server = createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== path) {
    response.writeHead(404).end();
    return;
  }
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk);
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));

    // Alfred checks a new URL once, before it saves it: send the challenge back.
    if (isUrlVerification(body)) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(urlVerificationResponse(body)));
      return;
    }

    // Answer at once, then work on the event.
    response.writeHead(200).end();
    const event = (body as Partial<WebhookDelivery> | null)?.event;
    if (event?.event_name === AlfredEvent.JobFinished) {
      const job = await client.jobs.get(event.job_id);
      console.log("finished:", job.id, job.correlation_id);
    }
  } catch (error) {
    if (!response.headersSent) response.writeHead(400).end();
    console.error(error);
  }
});
server.listen(3000);

// With the receiver reachable over HTTPS, register its URL.
// A workspace has one webhook URL, so this replaces the one it had.
await client.accounts.registerWebhook(`https://hooks.example.com${path}`);
```

See [webhooks](docs/webhooks.md) for the body of a delivery, retries, duplicates and security.

### Classify a text without a job

Standalone classification picks one of the classes you send, so it needs no document types. The workspace must have the feature enabled, and each request is billed as a job.

```ts
import { ClassificationStatus } from "@tagshelf/alfred";

const { id } = await client.classifications.create({
  text: "INVOICE 0001. ACME S.R.L. Total due: 1,250.00 USD.",
  tags: [
    { name: "Invoice", description: "A bill for goods or services: seller, buyer, line items, total." },
    { name: "Receipt", description: "Proof that a payment was made." },
  ],
});

// The answer arrives later: read it every two seconds, for at most a minute.
let classification = await client.classifications.get(id);
for (let tries = 1; tries < 30 && classification.status === ClassificationStatus.Queued; tries++) {
  await new Promise((resolve) => setTimeout(resolve, 2000));
  classification = await client.classifications.get(id);
}

if (classification.status === ClassificationStatus.Completed) {
  console.log(classification.result.class, classification.result.score);
} else {
  console.log(`Classification ${id} is ${classification.status}.`);
}
```

`createFromFile` does the same for a PDF, an image or a text file. See [classification](docs/classification.md).

### Handle errors

Every failure is an `AlfredError`. Alfred's answers map to classes such as `NotFoundError`, `RateLimitError` and `ServerError`, and a request that got no answer is a `RequestError` or a `TimeoutError`.

```ts
import { AlfredError, NotFoundError, RateLimitError } from "@tagshelf/alfred";

try {
  const job = await client.jobs.get(job_id);
  console.log(job.stage);
} catch (error) {
  if (error instanceof NotFoundError) console.log("No such job.");
  else if (error instanceof RateLimitError) console.log(`Too many calls. Retry in ${error.retryAfter} seconds.`);
  else if (error instanceof AlfredError) console.error(`${error.name}: ${error.message}`);
  else throw error;
}
```

Reads (`GET`) are retried for you. Uploads and job creation are not, so check what arrived before you repeat one that timed out. See [errors](docs/errors.md) for every class and what each property carries.

### Set timeouts and retries, or use staging

The third argument sets the timeout of a call and how often a read is retried. `Environment.Staging` points the client at the staging environment.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const staging = new AlfredClient(
  Configuration.v1(Environment.Staging),
  { apiKey: process.env.ALFRED_API_KEY },
  { timeout: 30000, maxRetries: 3 }
);
```

Only reads are retried, after a network error, a timeout or an answer of 429, 502, 503 or 504. See [configuration](docs/configuration.md).

## What you can do

| Area | Accessor | Use it to | Page |
| --- | --- | --- | --- |
| Files | `client.files` | Upload local files or files at URLs, read details, download, change type, re-extract | [files](docs/files.md) |
| Sessions | `client.sessions` | Collect several local uploads into one job | [sessions](docs/sessions.md) |
| Jobs | `client.jobs` | Create, read, list, cancel and restart jobs | [jobs](docs/jobs.md) |
| Data points | `client.dataPoints` | Read extracted values and the definitions of a document type's data points | [data points](docs/data-points.md) |
| Document types | `client.tags` | List, read, create and update document types | [document types](docs/document-types.md) |
| Search | `client.search` | Find documents by the text of their values | [search](docs/search.md) |
| Remote sources | `client.sources` | Save, list and remove cloud storage that Alfred reads from | [sources](docs/sources.md) |
| Standalone classification | `client.classifications` | Classify a text or a file against classes you send | [classification](docs/classification.md) |
| Account and webhook registration | `client.accounts` | Check credentials and health, register a webhook URL, read workspace settings | [account](docs/account.md) |
| Real-time events | `AlfredRealTimeClient` | Receive job and file events over a socket | [realtime](docs/realtime.md) |
| Webhooks | `isUrlVerification`, `urlVerificationResponse` | Receive events at your own URL | [webhooks](docs/webhooks.md) |

States and other fixed lists of values are enums, such as `JobStage`, `FileStatus` and `AlfredEvent`. The REST API and real-time events share them, so `JobStage.Completed` means the same in an answer and in an event. The plain text (`"completed"`) works too. [Enums](docs/enums.md) lists them all.

## Authentication

Pass an API key, a username and password (OAuth), or HMAC credentials as the second argument of `AlfredClient`. If you pass none, the client reads the `ALFRED_API_KEY` environment variable. The real-time client accepts only an API key. See [authentication](docs/authentication.md).

## Upgrading from version 1

Version 2 changes the names in your code. Version 1 converted every key of every answer to camelCase. Version 2 hands data over exactly as Alfred sends it, so `sessionId` is now `session_id`, `fileSourcesCount` is `file_sources_count`, and the same holds for answers, real-time events and request options. The old camelCase spellings of request options still work, with a deprecation warning, and stop working in version 3. Dates in real-time events are no longer `Date` objects: they are ISO 8601 text. Method names, class names and client settings did not change.

Read the [migration guide](docs/migrating-to-v2.md) before you upgrade. It lists every renamed field and every change in behaviour.

## Documentation

Each area in the table above has its own page. These pages cover the rest:

| Page | What it covers |
| --- | --- |
| [Getting started](docs/getting-started.md) | Install, create a client, and a walkthrough from session to extracted values. |
| [Authentication](docs/authentication.md) | API key, OAuth and HMAC; the `ALFRED_API_KEY` variable; keeping credentials safe. |
| [Configuration](docs/configuration.md) | Environments, URLs, timeouts, retries and redirects. |
| [Enums](docs/enums.md) | Every enum and its values: job stages, file statuses, event names and the rest. |
| [Errors](docs/errors.md) | The error classes and how to handle them. |
| [Compatibility](docs/compatibility.md) | Supported Node and Alfred versions, dependencies and versioning. |
| [Migrating to version 2](docs/migrating-to-v2.md) | Every change from version 1 and how to move. |

The [documentation index](docs/README.md) lists every page. The documentation of the Alfred API itself is at <https://docs.tagshelf.dev>.

## Versioning and support

The library follows [semantic versioning](https://semver.org), and the [changelog](CHANGELOG.md) lists what each version changed. Report a bug or ask for a feature in the [issue tracker](https://github.com/tagshelfsrl/alfred-node/issues). Report a security problem privately, as described in the [security policy](https://github.com/tagshelfsrl/alfred-node/security/policy).

## Contributing

- Pull requests target the `development` branch. `master` holds reviewed releases.
- Titles start with a type and a scope, for example `fix(files): keep the original file name`.
- Run `npm ci`, `npm run lint`, `npm test` and `npm run build` before you open a pull request.
- `npm test` requires 100% coverage of statements, branches, functions and lines. Add tests with your change, and update the matching page in `docs/` when behaviour changes.

See the [contributing guide](CONTRIBUTING.md).

## License

[MIT](LICENSE).
