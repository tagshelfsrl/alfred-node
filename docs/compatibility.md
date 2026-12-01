# Compatibility and dependencies

This page lists the Node versions the library supports, the Alfred versions it is written for, the packages it depends on, how those packages are checked for known vulnerabilities, and how versions are numbered.

## Supported Node versions

The library runs on Node 18 or newer. Node 18 is the oldest version it supports.

Pull requests are tested on Node 18, 20, 22 and 24: the unit tests and the build run on each. The lint check and the dependency audit run on Node 22, and `.nvmrc` selects Node 22 for development.

`package.json` has no `engines` field, so npm does not stop an install on an older Node. Older versions are not tested and not supported.

The compiled code targets ES6 and uses the Node modules `crypto`, `util`, `http` and `Buffer`.

## Alfred versions

Version 2 is written for Alfred 1.131.0, the version of the API it was checked against. It talks to the same API as before: `Configuration.v1(...)` is the only configuration.

Where the library knows an older Alfred answers differently, it handles it. These are all the cases:

| Alfred version | What changed | What the library does |
| --- | --- | --- |
| Before 1.127.0 | The full view of a job (`jobs.get(jobId, { view: JobView.Full })`) does not return the record the library reads. | The call rejects with a plain `Error`: `This server did not return a supported full job record (Alfred 1.127.0 or later).` |
| Before 1.130.0 | Files in a job have no `group_role`, `is_processing_unit` or `is_result_ready`. | The fields are optional in the types and are missing from the answer. Check for them before you use them. |
| Before 1.131.0 | Real-time events `alfred_event_job_exceeded_retries` and `alfred_event_file_remove_tag` are sent under other names: `alfred_event_job_retry` (with a flag that says the retries are used up) and `alfred_event_file_change_tag` (with a removed document type and no new one). | `AlfredRealTimeClient.on` calls subscribers of the new names for both forms. A subscriber of `AlfredEvent.JobRetry` still receives the old form, and that event is deprecated. |
| Before 1.131.0 | The `timestamp` of a real-time event is not set by the server. | It arrives as a date in year 1 (`0001-01-01T00:00:00.000Z`). Do not treat it as the time of the event on those versions. |

See [jobs](jobs.md) and [real-time events](realtime.md) for the fields.

Some behaviour on the Alfred side is not the library's but matters to callers:

- From 1.128.0, an account that is suspended or purged cannot get a token, and its HMAC-signed requests are refused. API keys are not affected. See [authentication](authentication.md).
- From 1.130.0, an API key has a key id (`ak_live_` or `ak_test_`). The id is not a credential.

The library does not check the Alfred version itself. Against a version it does not know, a field can be missing or new. Answers are handed over as Alfred sends them, so a field the library does not list is still there.

## API coverage

The library has a method for every endpoint of the public API reference at <https://docs.tagshelf.dev> that an integration needs, listed by area in the [documentation index](README.md). These documented endpoints have no method, on purpose:

| Endpoint | Why it has no method |
| --- | --- |
| `GET api/tag/classify` | An older way to classify a text against the workspace's document types. Use [standalone classification](classification.md), or submit the file as a job. |
| `GET api/file/feature/{id}`, `GET api/file/package/{id}` | The data the Alfred console draws a file's page from. Its shape follows the console and is not described as a contract. [`files.get`](files.md#get), [`files.getEvents`](files.md#getevents) and [`files.getVersions`](files.md#getversions) return the same information in stable shapes. |
| `GET api/file/public/{id}` | The address a shared link points to. It needs no credentials: open the `share_url` that [`files.share`](files.md#share) returns. |
| `GET api/account/companies`, `GET api/account/tags/{companyId}` | For accounts that act for several associated workspaces. [`tags.getAll`](document-types.md) lists the document types of the caller's own workspace. |

Endpoints that only Alfred's own tools and administrators may call (diagnostics, indexing, file properties and categories, and similar) are not part of the public API and are not covered.

## Runtime dependencies

These are installed with the library. The ranges are the ones in `package.json`.

| Package | Range | Used for |
| --- | --- | --- |
| `axios` | `^1.21.1` | The HTTP client behind every REST call: requests, timeouts, redirects. |
| `form-data` | `^4.0.6` | Building the multipart body of file uploads (`files.uploadFile`) and of classification requests that carry a file. |
| `socket.io-client` | `^4.8.4` | The connection of the real-time client. |

Everything else the library uses, such as `crypto` for HMAC signatures, comes with Node.

## Dependency audit

Every pull request runs two audits (`.github/workflows/dependency-audit.yml`):

- `npm audit --omit=dev` covers what customers install with the library. Any known vulnerability, at any severity, fails the check.
- `npm audit --audit-level=high` covers the tooling used to build and test. A high or critical vulnerability fails the check.

To run the same checks on a checkout:

```bash
npm ci
npm audit --omit=dev
npm audit --audit-level=high
```

`npm audit` sends the names and versions of your packages to the npm registry, so it needs network access. When the audit reports a problem, update the package to the version it names as fixed, and run it again.

## Versioning

The library follows [semantic versioning](https://semver.org): `MAJOR.MINOR.PATCH`.

- A patch release fixes a bug and changes nothing a caller depends on.
- A minor release adds something: a method, an option, a field in a type.
- A major release can break callers.

What counts as breaking:

- Removing or renaming a method, a class, an exported type, or an option.
- Changing the name, type or presence of a field in an answer or in a request.
- Changing what a method returns or which error it throws.
- Raising the minimum Node version.

Version 2 is the example. Version 1 renamed every key of every answer to camelCase. Version 2 hands answers over with the names Alfred uses (snake_case), so every place that read `sessionId` now reads `session_id`. That is a breaking change, and it is why the release is a new major version. The options you pass keep working under their old camelCase names, with a one-time deprecation warning, so the move can be done step by step. The [migration guide](migrating-to-v2.md) lists what changed.

Releases are prepared from the commit messages on the `master` branch: a commit marked as breaking makes a major release.

Alfred itself is versioned separately (see above). A new Alfred version does not by itself make a new major version of the library.

## TypeScript

The package ships its own type declarations (`lib/index.d.ts`), so no `@types` package is needed. The library itself is built with TypeScript 5.3 or newer (`^5.3.3` in `package.json`). The lowest TypeScript version a consumer can use is not tested or stated here.

## Browsers

The library is for Node only. It uses Node modules such as `crypto` (to sign HMAC requests), `util`, `http` and `Buffer`, and its uploads use the Node `form-data` package. It is not built or tested for browsers.

Keep API keys and passwords out of code that runs in a browser in any case: a key in a page can be read by anyone who loads it. Call Alfred from a server and give the browser only what it needs.

## See also

- [Configuration](configuration.md)
- [Authentication](authentication.md)
- [Migrating to version 2](migrating-to-v2.md)
