# @tagshelf/alfred

[![npm version](https://img.shields.io/npm/v/@tagshelf/alfred)](https://www.npmjs.com/package/@tagshelf/alfred) [![Build](https://github.com/tagshelfsrl/alfred-node/actions/workflows/on-merge.yml/badge.svg?branch=master)](https://github.com/tagshelfsrl/alfred-node/actions/workflows/on-merge.yml) [![Node version](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](docs/compatibility.md) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](#license)

Alfred is TagShelf's document processing platform: it classifies documents and extracts their data. This library is the Node.js and TypeScript client for it. It covers the REST API (sessions, files, jobs, data points, document types, search, remote sources, standalone classification and account calls) and the real-time event stream. It is typed, it never logs your credentials, and it has timeouts and retries built in.

## Install

```bash
npm install @tagshelf/alfred
```

Requirements:

- Node 18 or newer. Older versions are not tested or supported.
- The TypeScript declarations are included in the package.
- The package is CommonJS. Use it with `import` in TypeScript, `require` in CommonJS JavaScript, or named imports in ES modules. There is no separate ES module build. It is for Node only, not for browsers. See [configuration](docs/configuration.md#using-the-library-from-typescript-and-javascript).

## Quick start

This program uploads a local PDF, processes it as a job, waits for the job and prints the values Alfred extracted. Set `ALFRED_API_KEY` to your API key first.

```ts
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { AlfredClient, Configuration, Environment, JobStage } from "@tagshelf/alfred";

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
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const path = "invoice-1042.pdf";

  // 1. Open a session, upload the file into it, and create the job.
  const { session_id } = await client.sessions.create();
  const { file_id } = await client.files.uploadFile({
    session_id,
    file: {
      buffer: await readFile(path),
      original_name: basename(path),
      mimetype: "application/pdf",
    },
  });
  const { job_id } = await client.jobs.create({ session_id });

  // 2. Wait for the job to end, for at most ten minutes.
  const deadline = Date.now() + 10 * 60 * 1000;
  let job = await client.jobs.get(job_id);
  while (!ended.has(job.stage)) {
    if (Date.now() > deadline) throw new Error(`Job ${job_id} is still ${job.stage}.`);
    await sleep(5000);
    job = await client.jobs.get(job_id);
  }
  if (job.stage !== JobStage.Completed) throw new Error(`Job ${job_id} ended as ${job.stage}.`);

  // 3. Read the document type Alfred chose and the values it extracted.
  const file = await client.files.get(file_id);
  console.log(file.tag_name, file.classification_score);
  if (file.is_result_ready) {
    for (const value of await client.dataPoints.getValues(file_id)) {
      console.log(`${value.field_key}: ${value.value}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

Polling is the simplest way to wait. To be told when the job ends instead, use the real-time client:

```ts
import { AlfredEvent, AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";
import type { JobFinishedEvent } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(Configuration.v1(Environment.Production), process.env.ALFRED_API_KEY ?? "");
realtime.on<JobFinishedEvent>(AlfredEvent.JobFinished, (event) => console.log("finished:", event.job_id));
```

[Getting started](docs/getting-started.md) explains each step. [Real-time events](docs/realtime.md) covers the connection, the event catalogue and what delivery guarantees you get.

States and other fixed lists of values are enums, such as `JobStage`, `FileStatus` and `AlfredEvent` above. The REST API and real-time events share them, so `JobStage.Completed` means the same in an answer and in an event. [Enums](docs/enums.md) lists them all.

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

## Authentication

Pass an API key, a username and password (OAuth), or HMAC credentials as the second argument of `AlfredClient`. If you pass none, the client reads the `ALFRED_API_KEY` environment variable. The real-time client accepts only an API key. See [authentication](docs/authentication.md).

## Errors

Every failure is an `AlfredError`. Alfred's answers map to classes such as `NotFoundError`, `RateLimitError` and `ServerError`.

```ts
import { NotFoundError, RateLimitError } from "@tagshelf/alfred";

try {
  await client.jobs.get(jobId);
} catch (error) {
  if (error instanceof NotFoundError) console.log("No such job.");
  else if (error instanceof RateLimitError) console.log(`Retry in ${error.retryAfter}s.`);
  else throw error;
}
```

See [errors](docs/errors.md) for all classes and what each property carries.

## Configuration

The third argument sets the timeout and the number of retries. Only reads (`GET`) are retried, after a network error, a timeout or an answer of 429, 502, 503 or 504.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(
  Configuration.v1(Environment.Production),
  { apiKey: process.env.ALFRED_API_KEY },
  { timeout: 30000, maxRetries: 3 }
);
```

Use `Configuration.v1(Environment.Staging)` for the staging environment. See [configuration](docs/configuration.md).

## Upgrading from version 1

Version 2 changes the names in your code. Version 1 converted every key of every answer to camelCase. Version 2 hands data over exactly as Alfred sends it, so `sessionId` is now `session_id`, `fileSourcesCount` is `file_sources_count`, and the same holds for answers, real-time events and request options. The old camelCase spellings of request options still work, with a deprecation warning, and stop working in version 3. Dates in real-time events are no longer `Date` objects: they are ISO 8601 text. Method names, class names and client settings did not change.

Read the [migration guide](docs/migrating-to-v2.md) before you upgrade. It lists every renamed field and every change in behaviour.

## Documentation

Start at the [documentation index](docs/README.md). Every page stands on its own.

| Page | What it covers |
| --- | --- |
| [Getting started](docs/getting-started.md) | Install, create a client, and a walkthrough from session to extracted values. |
| [Authentication](docs/authentication.md) | API key, OAuth and HMAC; the `ALFRED_API_KEY` variable; keeping credentials safe. |
| [Configuration](docs/configuration.md) | Environments, URLs, timeouts, retries and redirects. |
| [Files](docs/files.md) | Upload local files and URLs, read file details, download, share, change type, re-extract. |
| [Sessions](docs/sessions.md) | Group several local uploads into one job. |
| [Jobs](docs/jobs.md) | Create, read, list, cancel and restart jobs; correlation ids; waiting for a job. |
| [Data points](docs/data-points.md) | Read extracted values with their confidence and validation, and data point definitions. |
| [Document types](docs/document-types.md) | List, read, create and update document types. |
| [Search](docs/search.md) | Find documents by the text of their values. |
| [Remote sources](docs/sources.md) | Save and manage cloud storage that Alfred reads files from. |
| [Classification](docs/classification.md) | Standalone classification of a text or a file. |
| [Account](docs/account.md) | Who am I, ping, status, webhook registration and workspace settings. |
| [Real-time events](docs/realtime.md) | Subscribe to job and file events; the event catalogue. |
| [Webhooks](docs/webhooks.md) | Receive events at your own URL and answer the verification check. |
| [Enums](docs/enums.md) | Every enum and its values: job stages, file statuses, event names and the rest. |
| [Errors](docs/errors.md) | The error classes and how to handle them. |
| [Compatibility](docs/compatibility.md) | Supported Node and Alfred versions, dependencies and versioning. |
| [Migrating to version 2](docs/migrating-to-v2.md) | Every change from version 1 and how to move. |

## Versioning and support

The library follows [semantic versioning](https://semver.org). Report a bug or ask for a feature in the [issue tracker](https://github.com/tagshelfsrl/alfred-node/issues). Report a security problem privately, as described in the [security policy](https://github.com/tagshelfsrl/alfred-node/security/policy). The documentation of the Alfred API is at <https://docs.tagshelf.dev>.

## Contributing

- Pull requests target the `development` branch. `master` holds reviewed releases.
- Titles start with a type and a scope, for example `fix(files): keep the original file name`.
- Run `npm ci`, `npm run lint`, `npm test` and `npm run build` before you open a pull request.
- `npm test` requires 100% coverage of statements, branches, functions and lines. Add tests with your change, and update the matching page in `docs/` when behaviour changes.

## License

MIT.
