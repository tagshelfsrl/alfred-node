# Remote sources

A remote source is a named place Alfred can read files from, such as a cloud storage account. You save the account's credentials once, under a name. After that, a job or an upload refers to the source by that name and never carries the credentials.

The sources domain of the SDK lists the sources of your workspace, creates one and removes one.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const sources = client.sources;
```

The examples below use `client` and `sources` from this snippet. Types are importable from `@tagshelf/alfred`: `RemoteSource`, `RemoteSourceType`, `CreateRemoteSourceRequest` and `CreateRemoteSourceResult`.

## How a job uses a source

To read a file from a remote source, name the source, the container (the bucket) and the file when you upload. The options are `source`, `container` and `file_name` or `file_names`. See [files.md](files.md) for the upload call and [jobs.md](jobs.md) for the job options.

To find out whether the sources of a job can still be read, use `jobs.checkSources(jobId)`. It is described in [jobs.md](jobs.md).

A source is found by its name, so a name must be unique in your workspace.

## sources.getAll

`sources.getAll()` calls `GET api/source/list`. It takes no parameters.

It returns an array of the sources of your workspace. If the credentials carry no workspace, the array is empty.

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the source. You cannot pass it to `remove`: that takes the name. |
| `source_name` | string | yes | Name jobs use to refer to the source. Empty when it has none. |

Credentials are never returned.

```ts
const list = await sources.getAll();
console.log(list.map((s) => s.source_name));
```

## sources.create

`sources.create(source)` calls `POST api/source/create`. It saves a new source and the credentials Alfred needs to read from it.

| Field | Type | Required | Meaning |
|---|---|---|---|
| `source_name` | string | yes | Name for the source. Not blank, at most 50 characters, and not used by another source of the workspace (compared without regard to case). |
| `type` | `RemoteSourceType` | yes | `aws`, `digital_ocean` or `azure`. |
| `account_name` | string | `azure` only | Name of the Azure storage account. |
| `access_key` | string | all types | Access key. For `azure` it is the storage account key. |
| `secret_key` | string | `aws`, `digital_ocean` | Secret key. Not used for `azure`. |
| `region` | string | `aws`, `digital_ocean` | Region of the storage, for example `us-east-1`. |

What each type needs:

| `type` | `account_name` | `access_key` | `secret_key` | `region` |
|---|---|---|---|---|
| `aws` | not used | required | required | required |
| `digital_ocean` | not used | required | required | required |
| `azure` | required | required | not used | not used |

A field marked "not used" can be left out. The SDK sends only the six fields above.

Alfred also reads `type` in other spellings (`AWS`, `digital-ocean`, `DigitalOcean`), but the SDK types only the three values in the table. Use those: they are the members of the `RemoteSourceType` enum (`RemoteSourceType.Aws` is `aws`), listed in [enums.md](enums.md). The types `gcs` and `s3_compatible` are not accepted by this endpoint; use the Alfred console for them.

The method returns the answer of HTTP 202:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the new source. |

```ts
import { RemoteSourceType } from "@tagshelf/alfred";

const created = await sources.create({
  source_name: "invoices-bucket",
  type: RemoteSourceType.Aws,
  access_key: process.env.INVOICES_ACCESS_KEY!,
  secret_key: process.env.INVOICES_SECRET_KEY!,
  region: "us-east-1",
});
console.log(created.id);
```

An Azure source:

```ts
import { RemoteSourceType } from "@tagshelf/alfred";

await sources.create({
  source_name: "scans-azure",
  type: RemoteSourceType.Azure,
  account_name: "mystorageaccount",
  access_key: process.env.AZURE_STORAGE_KEY!,
});
```

## sources.remove

`sources.remove(sourceName)` calls `DELETE api/source/remove/{name}`.

The path takes the source's name, the value of `source_name`, not its `id`. The SDK encodes the name for the path. It throws an `Error` before sending anything when the name is blank, `.` or `..`.

Alfred answers HTTP 200 with no body. The method resolves with nothing.

```ts
await sources.remove("invoices-bucket");
```

When the workspace has no source with that name, Alfred answers 404 and the SDK throws a `NotFoundError`.

After a source is removed, no new job can refer to it by that name. Removing a source does nothing to the key at your storage provider: if the key should stop working, revoke it there.

## Credentials

`create` sends cloud credentials. This is what the SDK does and does not do with them.

- It sends them in the request body only, never in the URL.
- It does not log them, print them or keep them: the `Sources` object holds no copy once the call ends.
- It does not put them in an error it throws. The error is built from Alfred's answer, and Alfred does not repeat the request in its answer. `error.message` and `error.data` hold what Alfred said, such as the sentence "The request cannot be fulfilled due to bad syntax or bad data.". The error does not carry the request.

What you must do:

- Do not log the object you pass to `create`, and do not log or serialize a request your own code builds around it (for example with an HTTP debugging proxy, a request logger or an error reporter that attaches arguments).
- Read the credentials from the environment or a secrets store, as in the examples, not from source code.
- Give the source its own keys, limited to read access on the containers you need, so you can revoke them without affecting anything else.

Alfred never returns the credentials, and this API has no call to change them. To replace a key, use the Alfred console. Do not rely on removing a source and creating it again under the same name: Alfred can still treat the name as taken after the source is removed, and then refuses the new one.

## Errors

| Error | When |
|---|---|
| `Error` thrown by the SDK | `remove` is called with a blank name, `.` or `..`. Nothing is sent. |
| `BadRequestError` (400) | `create`: the body has no `source_name` or `type`, or `type` is not one Alfred offers. The message names the field. |
| `BadRequestError` (400) | `create`: Alfred refuses the source for a rule of the provider or the name: a credential the type needs is missing, the name is taken or too long. The message is then the generic "The request cannot be fulfilled due to bad syntax or bad data." and does not say which rule failed. Check the table above and your existing names with `getAll`. |
| `ServerError` (500) | `create`: the source could not be saved. |
| `NotFoundError` (404) | `remove`: no source of your workspace has that name. |
| `AuthenticationError` (401) | The credentials are missing, wrong or expired. |

See [errors.md](errors.md) for the properties every error carries.

## See also

- [files.md](files.md): uploading a file from a source.
- [jobs.md](jobs.md): creating a job and checking its sources.
- [errors.md](errors.md): how errors are reported.
