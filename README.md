# Table of Contents
- [Table of Contents](#table-of-contents)
- [Overview](#overview)
  - [Alfred](#alfred)
  - [Features](#features)
  - [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Usage](#usage)
  - [Initialize the Client](#initialize-the-client)
    - [Environments description](#environments-description)
    - [Authentication Methods](#authentication-methods)
  - [Upload Files](#upload-files)
    - [Upload Files via Deferred Session (Binary Upload)](#upload-files-via-deferred-session-binary-upload)
    - [Upload Files via Remote Sources (URL Upload)](#upload-files-via-remote-sources-url-upload)
    - [Choosing the Right Upload Method](#choosing-the-right-upload-method)
  - [Create Jobs (Deferred Session Only)](#create-jobs-deferred-session-only)
  - [Get Job Information](#get-job-information)
  - [Get File Information](#get-file-information)
  - [Download Files](#download-files)
  - [Retrieve Data Points](#retrieve-data-points)
  - [Real-Time Events](#real-time-events)
    - [Getting started](#getting-started)
    - [Event Payloads](#event-payloads)
    - [File Events](#file-events)
    - [Job Events](#job-events)
    - [Specific Event Listening](#specific-event-listening)
    - [Events Sent Under Another Name](#events-sent-under-another-name)
    - [Available Event Types](#available-event-types)
    - [Connection Lifecycle](#connection-lifecycle)
    - [Errors in Callbacks](#errors-in-callbacks)
    - [Disconnect](#disconnect)
- [Reference](#reference)
  - [`AlfredClient`](#alfredclient)
    - [Constructor](#constructor)
    - [Client Configuration](#client-configuration)
    - [Error Handling](#error-handling)
    - [Authentication](#authentication)
    - [Domains](#domains)
    - [Session Domain Methods](#session-domain-methods)
      - [-  `create()` Method](#---create-method)
      - [-  `get()` Method](#---get-method)
    - [File Domain Methods](#file-domain-methods)
      - [`uploadFile()` Method](#uploadfile-method)
      - [`upload()` Method](#upload-method)
      - [`get()` Method](#get-method-1)
      - [`download()` Method](#download-method)
    - [Job Domain Methods](#job-domain-methods)
      - [`create()` Method](#create-method)
      - [`get()` Method](#get-method)
      - [`getAll()` Method](#getall-method)
      - [`cancel()` Method](#cancel-method)
      - [`restart()` Method](#restart-method)
      - [`checkSources()` Method](#checksources-method)
    - [Data Points Domain Methods](#data-points-domain-methods)
      - [`getValues()` Method](#getvalues-method)
    - [Classification Domain Methods](#classification-domain-methods)
      - [`create()` Method](#create-method-1)
      - [`createFromFile()` Method](#createfromfile-method)
      - [`get()` Method](#get-method-2)
    - [Account Domain Methods](#account-domain-methods)
      - [`whoAmI()` Method](#whoami-method)
- [Contributing](#contributing)
- [License](#license)


# Overview

`alfred-node` is a TypeScript/Node.js library that provides a streamlined approach to integrate with Alfred's Intelligent Process Automation platform. It enables developers to manage accounts, process and manipulate data points, handle job creation and management, manage sessions, and handle file operations with ease.

## Alfred

Alfred is a powerful document processing platform that enables you to extract, index, and search through large document collections with ease. It offers a wide range of features, including:

- **Job Management**: Provides a robust job management system that allows you to schedule and monitor document processing jobs.

- **Tagging**: Tag documents based on their content, making it easy to organize and search through large document collections.

- **Extraction**: Can extract specific data from PDFs, images, and other documents with ease using its powerful extraction engine.

- **Indexing**: Powerful indexing engine that can index and search through millions of documents in seconds.

- **Integration**: Alfred can be easily integrated into your existing applications using its powerful [API](https://docs.tagshelf.dev) and SDKs.

- **Scalability**: Alfred is designed to scale with your needs, whether you're processing thousands of documents a day or millions.

## Features

- **Comprehensive Authentication Support**: Seamlessly handles OAuth, HMAC, and API key authentication methods, simplifying the process of connecting to the Alfred API.
- **Domain-Specific Operations**: Offers specialized support for File and Job operations, enabling developers to intuitively manage and interact with API resources.
- **Cross-Platform Compatibility**: Designed to be fully compatible across .NET Core, .NET Standard, and .NET Framework 4.7.2, ensuring broad usability in diverse development environments.
- **Minimal Dependencies**: Crafted to minimize external dependencies, facilitating an easier integration and deployment process with reduced conflict risk.
- **Real-Time Event Monitoring**: Provides an event monitoring system that allows developers to receive real-time updates on Job and File events within the Alfred platform.

## Prerequisites

Before you can use the `alfred-node` library, you need to:

- Have an Alfred account. If you don't have one, reach out to [TagShelf](https://tagshelf.com/) to get started.
- Choose the authentication method that best suits your needs. Please see the authentication section in the [official API documentation](https://docs.tagshelf.dev/authentication) for more information.
- Node.js version 18 or higher. (Working on the library itself, that is running its lint, tests and build, needs Node.js 20 or newer; `.nvmrc` selects 22.)

# Installation

To use the `alfred-node` library, first install it via npm:

```bash
npm install @tagshelf/alfred
```

or using yarn:

```bash
yarn add @tagshelf/alfred
```

# Usage

## Initialize the Client

Begin by creating an instance of the Alfred client using the desired environment (Production or Staging) along with your preferred authentication method. You can find detailed information about the Alfred Client in the reference section of this document


### Environments description

**Production**: The production environment are used for live applications and real-world scenarios. It is recommended to use this environment for production-ready applications. The frontend URL for the production environment is https://app.tagshelf.com


**Staging**: The staging environment is used for testing and development purposes. It is recommended to use this environment for testing and development scenarios. The frontend URL for the staging environment is https://staging.tagshelf.com
Check out this simple example in TypeScript to get up and running:

### Authentication Methods
To obtain the necessary credentials for the following authentication methods, please refer to authentication section in the [official API documentation](https://docs.tagshelf.dev/authentication) or contact the Alfred support team.

The following examples demonstrate how to initialize the client with different environments and different authentication methods:

For API Key authentication:
```typescript
import { AlfredClient, Configuration } from "@tagshelf/alfred";

// Choose environment
const config: Configuration = Configuration.default("production");

// Initialize Alfred client with API Key
const client: AlfredClient = new AlfredClient(config, {
    apiKey: "your-api-key",
});
```

For HMAC authentication:
```typescript
import { AlfredClient, Configuration } from "@tagshelf/alfred";

// Choose environment
const config: Configuration = Configuration.default("production");

// Initialize Alfred client with HMAC
const client: AlfredClient = new AlfredClient(config, {
    hmac: {
        apiKey: "your-api-key",
        secretKey: "your-secret-key",
    }
});
```

In the Alfred console, the "Secret key" identifies your account to the API and is sent with every request, so it goes in `secretKey`. The "API key" is the key your requests are signed with and is never sent, so it goes in `apiKey`.

For OAuth authentication:
```typescript
import { AlfredClient, Configuration } from "@tagshelf/alfred";

// Choose environment
const config: Configuration = Configuration.default("production");

// Initialize Alfred client with OAuth
const client: AlfredClient = new AlfredClient(config, {
    oauth: {
        username: "your-username",
        password: "your-password",
    }
});
```

## Upload Files

Alfred provides **two distinct workflows** for uploading files, each suited for different use cases:

1. **Deferred Session Workflow (Binary Upload)**: Upload files from your local machine using binary/stream data, then manually create a job
2. **Remote Sources Workflow (URL Upload)**: Upload files from URLs or cloud storage, and a job is automatically created

### Upload Files via Deferred Session (Binary Upload)

This workflow is ideal when you have **local files** (binary data) that need to be uploaded. The process involves three steps:

**Step 1: Create a Deferred Session**

First, create a deferred session to get a session ID that will link your files together.

```typescript
import { AlfredClient, Configuration, CreateSessionResult } from "@tagshelf/alfred";

// ... Initialization code here ...

// Step 1: Create a deferred session
const session: CreateSessionResult = await client.sessions.create();
console.log("Session ID:", session.sessionId);
```

**Step 2: Upload Files (Binary/Stream)**

Upload one or more files using the session ID. Each file is uploaded individually as binary data.

```typescript
import { UploadFilePayload } from "@tagshelf/alfred";
import * as fs from "fs";

// Upload first file
const file1Payload: UploadFilePayload = {
    file: {
        buffer: fs.readFileSync("./invoice1.pdf"),
        originalName: "invoice1.pdf",
        mimetype: "application/pdf",
    },
    sessionId: session.sessionId,
    metadata: {
        invoiceNumber: "INV-2025-001",
        customerName: "Acme Corp",
    },
};

const file1Response = await client.files.uploadFile(file1Payload);
console.log("File 1 uploaded:", file1Response.fileId);

// Upload second file (same session)
const file2Payload: UploadFilePayload = {
    file: {
        buffer: fs.readFileSync("./invoice2.pdf"),
        originalName: "invoice2.pdf",
        mimetype: "application/pdf",
    },
    sessionId: session.sessionId,
    metadata: {
        invoiceNumber: "INV-2025-002",
        customerName: "Global Inc",
    },
};

const file2Response = await client.files.uploadFile(file2Payload);
console.log("File 2 uploaded:", file2Response.fileId);
```

Optionally pass `channel` (for example `"api"`) in the payload to record where the file came from.

> **File names:** Alfred stores the file name with everything except letters `A-Z a-z`, digits, `-`, `_` and `.` removed. Spaces and accented letters are dropped, so `"my résumé 1.pdf"` is stored as `"myrsum1.pdf"`. The name you send does not round-trip; use plain names or keep your own reference in `metadata`.

**Step 3: Create Job to Process Files**

Once all files are uploaded, create a job using the session ID. This triggers the processing of all files uploaded to that session.

> **Important:** You cannot create a job if no files have been uploaded to the session.

```typescript
import { CreateJob, CreateJobResult } from "@tagshelf/alfred";

// Step 3: Create job to process all files in the session
const job: CreateJob = {
    sessionId: session.sessionId,
    metadata: {
        batchId: "BATCH-2025-001",
        processedBy: "automated-workflow",
    },
    channel: "api",
};

const jobResult: CreateJobResult = await client.jobs.create(job);
console.log("Job created:", jobResult.jobId);
// Now Alfred will process all files uploaded to this session
```

For more information about deferred sessions, see the [Deferred Session API documentation](https://docs.tagshelf.dev/enpoints/deferred-session).

### Upload Files via Remote Sources (URL Upload)

This workflow is ideal when files are already hosted remotely (URLs, AWS S3, GCP, DigitalOcean, etc.). **The job is created automatically** in the same API call - no session management needed.

> **Key Difference:** Unlike deferred sessions, this method **automatically creates a job** and Alfred downloads the files using the provided URLs.

```typescript
import { AlfredClient, Configuration, FileUploadPayload } from "@tagshelf/alfred";

// ... Initialization code here ...

// Upload single file from URL (job created automatically)
const remoteUploadPayload: FileUploadPayload = {
    url: "https://example.com/invoice.pdf",
    metadata: {
        documentType: "invoice",
        source: "external-system",
    },
    parentFilePrefix: "invoices/2025",
};

const response = await client.files.upload(remoteUploadPayload);
console.log("Job created:", response.jobId);
// Alfred will automatically download and process the file
```

**Upload Multiple Files from URLs**

```typescript
// Upload multiple files from URLs (single job for all files)
const multipleFilesPayload: FileUploadPayload = {
    urls: [
        "https://example.com/document1.pdf",
        "https://example.com/document2.pdf",
        "https://example.com/document3.pdf",
    ],
    metadata: [
        { documentId: "DOC-001", type: "invoice" },
        { documentId: "DOC-002", type: "receipt" },
        { documentId: "DOC-003", type: "contract" },
    ],
    propagateMetadata: false, // Each file gets its corresponding metadata
};

await client.files.upload(multipleFilesPayload);
```

**Upload from Cloud Storage (AWS S3, GCP, DigitalOcean)**

```typescript
// Upload from configured cloud storage source
const cloudStoragePayload: FileUploadPayload = {
    source: "my-s3-bucket", // Pre-configured source name in Alfred
    container: "invoices",
    fileName: "2025/january/invoice-001.pdf",
    metadata: {
        documentType: "invoice",
        year: "2025",
    },
};

await client.files.upload(cloudStoragePayload);
```

**Result, correlation ID, password and priority**

The upload creates a job and returns `{ jobId, correlationId, warnings? }`. `correlationId` is the value you sent (an empty string when none) and `warnings` is present only when the API raised some.

```typescript
const result = await client.files.upload({
    url: "https://example.com/protected.pdf",
    correlationId: "order-4711", // your own identifier, at most 512 characters
    password: "secret",          // for password-protected files
    priority: "high",            // "low" | "normal" | "high" | "urgent"
});

console.log(result.jobId, result.correlationId, result.warnings);
```

**Decompose a file**

Set `decompose: true` to split the file into its parts. `pageRotation` (in degrees) is only read together with `decompose`, and `parentFilePrefix` is applied with `decompose`.

```typescript
await client.files.upload({
    url: "https://example.com/scan.pdf",
    decompose: true,
    pageRotation: 90,
    parentFilePrefix: "scans/2025",
});
```

> **Deprecated:** `filename` and `filenames` still work but are deprecated. Use `fileName` and `fileNames`; when both spellings are given, the new one wins. `metadata` is sent exactly as you write it; its keys are never renamed.

For more information about remote sources, see the [Remote Sources API documentation](https://docs.tagshelf.dev/enpoints/file/source).

### Choosing the Right Upload Method

| Feature | Deferred Session (Binary) | Remote Sources (URL) |
|---------|--------------------------|----------------------|
| **File Location** | Local files, binary data | URLs, cloud storage |
| **Job Creation** | Manual (Step 3) | Automatic |
| **Session Required** | Yes | No |
| **Use Case** | Uploading from local system | Files already hosted remotely |
| **File Download** | Not needed (already binary) | Alfred downloads files |
| **API Calls** | 3 steps (session → upload → job) | 1 step (upload creates job) |

## Create Jobs (Deferred Session Only)

> **Note:** This section applies **only to the Deferred Session workflow**. When using Remote Sources (URL upload), jobs are created automatically and you don't need to call this method.

A Job represents a single unit of work that groups one or more Files within Alfred. When using deferred sessions, after uploading your files, you must manually create a job to trigger processing.

For more information about jobs, see the [Job API documentation](https://docs.tagshelf.dev/enpoints/job).

```typescript
import { AlfredClient, Configuration, CreateJob, CreateJobResult } from "@tagshelf/alfred";

// ... Initialization code here ...

// Step 1: Create a deferred session
const session = await client.sessions.create();

// Step 2: Upload files to the session
// (See "Upload Files via Deferred Session" examples above)

// Step 3: Create a job to process all files in the session
const job: CreateJob = {
    sessionId: session.sessionId,
    propagateMetadata: true,
    metadata: {
        batchId: "BATCH-2025-001",
        processedBy: "automated-workflow",
    },
    channel: "api",
    parentFilePrefix: "processed/invoices",
};

const jobResult: CreateJobResult = await client.jobs.create(job);
console.log("Job created with ID:", jobResult.jobId);
// Output: Job created with ID: 12345678-1234-1234-1234-123456789abc
```

**Advanced Job Options**

```typescript
// Merge multiple files into a single PDF
const mergeJob: CreateJob = {
    sessionId: session.sessionId,
    merge: true, // Combine all files into a single PDF
    metadata: {
        mergedDocument: "Combined Invoice Package",
        year: "2025",
    },
};

await client.jobs.create(mergeJob);

// Decompose PDF into individual pages
const decomposeJob: CreateJob = {
    sessionId: session.sessionId,
    decompose: true, // Split PDF into individual pages
    pageRotation: 90, // Rotate pages 90 degrees if needed
    metadata: {
        documentType: "contract",
    },
};

await client.jobs.create(decomposeJob);
```

**Correlation id, password and priority**

```typescript
const trackedJob: CreateJob = {
    sessionId: session.sessionId,
    correlationId: "order-42", // your own reference, up to 512 characters
    password: "s3cret", // for password-protected PDF, zip or Office files
    priority: "high", // "low" | "normal" | "high" | "urgent"
};

const { jobId, correlationId } = await client.jobs.create(trackedJob);
console.log(jobId, correlationId); // correlationId is "" when you sent none
```

- `correlationId` is opaque and case-sensitive, is never deduplicated (two jobs can share one), and can be up to 512 characters once surrounding spaces are removed; a longer one is refused with HTTP 400. You can later find the job with `client.jobs.getAll({ correlationId })`.
- `password` is refused with HTTP 400 where the feature is not enabled.
- Job creation and remote file uploads accept only `low`, `normal`, `high`, or `urgent` in TypeScript. A workspace-level setting can override the value you send. Priorities read from Alfred can include newer values.


## Get Job Information

Once you've triggered a Job, you can get its information by providing the job ID.
This way you can check the stage or status of the job processing so you can access to its results.
For more information about the job stages please visit the Job section of our [official documentation](https://docs.tagshelf.dev/enpoints/job).

Since Alfred 1.130.0, `client.jobs.get(id)` returns a short **summary** of the job. The collections `files`, `metadata`, `fileUrls` and `errorMessages` are only part of the **full** view, which you ask for with `{ view: "full" }`. The full view is available to API keys and Account Admins; anyone else gets HTTP 403.

```typescript
import { AlfredClient, Configuration, JobSummary, JobFull } from "@tagshelf/alfred";

// ... Initialization code here ...

const jobId = "12345678-1234-1234-1234-123456789abc";

// Summary (default)
const summary: JobSummary = await client.jobs.get(jobId);
console.log("Job stage:", summary.stage);
console.log("File count:", summary.fileCount);
console.log("Finished files:", summary.finishedFiles);
console.log("Failed files:", summary.failedFilesCount);

// Full view
const full: JobFull = await client.jobs.get(jobId, { view: "full" });
console.log("Job metadata:", full.metadata); // a JSON string, "" when none
console.log("Job files:", full.files);

// Full view without the heavy collections
const light = await client.jobs.get(jobId, {
    view: "full",
    exclude: ["files", "fileUrls"], // or "files,fileUrls"
});
```

**Upgrading from an earlier version**

```typescript
// Before: returned the full record
const job = await client.jobs.get(jobId);
console.log(job.files, job.metadata);

// After: ask for the full view when you need those fields
const job = await client.jobs.get(jobId, { view: "full" });
console.log(job.files, job.metadata);
```

`JobResult` is still exported as an alias of `JobFull` and is deprecated.

On Alfred 1.127.x–1.129.x, use `jobs.getAll()` for summaries and `jobs.get(id, { view: "full" })` for details. These versions ignore `view`; asking for a detail summary or a full list throws instead of returning the wrong type. Their files do not include `groupRole`, `isProcessingUnit` or `isResultReady`. Older job records lack the fields these methods require and are not supported.

The summary's `priority` is lowercase (`"high"`), while the full view's is capitalised (`"High"`). If an otherwise compatible detail record sends a numeric priority, the SDK maps `0`–`3` to `Low`, `Normal`, `High` and `Urgent`. It rejects unknown numbers rather than guessing a name.

### List Jobs

`client.jobs.getAll()` returns one page of jobs. Use `hasMore` to walk through all pages.

```typescript
let page = 1;
while (true) {
    const result = await client.jobs.getAll({ page, pageSize: 50 });
    for (const job of result.items) {
        console.log(job.id, job.stage);
    }
    if (!result.hasMore) break;
    page++;
}
```

Filters and rules:

- `page` starts at 1 and `pageSize` must be between 10 and 100.
- `sortDirection`: `"ASC"` or `"DESC"`. By default the most recently updated jobs come first.
- `startDate` and `endDate` are calendar days (`"YYYY-MM-DD"`, or a `Date`, sent as its UTC date). An end date needs a start date, and future dates are not allowed.
- `correlationId` matches exactly and is case-sensitive.
- `channel` filters by channel.
- `view: "full"` returns full records, without `files`, `fileUrls` and `errorMessages`.

```typescript
const result = await client.jobs.getAll({
    startDate: "2026-11-01",
    endDate: "2026-11-25",
    correlationId: "order-42",
    sortDirection: "ASC",
});
```

### Cancel, Restart and Check Sources

```typescript
const { canceled } = await client.jobs.cancel(jobId);

// Restart; pass redownloadRemoteFiles to fetch remote files again
const { restarted } = await client.jobs.restart(jobId, { redownloadRemoteFiles: true });

// Check that remote sources can still be downloaded
const { available, unavailableUrls } = await client.jobs.checkSources(jobId);
```

If Alfred refuses a restart (for example because sources are missing) the call throws an `HTTPError` (HTTP 409 or 400) whose body explains the reason.

## Get File Information

You can retrieve detailed information about a file using its ID.

```typescript
import { AlfredClient, Configuration, FileDetails } from "@tagshelf/alfred";

// ... Initialization code here ...

// Get file details by ID
const fileId = "87654321-4321-4321-4321-210987654321";
const fileInfo: FileDetails = await client.files.get(fileId);

console.log("File name:", fileInfo.fileName);
console.log("File size:", fileInfo.fileSize);
console.log("Tag name:", fileInfo.tagName);
console.log("Status:", fileInfo.status);
console.log("Classification score:", fileInfo.classificationScore);
```

`File` is still exported as a deprecated alias of `FileDetails`. See [`get()` Method](#get-method-1) in the reference for every field.

## Download Files

You can download processed files from Alfred.

```typescript
import { AlfredClient, Configuration, DownloadResult } from "@tagshelf/alfred";
import * as fs from "fs";

// ... Initialization code here ...

// Download file by ID
const fileId = "87654321-4321-4321-4321-210987654321";
const downloadResult: DownloadResult = await client.files.download(fileId);

// Save to disk
fs.writeFileSync(downloadResult.originalName, downloadResult.buffer);

console.log("Downloaded:", downloadResult.originalName);
console.log("MIME type:", downloadResult.mimetype);
console.log("Size:", downloadResult.buffer.length, "bytes");
```

`originalName` is read from the `Content-Disposition` header: the `filename*=` form (percent-decoded) is preferred, then a quoted `filename="..."`, then a plain `filename=`. Quotes and anything after a `;` are removed. The name is then reduced to a bare file name: a `\` counts as `/`, only the last path segment is kept, control characters (such as a NUL or a line break) are removed, the result is trimmed, and `.`, `..` or an empty result becomes an empty string. Ordinary names (spaces, accents, dots, parentheses) are not changed. The name is still data that came from outside, so choose the folder yourself, for example with `path.join(downloadsFolder, name)`, and handle an empty name. When the header is missing, `originalName` is an empty string and `mimetype` falls back to `application/octet-stream`.

## Retrieve Data Points

Data Points are the core of Alfred's platform and represent data that you want to extract. Once your job is processed,
you can retrieve the data points from the files if the job was successful. For more information visit the Metadata section of our [official documentation](https://docs.tagshelf.dev/enpoints/metadata).

> [!IMPORTANT]  
> Data Points were previously known as Metadata.

```typescript
import { AlfredClient, Configuration, DataPointResult } from "@tagshelf/alfred";

// ... Initialization code here ...

// Get Data Points by File ID
const fileId = "87654321-4321-4321-4321-210987654321";
const dataPoints: DataPointResult[] = await client.dataPoints.getValues(fileId);

// Process extracted data points
dataPoints.forEach((dataPoint) => {
    console.log(`${dataPoint.fieldKey}: ${dataPoint.value}`);
    console.log(`Confidence: ${dataPoint.classificationScore}`);
});
```

Each row carries these fields:

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Value ID |
| `fileLogId` | string | File log ID |
| `metadataId` | string | ID of the data point definition |
| `metadataName` | string | Display label. It can be renamed, so do not key an integration on it |
| `fieldKey` | string | Stable machine key of the data point (for example `invoice_number`). Key your integration on this |
| `value` | string | Final value, after formatting rules. `""` when nothing was found |
| `classificationScore` | number | Confidence from 0 to 1 |
| `extractedValue` | string (optional) | The extractor's original output. Present only when formatting rules changed it; when absent, `value` is the original |
| `normalizedValue` | string (optional) | Value after type normalization. In practice on every row, `""` when there is no value |
| `validation` | object (optional) | Recorded result of the validation rules, present only when validation ran for this value |

### Found or not found

A data point that was not found in the document is still returned, with `value: ""` and `classificationScore: 0`.
A found value has a non-empty `value`.

```typescript
const found = dataPoints.filter((dp) => dp.value !== "");
const notFound = dataPoints.filter((dp) => dp.value === "" && dp.classificationScore === 0);
```

### Validation results

When validation ran, `validation` is normally an object with a `status` (`"passed"`, `"failed"` or `"skipped"`) and
one entry per rule in `results`. Each result has `passed`, `skipped`, `severity` (`0` info, `1` warning, `2` error),
`blocksCompletion` and an optional `message`. An older stored form is a bare array of result items, and text Alfred
could not parse arrives as a plain string, so check the shape before reading it.

```typescript
import { DataPointValidation } from "@tagshelf/alfred";

for (const dp of dataPoints) {
    const v = dp.validation;
    if (!v || typeof v === "string") continue;
    const results = Array.isArray(v) ? v : (v as DataPointValidation).results;
    for (const r of results.filter((r) => !r.passed && !r.skipped)) {
        console.log(`${dp.fieldKey}: ${r.message ?? r.validatorId} (severity ${r.severity})`);
    }
}
```

The SDK converts response keys to camelCase by lowercasing the first letter of each key. Keys inside a result's
`metadata` object that are written in capitals (for example `URL`) therefore come back as `uRL`; treat those keys as
opaque.

### Wait for the file to finish

A file that has not finished processing answers **404**, not an empty list. A file whose document type has no data
points also answers 404. Wait for the file to finish (for example with the file-done event of the real-time client, or
by checking the job's status) before asking for values.

## Real-Time Events

The `alfred-node` library provides a way to listen to events emitted by Alfred IPA in real-time through a websockets implementation. This feature is particularly useful when you need to monitor the progress of a Job, File, or any other event that occurs within the Alfred platform. To see more information visit our [official documentation](https://docs.tagshelf.dev/event-api).

### Getting started

To get started, you need to create an instance of the AlfredRealTimeClient class. The real-time client authenticates with an API key only, and receives the events of the account that key belongs to.

```typescript
import { Configuration, AlfredRealTimeClient } from "@tagshelf/alfred";

const config = Configuration.default("production");
const realTimeClient = new AlfredRealTimeClient(config, "your-api-key");

// Optional: wait until the connection is established (10 seconds by default)
await realTimeClient.waitUntilConnected();
```

The client connects in the background as soon as it is created, so register your callbacks right away, before you create the jobs you want to follow. Events sent while the client is not connected are not replayed. See [Connection Lifecycle](#connection-lifecycle) for reconnections and connection errors.

### Event Payloads

Alfred sends every event on one of three streams: `job_event`, `file_event` and `bulk_task_event`. The kind of event is in the payload's `eventName`, for example `alfred_event_job_finished`. A finished job arrives like this:

```typescript
{
    eventName: "alfred_event_job_finished",
    companyId: "fb9268c7-...",
    companyName: "TAGSHELF",
    jobId: "caaeb741-...",
    correlationId: "invoice-1042",          // only when the job has one
    creationDate: Date,                     // 2026-11-26T16:34:41.500Z
    updateDate: Date,                       // 2026-11-26T16:35:06.594Z
    timestamp: Date,                        // when the event happened
}
```

Things to know about the payload:

- Field names are camelCase versions of the fields Alfred sends (`job_id` becomes `jobId`).
- A field without a value is left out of the payload. For example `correlationId` is only there when the job has one, `metadata` only when the job has metadata, and `companyName` can be missing from `alfred_event_job_create`. Check that a field is present before you read it. Some fields are sent as `null` instead, such as `tagId` and `tagName` before a file is classified.
- `creationDate`, `updateDate` and `timestamp` are `Date` objects. Alfred sends these dates in UTC, sometimes without a timezone suffix (`"2026-11-26T16:34:41.94"`); the SDK always reads them as UTC, whatever the timezone of your machine. A date that is missing or `null` is left as it is.
- `timestamp` is the UTC time the event happened. Alfred before 1.131.0 does not set it: it arrives as a date in year 1 (`0001-01-01T00:00:00.000Z`), so use `updateDate` there. `creationDate` and `updateDate` are those of the job or file the event is about.
- Only the event itself is delivered. The envelope that webhook deliveries carry (`event_id`, `event_type`, `event_time`) is not sent to the real-time client, so `eventId` and `eventTime` are never present.

### File Events

These events are specifically designed to respond to a variety of actions or status changes related to Files. The library provides fully typed file events for type safety. To see more details about File events, visit our [official documentation](https://docs.tagshelf.dev/event-api/fileevents).

```typescript
import { FileEvent, AlfredEvent } from "@tagshelf/alfred";

// Listen to all file events with full typing
realTimeClient.onFileEvent((event: FileEvent) => {
    console.log("File event received:", event.eventName);
    console.log("Company ID:", event.companyId);

    // Type-safe event handling based on event name
    switch (event.eventName) {
        case AlfredEvent.FileDone:
            console.log("File processing completed!");
            console.log("File ID:", event.fileId);
            console.log("Tag Name:", event.tagName); // null when the file has no document type
            console.log("File Status:", event.fileStatus);
            break;

        case AlfredEvent.FileStatusUpdate:
            console.log("File status updated");
            console.log("File ID:", event.fileId);
            console.log("Classification Score:", event.classificationScore);
            console.log("New Status:", event.fileStatus);
            break;

        case AlfredEvent.FileFailed:
            console.log("File processing failed");
            console.log("File ID:", event.fileId);
            console.log("Errors:", event.errorMessages ?? []);
            break;

        case AlfredEvent.FileMove:
            console.log("File moved");
            console.log("File ID:", event.fileId);
            console.log("From:", event.previousFileDirectory);
            console.log("To:", event.newFileDirectory);
            break;
    }
});
```

### Job Events

Alfred performs asynchronous document classification, extraction, and indexing on a variety of file types. The events detailed here offer insights into how a Job progresses, fails, retries, or completes its tasks. To see more details about Job events, visit our [official documentation](https://docs.tagshelf.dev/event-api/jobevents).

```typescript
import { JobEvent, AlfredEvent } from "@tagshelf/alfred";

// Listen to all job events with full typing
realTimeClient.onJobEvent((event: JobEvent) => {
    console.log("Job event received:", event.eventName);
    console.log("Job ID:", event.jobId);

    // Type-safe event handling based on event name
    switch (event.eventName) {
        case AlfredEvent.JobCreate:
            console.log("Job created!");
            console.log("File Count:", event.fileCount);
            console.log("User:", event.userName);
            console.log("Metadata:", event.metadata ?? "none");
            break;

        case AlfredEvent.JobStart:
            console.log("Job processing started");
            break;

        case AlfredEvent.JobStageUpdate:
            console.log("Job stage updated");
            console.log("New Stage:", event.stage);
            break;

        case AlfredEvent.JobFinished:
            console.log("Job completed successfully!");
            break;

        case AlfredEvent.JobFailed:
            console.log("Job failed");
            console.log("Retries:", event.retries);
            console.log("Exceeded Retries:", event.exceededRetries);
            break;

        case AlfredEvent.JobInvalid:
            console.log("Job is invalid");
            console.log("Has Broken Input Sources:", event.hasBrokenInputSources);
            break;

        case AlfredEvent.JobCancelled:
            console.log("Job cancelled:", event.cancellationReason);
            break;

        case AlfredEvent.JobExpired:
            console.log("Job expired after", event.expirationDays, "days");
            break;

        // Alfred before 1.131.0 sends "exceeded retries" as JobRetry
        case AlfredEvent.JobRetry:
        case AlfredEvent.JobExceededRetries:
            console.log("Job exceeded retry limit");
            console.log("Retries:", event.retries);
            break;
    }
});
```

A stream callback receives the payload with the `eventName` Alfred sent, so write a stream callback for both names of the two events in [Events Sent Under Another Name](#events-sent-under-another-name). Subscriptions to a single event (below) handle both for you.

### Specific Event Listening

You can also listen to specific events using the `on()` method. This is useful when you want to monitor a particular event type or when new events are introduced that have not yet received dedicated methods in the library.

```typescript
import {
    AlfredEvent,
    FileDoneEvent,
    FileExtractedDataCreateEvent,
    JobFinishedEvent,
} from "@tagshelf/alfred";

// Listen to a specific job event
realTimeClient.on<JobFinishedEvent>(AlfredEvent.JobFinished, (event) => {
    console.log("Job finished:", event.jobId);
});

// Listen to a specific file event
realTimeClient.on<FileDoneEvent>(AlfredEvent.FileDone, (event) => {
    console.log("File done:", event.fileId);
    console.log("Tag applied:", event.tagName);
});

// Listen to file extraction data events
realTimeClient.on<FileExtractedDataCreateEvent>(
    AlfredEvent.FileExtractedDataCreate,
    (event) => {
        console.log("Data extracted from file:", event.fileLogId);
        console.log("Extracted content:", event.content);
        console.log("Provider:", event.provider);
    }
);
```

How it works: the real-time server has no per-event subscription. It sends every event of a stream to every client of the account, and the SDK calls your callback only for payloads whose `eventName` matches the name you registered. Every event still travels over the connection; the filtering happens in your process.

Rules:

- Registering is additive: you can register several callbacks for the same name, and all of them are called, in the order you registered them.
- For each event, the stream callbacks (`onJobEvent`, `onFileEvent`, `onBulkTaskEvent`) are called first, then the callbacks registered with `on()` for that event. A callback registered under several matching names is called once per event.
- `on()` also accepts the stream names `"job_event"`, `"file_event"` and `"bulk_task_event"`, and event names as plain strings (`"alfred_event_job_finished"`).
- `off(eventName, callback)` removes one callback; `off(eventName)` removes every callback registered for that name. Stream callbacks are registered under the stream names, so `off("job_event", callback)` removes a callback passed to `onJobEvent`.

```typescript
const onFinished = (event: JobFinishedEvent) => console.log("Finished:", event.jobId);

realTimeClient.on(AlfredEvent.JobFinished, onFinished);
// ...
realTimeClient.off(AlfredEvent.JobFinished, onFinished);
```

### Events Sent Under Another Name

Alfred before 1.131.0 sends two events under the name of another event. The SDK recognises them, so a subscription to either name works with every version of Alfred:

| Subscribe to | Alfred before 1.131.0 sends | Alfred 1.131.0 and later sends |
| --- | --- | --- |
| `AlfredEvent.JobExceededRetries` | `alfred_event_job_retry` with `exceededRetries: true` | `alfred_event_job_exceeded_retries` |
| `AlfredEvent.FileRemoveTag` | `alfred_event_file_change_tag` with `tagBeingRemovedId` (and no `newTagId`) | `alfred_event_file_remove_tag` |

Each payload is delivered once to each callback. The payload keeps the `eventName` Alfred sent, so on Alfred before 1.131.0 a `JobExceededRetries` callback sees `eventName: "alfred_event_job_retry"`. Callbacks registered for `AlfredEvent.JobRetry` or `AlfredEvent.FileChangeTag` also receive those payloads, because that is their name. `AlfredEvent.JobRetry` is deprecated: before 1.131.0 Alfred sent it only for jobs that used up their retries, and from 1.131.0 it is not sent at all.

### Available Event Types

The library supports the following event types through the `AlfredEvent` enum:

**Job Events** (stream `job_event`, callback `onJobEvent`):
- `AlfredEvent.JobCreate` - Job is created
- `AlfredEvent.JobStart` - Job processing starts
- `AlfredEvent.JobStageUpdate` - Job stage changes
- `AlfredEvent.JobFinished` - Job completes successfully
- `AlfredEvent.JobFailed` - Job fails
- `AlfredEvent.JobInvalid` - Job is invalid
- `AlfredEvent.JobCancelled` - Job is cancelled
- `AlfredEvent.JobExpired` - Job expires before it finishes
- `AlfredEvent.JobExceededRetries` - Job exceeded retry limit (see [Events Sent Under Another Name](#events-sent-under-another-name))
- `AlfredEvent.JobRetry` - Deprecated; not sent from Alfred 1.131.0

**File Events** (stream `file_event`, callback `onFileEvent`):
- `AlfredEvent.FileCreate` - File is created
- `AlfredEvent.FileStatusUpdate` - File status changes
- `AlfredEvent.FileDone` - File processing complete
- `AlfredEvent.FileFailed` - File processing failed
- `AlfredEvent.FileMove` - File moved to different location
- `AlfredEvent.FileUpdate` - File updated
- `AlfredEvent.FileChangeTag` - File tag changed
- `AlfredEvent.FileRemoveTag` - Tag removed from file (see [Events Sent Under Another Name](#events-sent-under-another-name))
- `AlfredEvent.FileAddedToJob` - File added to job (`alfred_event_file_added_to_job`; `AlfredEvent.FileAddToJob` is the same name)
- `AlfredEvent.FileMoveToPending` - File moved to pending
- `AlfredEvent.FileMoveToRecycleBin` - File moved to recycle bin
- `AlfredEvent.FileDecomposed` - File split into its documents
- `AlfredEvent.FileMoveToDecomposed` - File that was split moved aside
- `AlfredEvent.FilePropertyCreate` - File property created
- `AlfredEvent.FilePropertyDelete` - File property deleted
- `AlfredEvent.FileExtractedDataCreate` - Data extracted from file
- `AlfredEvent.FileExtractedDataDelete` - Extracted data deleted
- `AlfredEvent.FileCategoryCreate` - File category created
- `AlfredEvent.FileCategoryDelete` - File category deleted

**Bulk Task Events** (stream `bulk_task_event`, callback `onBulkTaskEvent`):
- `AlfredEvent.BulkTaskCreate` - Bulk task is created
- `AlfredEvent.BulkTaskUpdate` - Bulk task is updated
- `AlfredEvent.BulkTaskStart` - Bulk task starts
- `AlfredEvent.BulkTaskClosed` - Bulk task is closed

Bulk task payloads are typed loosely (`BulkTaskEvent`): check that a field is present before you read it.

### Connection Lifecycle

The client connects in the background and reconnects by itself when the connection drops or a connection attempt fails, for example on a network error. A connection error never throws and never closes the client. The only exception is a connection the server refuses, for example because the API key is wrong: then no further attempt is made.

| Member | What it does |
| --- | --- |
| `connected` | `true` while the client is connected. |
| `waitUntilConnected(timeoutMs = 10000)` | Resolves when the client is connected (at once if it already is). Rejects when `timeoutMs` passes first, when the server refuses the connection, or when you call `disconnect()`. |
| `onConnect(callback)` | Called each time the connection is established, including after a reconnection. |
| `onDisconnect(callback)` | Called with the reason (for example `"transport close"`) each time the connection closes. |
| `onConnectError(callback)` | Called with an `Error` for each failed connection attempt. |
| `onReconnectAttempt(callback)` | Called with the attempt number before each reconnection attempt. |
| `onReconnect(callback)` | Called with the number of attempts it took when a reconnection succeeds. |

```typescript
realTimeClient.onConnect(() => console.log("Connected"));
realTimeClient.onDisconnect((reason) => console.log("Disconnected:", reason));
realTimeClient.onConnectError((err) => console.warn("Connection attempt failed:", err.message));
realTimeClient.onReconnectAttempt((attempt) => console.log("Reconnecting, attempt", attempt));
realTimeClient.onReconnect((attempts) => console.log("Reconnected after", attempts, "attempts"));

try {
    await realTimeClient.waitUntilConnected(15000);
    console.log("Listening for events");
} catch (err) {
    // Timed out, or the server refused the connection (check the API key)
    console.error("Could not connect:", (err as Error).message);
    realTimeClient.disconnect();
}
```

The API key is sent to the events server in the connection address (that is how that server authenticates you), so do not log that address. The errors the client hands to you or prints, and the client object itself (when logged, inspected or serialised with `JSON.stringify`), never contain the key: it is replaced with `[redacted]`. When a connection is refused and you have neither an `onConnectError` callback nor a pending `waitUntilConnected`, the SDK writes the error with `console.error`. Because events sent while the client is disconnected are not replayed, re-check the state of the jobs you follow in `onReconnect` (with `client.jobs.get()`).

### Errors in Callbacks

Your callbacks can be `async`. If a callback throws or its promise rejects, the SDK catches the error, so it does not stop the other callbacks of that event and does not become an unhandled rejection. The error is passed to the callbacks registered with `onError()`; without any, it is written with `console.error`.

```typescript
realTimeClient.onError((err) => {
    console.error("A real-time callback failed:", err);
});

realTimeClient.on(AlfredEvent.FileDone, async (event) => {
    await saveResult(event); // a rejection here is passed to onError
});
```

Lifecycle callbacks (`onConnect`, `onDisconnect`, ...) are protected the same way.

### Disconnect

When you're done listening to events, disconnect the real-time client to close the websocket connection. The client does not reconnect after `disconnect()`.

```typescript
realTimeClient.disconnect();
```

# Reference

This is the class reference for the `alfred-node` library.

## `AlfredClient`

The AlfredClient class is the main class that provides access to all the Alfred API endpoints.

### Constructor

```typescript
new AlfredClient(config: Configuration, auth: Auth, options?: ClientOptions);
```

- `config`: the environment configuration (see [Client Configuration](#client-configuration)).
- `auth`: the credentials (see [Authentication](#authentication)). If you pass more than one sign-in method, the API key is used first, then OAuth, then HMAC. The `ALFRED_API_KEY` environment variable is used as the API key only when you pass no credentials at all.
- `options`: optional timeout and retry settings (see [Client Configuration](#client-configuration)).

The constructor throws a `ConfigurationError` when no usable credentials are given or an option is invalid.

Logging or serializing the client (for example with `console.log(client)` or `JSON.stringify(client)`) shows only its base URL, environment, sign-in method and version, never the API key, password, HMAC keys or access token.

### Client Configuration

The Configuration class provides the configuration for the AlfredClient.

```typescript
Configuration.default(environment: "production"): Configuration;
```

The optional `ClientOptions` argument controls how requests are sent:

```typescript
interface ClientOptions {
  timeout?: number;    // milliseconds, default 60000; 0 disables it
  maxRetries?: number; // retries of failed reads, default 2; 0 disables them
}
```

| Option | Default | Meaning |
| --- | --- | --- |
| `timeout` | `60000` | How long a request may take, in milliseconds. `0` disables the timeout. When you leave it out, file uploads and downloads have no timeout; when you set it, it applies to every request. A `timeout` set on a single request, including `0`, takes precedence. |
| `maxRetries` | `2` | How many times a read (`GET`) is tried again after a network error, a timeout, or an HTTP 429, 502, 503 or 504. `0` disables retries. Calls that create or change something are never retried. |

Negative values are rejected with a `ConfigurationError`. Every request sends a `User-Agent: alfred-node/<version>` header. The request URL must resolve to the same scheme, host and port as the configured base URL. The client rejects any other destination with a `ConfigurationError` before signing in or adding credentials. It also refuses cross-origin redirects with a `RequestError`. The SDK reserves Axios’s `beforeRedirect` hook for this check; supplying a custom hook raises a `ConfigurationError`. To disable redirects on a request, use `maxRedirects: 0`. See [Error Handling](#error-handling) for details.

### Error Handling

Every error the client throws is an `AlfredError`, so a single `catch` can handle all of them. When Alfred answers with an error status, the client throws an `HTTPError` subclass chosen by the status code, and its `message` is Alfred's own explanation (for example `Job not found.`) rather than a generic text. When Alfred sends no explanation, the message is the status, such as `404 Not Found`.

| Status | Class | Extra fields |
| --- | --- | --- |
| 400 | `BadRequestError` | `errors` when Alfred lists several problems |
| 401 | `AuthenticationError` | |
| 403 | `PermissionError` | |
| 404 | `NotFoundError` | |
| 409 | `ConflictError` | `reason` when Alfred says why it refused |
| 413 | `PayloadTooLargeError` | `maxBytes`: the largest size Alfred accepts |
| 429 | `RateLimitError` | `retryAfter`: seconds to wait, when Alfred says so |
| 500-599 | `ServerError` | `retryAfter`: seconds to wait, when Alfred says so |
| any other | `HTTPError` | |
| no answer, or a refused redirect to another host | `RequestError` | `code`, such as `ECONNRESET` |
| timed out | `TimeoutError` (a `RequestError`) | `code` |

All the status classes extend `HTTPError`, so existing code that checks `instanceof HTTPError` keeps working. Every `HTTPError` has:

- `message`: Alfred's explanation, or the status when there is none.
- `status`: the HTTP status code.
- `data`: the response body as Alfred sent it.
- `url` and `method`: the request that failed. The query string is removed from `url`.
- `correlationId`: when present, a short support reference for the error Alfred logged. Quote it when you contact support. It is not the correlation id of a job.

Errors never include request headers, so logging them does not expose your API key or access token.

```typescript
import {
  AlfredError,
  NotFoundError,
  RateLimitError,
} from "@tagshelf/alfred";

// ... Initialization code here ...

try {
  const job = await client.jobs.get(jobId);
  console.log(job.stage);
} catch (err) {
  if (err instanceof NotFoundError) {
    console.log("No such job:", jobId);
  } else if (err instanceof RateLimitError) {
    console.log(`Too many requests, try again in ${err.retryAfter ?? 60} seconds.`);
  } else if (err instanceof AlfredError) {
    console.error(err.name, err.message);
  } else {
    throw err;
  }
}
```

With OAuth, if Alfred refuses the username and password, the client throws a `ConfigurationError` whose message includes Alfred's reason, for example `Alfred refused the username and password: The user name or password is incorrect.`

#### Timeouts and retries

Each request times out after 60 seconds by default. File uploads and downloads have no timeout unless you set one, because large files can take longer.

Reads (`GET` requests) that fail for a temporary reason are tried again up to 2 more times: when there was no answer at all (a network error or a timeout), or when Alfred answered 429, 502, 503 or 504. The client waits as long as Alfred's `Retry-After` header asks (at most 30 seconds), or otherwise 0.5 seconds, then 1 second, then 2 seconds and so on. Aborting the request's `AbortSignal` during that wait cancels the retry immediately.

Calls that create or change something (uploads, creating sessions and jobs, and any other `POST`, `PUT`, `PATCH` or `DELETE`) are never tried again. If such a call times out or the connection drops, Alfred may already have done the work, so sending it again could create a duplicate. Before you retry one yourself, check whether the first attempt went through.

Change these settings with the third constructor argument:

```typescript
const client = new AlfredClient(config, { apiKey: "your-api-key" }, {
    timeout: 30000, // milliseconds; 0 disables the timeout, including for file transfers
    maxRetries: 0,  // 0 disables retries
});
```

### Authentication

The Auth type provides the authentication methods for the AlfredClient.

```typescript
type Auth = 
  | { apiKey: string }
  | { 
      hmac: {
        apiKey: string;    // signing key (never sent)
        secretKey: string; // identifies your account (sent in the header)
      }
    }
  | { 
      oauth: {
        username: string;
        password: string;
      }
    };
```

For HMAC, `secretKey` is the console's "Secret key" (it identifies your account) and `apiKey` is the console's "API key" (the key requests are signed with).

### Domains

The AlfredClient class provides access to the following domains:

- sessions:
- files:
- jobs:
- datapoints:
- accounts:
- classifications:

Each domain provides access to a set of methods that interact with the Alfred API.

---

### Session Domain Methods

---

#### -  `create()` Method

***Signature***

```typescript
create(): Promise<CreateSessionResult>;
```

***Description***

Creates a new deferred session in Alfred.

***Returns***
- A Promise that resolves to an object of type `CreateSessionResult` with the following properties:

| Key       | Type | Description |
|-----------| --- | --- |
| `sessionId` | string | Session ID |

---

#### -  `get()` Method

***Signature***

```typescript
get(id: string): Promise<GetSessionResult>;
```

***Description***

Retrieves a deferred session by its ID.

***Parameters***
- `id`: The ID of the session to retrieve. It must be a non-blank string, otherwise an `Error` ("sessionId is required.") is thrown before any request. The ID is percent-encoded before it goes into the request path, so a value that comes from an end user cannot change which endpoint is called.

***Returns***
- A Promise that resolves to an object of type `GetSessionResult` with the following properties:

| Key       | Type | Description |
|-----------| --- | --- |
| `id` | string | Session ID |
| `creationDate` | string | Session creation date |
| `updateDate` | string | Session update date |
| `status` | string | Session status |
| `userName` | string | User name |
| `companyId` | string | Company ID |
| `jobId` | string \| null | Associated job ID if any |

---

### File Domain Methods

---

#### `uploadFile()` Method

***Signature***

```typescript
uploadFile(payload: UploadFilePayload): Promise<{ fileId: string }>;
```

***Description***

Uploads a local file to Alfred.

***Parameters***- `payload`: An object of type `UploadFilePayload` with the following properties:
 
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `file`      | File | Object containing the file buffer, original name, and mimetype. In the file's part of the request, line breaks and double quotes in the name are written as `%0A`, `%0D` and `%22`; a `mimetype` that is not a well-formed MIME type (such as `application/pdf`) makes the call throw an `Error` before any request.|
  | `sessionId` | string | Session ID to link multiple files to a job.|
  | `metadata`  | any |  JSON object or JSON array of objects containing metadata fields for the file.|
  | `channel`   | string | Optional. Channel the file came through, for example `"api"`.|

***Returns***
- A Promise that resolves to an object with the following property:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `fileId`    | string | ID of the uploaded file |

Alfred stores the file name with everything except `A-Z a-z 0-9 - _ .` removed, so the stored name can differ from `originalName`.

---

#### `upload()` Method

***Signature***

```typescript
upload(payload: FileUploadPayload): Promise<FileUploadResult>;
```

***Description***

Uploads files from URLs or a remote source to Alfred. This creates a job. Field names are sent to the API in the form it reads (`fileName` as `file_name`, and so on).

***Parameters***- `payload`: An object of type `FileUploadPayload` with the following properties:

| Key                 | Type | Description |
|---------------------| --- | --- |
| `url`               | string | URL of the file to upload (use url, when you have an URl to single remote file.)|
| `urls`              | string[] | URLs of the files to upload. (Use urls, when you have URl's for multiple remote files. The current limit for this parameter is **100 elements**.) |
| `source`            | string | Configured object storage source name. Ideal for referring to files hosted in existing cloud containers. When used, `fileName` and `container` are required. |
| `container`         | string | Virtual container where the referenced remote file is located. When used, `source` and `fileName` are required.|
| `fileName`          | string | Unique name of the file within an object storage source. When used, **source** and **container** are required.|
| `fileNames`         | string[] | Array of unique names of the files within an object storage source. When used, **source** and **container** are required.|
| `filename`          | string | **Deprecated**, use `fileName`. |
| `filenames`         | string[] | **Deprecated**, use `fileNames`. |
| `merge`             | boolean | Boolean value [true/false] - When set to true, will merge all of the remote files into a single PDF file. All of the remote files MUST be images. </br></br>By default this field is set to **false**. |
| `metadata`          | any | JSON object or JSON array of objects containing metadata fields for a given remote file. </br></br>When merge field is set to **false**:</br></br>When using the urls field this should be a JSON object array that matches the urls field array length.</br></br>When using the url field the metadata field should be a JSON object.</br></br>When the merge field is set to true: The metadata field should be a JSON object.|
| `propagateMetadata` | boolean | Applies a single metadata object to every file from the remote URLs or remote source, so a batch gets uniform metadata. |
| `parentFilePrefix`  | string | Virtual folder destination for the uploaded files, instead of the default 'Inbox' folder. Applied with `decompose`. |
| `decompose`         | boolean | Splits the file into its parts. |
| `pageRotation`      | number | Page rotation in degrees. Only read when `decompose` is set. |
| `channel`           | string | Channel the files came through, for example `"api"`. |
| `correlationId`     | string | Your own identifier for the job, at most 512 characters. |
| `password`          | string | Password for password-protected files. |
| `priority`          | `"low"` \| `"normal"` \| `"high"` \| `"urgent"` | Processing priority of the job. |

Any other key is sent unchanged. The contents of `metadata` are never renamed.

***Returns***
- A Promise that resolves to an object of type `FileUploadResult` with the following properties:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `jobId`         | string | ID of the job created for the files |
  | `correlationId` | string \| undefined | The correlation ID you sent (empty string when none) |
  | `warnings`      | string[] \| undefined | Present only when the API raised warnings |

---

#### `get()` Method

***Signature***

```typescript
get(id: string): Promise<FileDetails>;
```

***Description***

Retrieves detailed information about a file by its ID.

***Parameters***
- `id`: The ID of the file to retrieve. It must be a non-blank string, otherwise an `Error` ("fileId is required.") is thrown before any request. The ID is percent-encoded before it goes into the request path.

***Returns***
- A Promise that resolves to an object of type `FileDetails` (also exported as the deprecated `File`). Fields marked `?` are left out when they have no value.

| Key       | Type | Description |
|-----------| --- | --- |
| `id` | string | File ID |
| `creationDate` | string | When the file was created (ISO 8601 UTC) |
| `updateDate` | string | When the file was last updated (ISO 8601 UTC) |
| `fileName` | string | File name |
| `fileNameWithoutExtension` | string | File name without its extension |
| `size` | number | Legacy size field, 0 in practice; use `fileSize` |
| `fileSize` | number | File size in bytes |
| `blobName` | string | Storage name of the file |
| `blobUrl` | string | Storage URL of the file |
| `userName` | string | User who uploaded the file |
| `md5Hash` | string | Base64 of the binary MD5 digest of the content |
| `contentType` | string | File MIME type |
| `channel` | string | Channel the file came through |
| `shouldBeClassified` | boolean | Whether the file is to be classified |
| `excludeFromClassificationData` | boolean | Whether the file is excluded from classification training data |
| `classifier` | string | Classifier that handled the file, for example `"zero"` |
| `description` | string | Description of the file |
| `classificationScore` | number | Classification confidence score |
| `status` | string | Processing status, for example `finished` or `failed_extraction` |
| `inputType` | string | `single_unit`, `primary`, `derived` or `virtual` |
| `extractionType` | string | `none`, `text`, `multimodal` or `reused` |
| `isDuplicate` | boolean | The file duplicates another file |
| `isDataDuplicate` | boolean | The extracted data duplicates another file |
| `isDuplicateByValues` | boolean | The file duplicates another by field values |
| `duplicateOriginId` | string? | ID of the original file, when a duplicate |
| `tagId` | string? | Applied tag ID |
| `tagName` | string | Applied tag name |
| `proposedTagId` | string? | Tag ID proposed by the classifier |
| `proposedTagVariance` | number | Variance of the proposed tag |
| `classificationScoreAboveDeviation` | boolean | Score is above the tag's deviation threshold |
| `confirmedTagId` | string? | Tag ID confirmed by a reviewer |
| `confirmedBy` | string | Who confirmed the tag |
| `manualClassification` | boolean | The tag was set by a person |
| `isParent` | boolean | The file was split into children |
| `parentId` | string? | ID of the parent file |
| `groupRole` | string | Role in a grouped document: `standalone`, `virtual` or `member` |
| `groupId` | string? | ID of the group the file belongs to |
| `isProcessingUnit` | boolean | The file is classified and extracted in its own right: not a split parent and not a page of a grouped document |
| `isResultReady` | boolean | An automated result exists and can be read; review may still be pending |
| `deferredSessionId` | string? | Deferred session the file was uploaded to |
| `companyId` | string | Workspace ID |
| `metadata` | any \| null | Whatever JSON the caller attached (object, array or text), or null. The client converts the keys of every response to camelCase, and that includes the keys inside this object: metadata sent as `{ "invoice_id": 1 }` is read back as `{ invoiceId: 1 }` |
| `effectiveMetadata` | string | The file's metadata merged with its job's, as a JSON string |
| `jobOrderIndex` | number | Position of the file within its job |
| `pageCount` | number | Number of pages |
| `pageNumber` | number | Page number within the parent, -1 when not a page |
| `assignedTo` | string | User the file is assigned to for review |
| `assignmentDate` | string? | When the file was assigned (ISO 8601 UTC) |
| `validationDate` | string? | When the file was validated (ISO 8601 UTC) |


---

#### `download()` Method

***Signature***

```typescript
download(id: string): Promise<DownloadResult>;
```

***Description***

Downloads a file from Alfred by its ID.

***Parameters***
- `id`: The ID of the file to download. It must be a non-blank string, otherwise an `Error` ("fileId is required.") is thrown before any request. The ID is percent-encoded before it goes into the request path.

***Returns***
- A Promise that resolves to an object of type `DownloadResult` with the following properties:

| Key       | Type | Description |
|-----------| --- | --- |
| `buffer` | Buffer | File content as a Buffer |
| `originalName` | string | File name from the `Content-Disposition` header (`filename*=` preferred, quotes removed), reduced to a bare file name with no folders or control characters. It is still data from outside: choose the folder yourself. Empty string when missing or unusable |
| `mimetype` | string | File MIME type; `application/octet-stream` when the header is missing |

---

### Job Domain Methods

---

#### `create()` Method

***Signature***

```typescript
create(job: CreateJob): Promise<CreateJobResult>;
```

***Description***

Creates a job from a deferred session. For remote URLs or files in object storage, use `client.files.upload()` instead.

***Parameters***
- `job`: An object of type `CreateJob` with the following properties:

| Key               | Type | Description |
|-------------------| --- | --- |
| `sessionId`        | string | Deferred session ID, required by Alfred. |
| `metadata`         | any | Job metadata. Keys inside the object or array are sent unchanged. |
| `propagateMetadata` | boolean | If `true` ensures that the provided metadata at the Job level is attached to all the specified Files. |
| `merge`           | boolean | If `true`, when all provided Files are either images or PDFs, the system combines them into a single file for the purpose of processing. |
| `decompose`       | boolean | If `true`, when the provided File is a PDF, the system will decompose it into individual pages for processing. |
| `channel`         | string | Channel |
| `parentFilePrefix` | string | The `parent_file_prefix` parameter is used to specify a virtual folder destination for the uploaded files, diverging from the default 'Inbox' folder. By setting this parameter, users can organize files into specific virtual directories, enhancing file management and accessibility within Alfred's system. |
| `pageRotation`    | number | Page rotation |
| `correlationId`   | string | Your own reference for the job. Opaque, case-sensitive, at most 512 characters after trimming, never deduplicated. |
| `password`        | string | Password for protected PDF, zip or Office files. Refused with HTTP 400 where the feature is off. |
| `priority`        | `"low"` \| `"normal"` \| `"high"` \| `"urgent"` | Job priority. A workspace-level override, when configured, wins. |

***Returns***
- A Promise that resolves to an object of type `CreateJobResult` with the following properties:

| Key         | Type | Description            |
|-------------| --- |------------------------|
| `jobId`     | string | ID of the created Job. |
| `correlationId` | string (optional) | The correlation ID you sent, or `""` when none. Older servers may omit it. |

---

#### `get()` Method

***Signature***

```typescript
get(id: string, options?: GetJobOptions & { view?: "summary" }): Promise<JobSummary>;
get(id: string, options: GetJobOptions & { view: "full" }): Promise<JobFull>;
get(id: string, options?: GetJobOptions): Promise<JobSummary | JobFull>;
```

***Description***

Retrieves a job by its ID. Since Alfred 1.130.0 the default answer is the summary. `files`, `metadata`, `fileUrls` and `errorMessages` need `{ view: "full" }`, which is available to API keys and Account Admins (anyone else gets HTTP 403). The summary's `priority` is lowercase (`"high"`), the full view's is capitalised (`"High"`).

***Parameters***
- `id`: The ID of the job to retrieve. Throws `Error("jobId is required.")` when blank.
- `options` (optional):

| Key | Type | Description |
| --- | --- | --- |
| `view` | `"summary"` \| `"full"` | Nothing is sent when omitted, so the API default (summary) applies. |
| `exclude` | array or comma-separated string | Any of `files`, `metadata`, `fileUrls`, `errorMessages`. Only meaningful with the full view. Excluded metadata may be absent or an empty string. |

***Returns***
- A Promise that resolves to a `JobSummary` (default, or `view: "summary"`) or a `JobFull` (`view: "full"`). When the view is a variable that could be either, the result is typed as `JobSummary | JobFull`.

`JobSummary`:

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | Job ID |
| `correlationId` | string (optional) | Your reference; empty or absent when none |
| `stage` | string | Job stage, for example `completed` |
| `channel` | string | Channel |
| `priority` | string | Lowercase priority |
| `userName` | string | User that created the job |
| `fileSourcesCount` | number | File sources in the job |
| `fileCount` | number | Files in the job |
| `finishedFiles` | number | Finished files |
| `hasFailedFiles` | boolean | At least one file failed |
| `failedFilesCount` | number | Failed files |
| `hasConfirmationRequiredFiles` | boolean | At least one file waits for confirmation |
| `confirmationRequiredFilesCount` | number | Files waiting for confirmation |
| `retries` | number | Number of retries |
| `exceededRetries` | boolean | Retries were exceeded |
| `merge` | boolean | Merge flag |
| `decompose` | boolean | Decompose flag |
| `propagateMetadata` | boolean | Propagate metadata flag |
| `creationDate` | string | Creation date (ISO 8601, UTC) |
| `updateDate` | string | Last update date |
| `startDate` | string (optional) | Start date; left out until the job starts |

`JobFull`:

| Key | Type | Description |
| --- | --- | --- |
| `id` | string | Job ID |
| `cancellationReason` | string | Why the job was canceled |
| `lastCanceledBy` | string (optional) | User that last canceled the job; full lists may omit it |
| `lastCancellationDate` | string (optional) | When it was last canceled |
| `companyId` | string | Company ID |
| `bulkId` | string (optional) | Bulk ID |
| `deferredSessionId` | string (optional) | Deferred session ID |
| `userName` | string | User name |
| `channel` | string | Channel |
| `correlationId` | string (optional) | Your reference; empty or absent when none |
| `source` | string | Source |
| `container` | string | Container |
| `remoteFileName` | string | Remote file name |
| `merge` | boolean | Merge flag |
| `decompose` | boolean | Decompose flag |
| `propagateMetadata` | boolean | Propagate metadata flag |
| `parentFilePrefix` | string | Parent file prefix |
| `metadata` | string (optional) | Job metadata as a JSON string; may be absent or empty when excluded |
| `fileCount` | number | File count |
| `totalFileCount` | number | File count including split files |
| `fileSourcesCount` | number | File sources count |
| `metadataObjectsCount` | number | Metadata objects count |
| `finishedFiles` | number | Finished files count |
| `files` | `JobFile[]` (optional) | Files, see below |
| `retries` | number | Number of retries |
| `cancelCount`, `restartCount`, `cachedRestartCount`, `redownloadRestartCount` | number | How often the job was canceled and restarted |
| `restartedBy` | string | User that last restarted the job |
| `restartedAt` | string (optional) | When it was last restarted |
| `exceededRetries` | boolean | Retries were exceeded |
| `fileUrls` | string[] (optional) | File URLs |
| `errorMessages` | string[] (optional) | Error messages |
| `stage` | string | Job stage |
| `remoteSourcesAvailable` | boolean (optional) | Result of the last source check |
| `unavailableSourceUrls` | string[] (optional) | Source URLs found unavailable |
| `priority` | string | Capitalised priority, for example `Normal` |
| `startDate` | string (optional) | Start date |
| `hasFailedFiles` | boolean | At least one file failed |
| `hasBrokenInputSources` | boolean | Some input sources cannot be read |
| `creationDate` | string | Creation date |
| `updateDate` | string | Update date |

`JobFile`: `id`, `creationDate`, `updateDate`, `fileName`, `contentType`, `tagName?` (empty or absent until the file is classified), `isParent`, `isChildren`, `groupRole?` (`standalone`, `virtual` or `member`), `groupId?`, `parentId?`, `isProcessingUnit?` (the file is classified and extracted in its own right, not a split parent or a page of a grouped document), `isResultReady?` (an automated result exists and can be read; review may still be pending), `status` and `isReextracting`. The grouping and readiness fields are available starting with Alfred 1.130.0.

---

#### `getAll()` Method

***Signature***

```typescript
getAll(options?: ListJobsOptions & { view?: "summary" }): Promise<JobPage<JobSummary>>;
getAll(options: ListJobsOptions & { view: "full" }): Promise<JobPage<JobFull>>;
getAll(options?: ListJobsOptions): Promise<JobPage<JobSummary | JobFull>>;
```

***Description***

Lists jobs one page at a time. The SDK sends both spellings of the paging parameters and converts the Alfred 1.127.x–1.129.x `{ result, total, isEmpty }` summary list into the same page shape. Full lists require Alfred 1.130.0 or later. If a legacy response omits its total, the SDK infers it only when the page proves where the list ends; otherwise it throws rather than reporting a false `hasMore`.

***Parameters***
- `options` (optional):

| Key | Type | Description |
| --- | --- | --- |
| `page` | number | Page number, from 1 |
| `pageSize` | number | Items per page, 10 to 100 |
| `sortDirection` | `"ASC"` \| `"DESC"` | Sort by update date; newest first by default |
| `startDate` | string \| Date | First day (`YYYY-MM-DD`); a `Date` is sent as its UTC date |
| `endDate` | string \| Date | Last day; needs a start date; no future dates |
| `correlationId` | string | Exact, case-sensitive match |
| `channel` | string | Channel filter |
| `view` | `"summary"` \| `"full"` | Full records come without `files`, `fileUrls` and `errorMessages` |

***Returns***
- A Promise that resolves to a `JobPage` with `items`, `page`, `pageSize`, `total` and `hasMore`.

---

#### `cancel()` Method

***Signature***

```typescript
cancel(jobId: string): Promise<CancelJobResult>;
```

***Description***

Cancels a job. Resolves to `{ canceled: boolean }`.

---

#### `restart()` Method

***Signature***

```typescript
restart(jobId: string, options?: { redownloadRemoteFiles?: boolean }): Promise<RestartJobResult>;
```

***Description***

Restarts a job. Resolves to `{ restarted: boolean }`. `redownloadRemoteFiles` defaults to `false`. A refusal from Alfred (HTTP 409 when sources are missing, HTTP 400 for other reasons) is thrown as an `HTTPError` whose body has `refused`, `reason` and `message`.

---

#### `checkSources()` Method

***Signature***

```typescript
checkSources(jobId: string): Promise<CheckJobSourcesResult>;
```

***Description***

Checks whether the remote sources of a job can still be downloaded. Resolves to `{ available: boolean, unavailableUrls?: string[] }`; an unknown job is an HTTP 404.

All methods that take a job ID throw `Error("jobId is required.")`, before any request, when it is missing or blank.

---

### Data Points Domain Methods

---

#### `getValues()` Method

***Signature***

```typescript
getValues(fileId: string): Promise<DataPointResult[]>;
```

***Description***

Retrieves the data points of a file by its ID.

***Parameters***
- `fileId: string`: The ID of the file to retrieve data points from.

***Returns***
- A Promise that resolves to `DataPointResult[]` (also exported as `DataPointValue[]`), one row per data point:

  | Key | Type | Description |
  | --- | --- | --- |
  | `id` | string | Value ID |
  | `fileLogId` | string | File log ID |
  | `metadataId` | string | ID of the data point definition |
  | `metadataName` | string | Display label; can be renamed |
  | `fieldKey` | string | Stable machine key; key integrations on this |
  | `value` | string | Final value after formatting rules; `""` when not found |
  | `classificationScore` | number | Confidence from 0 to 1; `0` when not found |
  | `extractedValue` | string (optional) | Extractor's original output; present only when formatting changed it |
  | `normalizedValue` | string (optional) | Value after type normalization; `""` when there is no value |
  | `validation` | `DataPointValidation` \| `DataPointValidationResult[]` \| string (optional) | Recorded validation result; present only when validation ran |

***Errors***
- 404: the file has not finished processing, or its document type has no data points.
- 401: the file belongs to another workspace.

---

### Classification Domain Methods

You can classify a piece of text or a file against criteria you send with the request. No document types or jobs need to exist in your workspace. This needs Alfred 1.130.0 or later, and the feature must be enabled for your workspace (otherwise the API answers 403).

> [!WARNING]
> Every create call creates and bills one request. There is no idempotency: if you retry a create call, you create (and pay for) a second request. If a create call timed out but you received an id, read that request with `get` instead of creating it again.

Each request needs 2 to 50 criteria (`tags`). Each criterion has a `name`, a `description` and an optional `threshold` between 0 and 1 (default 0, which always picks the best class). Create calls answer right away with a `queued` request; poll `get` every 1 to 2 seconds until its status is `completed` or `failed`. A result usually takes a few seconds.

```typescript
import { AlfredClient, Classification, ClassificationCriterion } from "@tagshelf/alfred";
import * as fs from "fs";

// ... Initialization code here ...

const tags: ClassificationCriterion[] = [
  { name: "Invoice", description: "A bill for goods or services", threshold: 0.5 },
  { name: "Receipt", description: "Proof of a completed payment" },
];

// Classify text
const fromText = await client.classifications.create({
  tags,
  text: "Invoice #123. Amount due: 450.00 USD. Payment terms: 30 days.",
  correlationId: "order-123", // optional
});

// Classify a file (PDF, PNG, JPEG, WebP, TIFF, GIF or UTF-8 TXT, up to 20 MB).
// The file type is decided from the extension of originalName.
const fromFile = await client.classifications.createFromFile({
  file: {
    buffer: fs.readFileSync("./document.pdf"),
    originalName: "document.pdf",
    mimetype: "application/pdf", // optional
  },
  tags,
});

// Poll until the request finishes, with a deadline
async function waitForClassification(id: string, timeoutMs = 60000): Promise<Classification> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const current = await client.classifications.get(id);
    if (current.status === "completed" || current.status === "failed") return current;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error(`Classification ${id} did not finish in time.`);
}

const done = await waitForClassification(fromText.id);
if (done.status === "completed" && done.result) {
  console.log("Class:", done.result.class);
  console.log("Score:", done.result.score);
  console.log("Predictions:", done.result.predictions);
} else if (done.error) {
  console.error(done.error.code, done.error.message);
}
```

When no class matches, `result.class` is an empty string and `result.reason` says why: `no_match` (no class scored high enough), `no_text` (no text could be read) or `no_candidates`. `result.belowThreshold` is `true` when the best class scored under its threshold. Only the first 32,000 characters of text are classified (`textTruncated` tells you when text was cut), and only the first 10 pages of a file are used (`input.pagesTruncated`).

---

#### `create()` Method

***Signature***

```typescript
create(payload: CreateClassification): Promise<Classification>;
```

***Description***

Classifies text against the criteria in the request (`POST api/classify`). The limits are checked by the API, which answers 400 or 413 with the details.

***Parameters***
- `payload: CreateClassification`:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `tags` | ClassificationCriterion[] | 2 to 50 criteria. Each has `name` (required, up to 350 characters, unique ignoring case), `description` (required, up to 1,000 characters) and optional `threshold` (0 to 1, default 0) |
  | `text` | string | The text to classify, up to 200,000 characters. Only the first 32,000 are classified |
  | `fileName` | string | Optional name, up to 250 characters |
  | `correlationId` | string | Optional identifier of your own, up to 512 characters |

***Returns***
- A Promise that resolves to a `Classification` with `status` `queued`:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `id` | string | Request ID. Use it with `get()` |
  | `fileId` | string | File ID |
  | `status` | string | `queued`, `completed` or `failed` |
  | `createdAt` | string | Creation time (ISO 8601 UTC) |
  | `correlationId` | string | Your correlation ID, or an empty string |
  | `textTruncated` | boolean | True when the text was longer than the classified limit |

---

#### `createFromFile()` Method

***Signature***

```typescript
createFromFile(payload: CreateClassificationFromFile): Promise<Classification>;
```

***Description***

Classifies a file against the criteria in the request (`POST api/classify`, as multipart form data). Throws an `Error`, without sending a request, when the file buffer or its name is missing. The API decides the file type from the extension of the name. The file name is sent escaped (quotes and line breaks are encoded), and a malformed `mimetype` is refused with an `Error` before any request is made.

***Parameters***
- `payload: CreateClassificationFromFile`:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `file.buffer` | Buffer | The file content, up to 20 MB (PDF, PNG, JPEG, WebP, TIFF, GIF or UTF-8 TXT). Only the first 10 pages are used |
  | `file.originalName` | string | The file name, including its extension |
  | `file.mimetype` | string | Optional content type |
  | `tags` | ClassificationCriterion[] | The same criteria as in `create()` |
  | `correlationId` | string | Optional identifier of your own, up to 512 characters |

***Returns***
- A Promise that resolves to a `Classification` with `status` `queued`, with the same properties as `create()`.

---

#### `get()` Method

***Signature***

```typescript
get(classificationId: string): Promise<Classification>;
```

***Description***

Retrieves a classification request (`GET api/classify/{id}`). Throws an `Error` when the ID is blank. An unknown ID, an ID of another workspace, or a job that is not a classification request answers 404.

***Parameters***
- `classificationId: string`: The `id` returned by `create()` or `createFromFile()`.

***Returns***
- A Promise that resolves to a `Classification` with the properties of `create()` plus:
- | Key       | Type | Description |
  |-----------| --- | --- |
  | `completedAt` | string | Finish time. Present when `completed` or `failed` |
  | `result.class` | string | Winning class, or an empty string when nothing matched |
  | `result.score` | number | Score of the winning class |
  | `result.belowThreshold` | boolean | True when the best class scored under its threshold |
  | `result.predictions` | { class: string; score: number }[] | All classes, best first |
  | `result.model` | string | Model used |
  | `result.reasoning` | string | Explanation, when available |
  | `result.answered` | boolean | Whether the model answered, when reported |
  | `result.reason` | string | `no_match`, `no_text` or `no_candidates` when nothing matched |
  | `error.code` | string | `classification_failed`, `canceled` or `failed`. Present when `failed` |
  | `error.message` | string | Failure message |
  | `input` | object | File requests only: `pages`, `classifiedPages`, `pagesTruncated`, `textTruncated`, `bytes`, `mode` (`native_text` or `ocr_text`), `ocrPages`, `nativePages`, `ocrProvider` |

---

### Account Domain Methods

---

#### `whoAmI()` Method

***Signature***

```typescript
whoAmI(): Promise<WhoAmIResult>;
```

***Description***

Retrieves the account information of the authenticated user or application. The result is the account itself, so read its fields directly. It does not include the HTTP response, so the API key is never returned.

****Returns****
- A Promise that resolves to a `WhoAmIResult` with these fields:
  - `requestOriginIpAddress`: the IP address and port the request came from, as seen by the API.
  - `authenticationType`: how the caller authenticated, `ApiKey`, `Bearer` (OAuth) or `HMAC`.
  - `roles`: the roles granted to the caller, such as `Account Admin` or `Application`.
  - `appId` and `appName`: the id and name of the application (integration). Present for API key calls.
  - `status`: the status of the account, such as `active`.
  - `companyId` and `companyName`: the id and name of the tenant the caller belongs to.
  - `userId`, `userName`, `name` and `lastName`: the signed-in user's details. They are empty for applications.

****Example****

```typescript
const account = await client.accounts.whoAmI();
console.log(account.companyName, account.roles);
```

> Note: reading `.data` on the result (for example `(await client.accounts.whoAmI()).data`) still works but is deprecated and will be removed in the next major version. Read the fields directly instead.

---
# Contributing

Contributions to improve this library are welcome. Please feel free to fork the repository, make your changes, and submit a pull request for review.

Work happens on short-lived branches cut from `development` and named `feat/...`, `fix/...` or `chore/...`. Pull requests target `development`, and their titles follow the same form (`fix(files): ...`). `master` holds what has been released: `development` is promoted to `master` through a pull request from a short-lived branch, the release is then prepared and published from `master`, and `master` is merged back into `development` the same way. Both branches are protected, so every change needs a reviewed pull request.

To run the tests, install the dependencies with `npm ci` and run `npm test`. The test run fails if coverage of the code under `src/` drops below 100% for statements, branches, functions or lines, so please add tests for any code you add.

# License

This project is licensed under the MIT License - see the [LICENSE](https://github.com/tagshelfsrl/dotnet-alfred-api-wrapper/blob/feature/AL-887/LICENSE) file for details.
