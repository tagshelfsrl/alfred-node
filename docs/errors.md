# Errors

Every call that reaches Alfred either resolves with Alfred's answer or rejects with an error that extends `AlfredError`. This page lists the classes, says when each is thrown, shows how to handle the common cases and explains what is safe to log.

All error classes are exported from the package root.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

## The classes

```text
Error
`-- AlfredError                    Base of every error the library throws on purpose.
    |-- ConfigurationError         The client is set up wrongly, or Alfred refused the credentials.
    |-- HTTPError                  Alfred answered with an error status (any other than the ones below).
    |   |-- BadRequestError        400
    |   |-- AuthenticationError    401
    |   |-- PermissionError        403
    |   |-- NotFoundError          404
    |   |-- ConflictError          409
    |   |-- PayloadTooLargeError   413   (adds maxBytes)
    |   |-- RateLimitError         429   (adds retryAfter)
    |   `-- ServerError            500 to 599   (adds retryAfter)
    `-- RequestError               The request got no HTTP answer (connection refused or reset, DNS failure ...).
        `-- TimeoutError           The request took longer than the timeout.
```

`error.name` is the class name, so `error.name === "NotFoundError"`. An error from Alfred with a status that has no class of its own (for example 422) is a plain `HTTPError`.

## Status codes

| Status | Class | Typical cause | What to do |
| --- | --- | --- | --- |
| 400 | `BadRequestError` | A value is invalid, or Alfred refused an operation that does not apply (for example restarting a job that cannot be restarted). | Fix the request. Read `message`, `reason` and `errors`. Do not send it again unchanged. |
| 401 | `AuthenticationError` | The API key, signature or token is missing, wrong, revoked or expired. | Check the credentials. With OAuth the client already renewed the token once. See [authentication](authentication.md#when-credentials-are-refused). |
| 403 | `PermissionError` | The credentials are valid but may not do this, for example a role the call needs, or the workspace is suspended. | Change the request or the permissions. Do not retry. |
| 404 | `NotFoundError` | The job, file or other resource does not exist, or these credentials cannot see it. | Check the id. Treat it as "absent" when that is a valid result for you. |
| 409 | `ConflictError` | The resource is in a state that refuses the operation, for example a file that is busy. | Wait and try again, or read `message` and `reason`. |
| 413 | `PayloadTooLargeError` | The file is larger than Alfred accepts. | Send a smaller file. `maxBytes` holds the limit when Alfred says it. |
| 429 | `RateLimitError` | Too many calls: Alfred allows 2500 per minute. | Wait `retryAfter` seconds, then try again. |
| 500 to 599 | `ServerError` | Alfred, or a gateway in front of it, failed. The body can be HTML or empty. | Try again later. Give `correlationId` to support when there is one. |
| any other | `HTTPError` | A status without its own class. | Read `status` and `message`. |

The client already retries reads that fail with 429, 502, 503 or 504, so a `RateLimitError` or `ServerError` on a `GET` means the retries ran out. Apart from the one token renewal with OAuth, nothing else is sent a second time. See [configuration](configuration.md#retries).

## What an error carries

Every `HTTPError` (and so every class under it) has:

| Property | Type | Where it comes from |
| --- | --- | --- |
| `status` | number | The HTTP status of the answer. |
| `message` | string | Alfred's own explanation when it gave one. See [the message](#the-message). |
| `data` | any | The answer's body. JSON is parsed; other text stays text. A binary body, such as a failed download, is decoded as UTF-8 first. |
| `url` | string | The request path as the client sent it, relative to the base URL, with no query string and no fragment. |
| `method` | string, optional | The HTTP method in capitals, for example `GET`. |
| `correlationId` | string, optional | `correlation_id` (or `correlationId`) in the body, when it is a non-empty string. See [support](#getting-help-from-support). |
| `reason` | string, optional | `reason` in the body, when Alfred gives a machine-readable reason (for example when it refuses to restart a job). |
| `errors` | string[], optional | `errors` in the body, when Alfred lists individual messages (validation does). Entries that are not strings are dropped. |

Optional properties are not set at all when Alfred did not send the value, so they read as `undefined`.

Two classes add one property each:

| Class | Property | Where it comes from |
| --- | --- | --- |
| `PayloadTooLargeError` | `maxBytes` | `max_bytes` (or `maxBytes`) in the body, when it is a number. The largest accepted size in bytes. |
| `RateLimitError`, `ServerError` | `retryAfter` | The `Retry-After` header, as a number of seconds (an HTTP date is converted). Not set when the header is missing or cannot be read. The `X-RateLimit-Reset` header is not used. |

`RequestError` and `TimeoutError` have `message`, and, when known, `method`, `url` (no query string) and `code`. `code` is the low-level code, such as `ECONNRESET`; for a timeout it is `ECONNABORTED` or `ETIMEDOUT`. They have no `status`, because there was no answer.

Error properties are camelCase because they belong to the library. The body in `data` keeps the names Alfred uses, so you read `error.data.correlation_id` and `error.data.max_bytes` there, and `error.correlationId` and `error.maxBytes` on the error itself.

### The message

`message` is Alfred's own explanation when it gave one. The client looks for it in the body in this order and uses the first that has text:

1. `message` or `Message`
2. `error_description`
3. `error`, as text or as an object with a `message`
4. `detail`
5. the `errors` list, joined with `; `

A body that is plain text is used as it is. HTML is reduced to the words a reader would see, white space is collapsed, and the message is cut at 300 characters (ending in `...`). Only the first 4096 characters of a body are read. When the body has nothing usable, `message` is the status and its standard text, for example `404 Not Found`.

Alfred's default messages can be in another language and can change between versions. Test `status`, the class, `reason` or `errors`, not the wording of `message`.

## Errors that are not HTTP answers

| Error | When |
| --- | --- |
| `RequestError` | No HTTP answer: connection refused or reset, DNS failure, TLS failure, a redirect to another host that the client refused, or something that failed before the request was sent. The message reads `Request GET <path> failed: <reason>`. |
| `TimeoutError` | The request exceeded the timeout. A `RequestError` too, so catch it first if you treat it differently. The message reads `Request GET <path> timed out: <reason>`. |
| `ConfigurationError` | The client cannot work as configured: no credentials, a negative `timeout` or `maxRetries`, a request that leaves the configured origin, or Alfred refused the username and password (or one-time code). Thrown by the constructor or by the first call that needs a token. |

`RequestError` and `TimeoutError` of a `GET` are retried before you see them. See [configuration](configuration.md#retries).

### Invalid arguments

A method that is given an argument it cannot use, such as a blank or malformed id, rejects with a plain `Error` before anything is sent. It is not an `AlfredError`.

- `fileId is required.` for a missing or blank id.
- `fileId is not a valid id.` for an id such as `.`, `..` or one with `/`, `?` or `#`.

The name in the message is the name of the parameter. A plain `Error` also tells you that Alfred's answer is not the shape the library expects, for example from a version of Alfred that is too old (see [compatibility](compatibility.md)). Treat both as a bug in the calling code, not as something to retry.

## Handling errors

```ts
import {
  AlfredError,
  BadRequestError,
  HTTPError,
  NotFoundError,
  RateLimitError,
  RequestError,
  TimeoutError,
} from "@tagshelf/alfred";

const wait = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function findJob(jobId: string) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await client.jobs.get(jobId);
    } catch (error) {
      // The job does not exist, or is not visible to these credentials.
      if (error instanceof NotFoundError) return undefined;

      // Too many calls: wait as long as Alfred asked, then try again.
      if (error instanceof RateLimitError) {
        await wait(error.retryAfter ?? 60);
        continue;
      }

      // Alfred refused the request as invalid. Trying again will not help.
      if (error instanceof BadRequestError) {
        console.error("Invalid request:", error.message, error.errors ?? []);
        throw error;
      }

      // Any other answer from Alfred.
      if (error instanceof HTTPError) {
        console.error(
          `Alfred answered ${error.status} to ${error.method} ${error.url}`,
          { message: error.message, correlationId: error.correlationId }
        );
        throw error;
      }

      // No answer: a timeout, or the connection failed.
      if (error instanceof TimeoutError) {
        console.error("Alfred did not answer in time.");
        throw error;
      }
      if (error instanceof RequestError) {
        console.error(`Could not reach Alfred (${error.code}).`);
        throw error;
      }

      // A ConfigurationError (fix the setup), or a plain Error such as an
      // invalid id (fix the calling code).
      if (error instanceof AlfredError) console.error(error.name, error.message);
      throw error;
    }
  }
  throw new Error("Still rate limited after three tries.");
}
```

Order the checks from the most specific class to the most general: `NotFoundError` before `HTTPError`, and `TimeoutError` before `RequestError`.

## What is safe to log

- `status`, `method`, `url`, `correlationId`, `reason`, `errors`, `retryAfter`, `maxBytes` and `code` are safe. The `url` never has a query string, so values you passed as search terms or filters are not in it.
- `message` is safe. It holds Alfred's text, at most 300 characters and without HTML.
- An error never holds the request headers, the request configuration or your credentials. The API key, the password, the token and the HMAC keys are not in it.
- `data` is the whole body Alfred answered with. It can name things in your account, such as file names, ids, document types or the values that failed validation. Log it where you would log the rest of your data, and do not send it to a browser or to a third party without thinking about it.
- `JSON.stringify(error)` leaves out `message` and includes `data`. Choose the fields you log instead of serializing the error.

## Getting help from support

When Alfred fails a request on its side, it can add a `correlation_id` to the body. The library puts it in `error.correlationId`. It identifies that one failure in Alfred's logs, so support can find it. It is not the correlation id of a job.

When you contact support, send:

- `correlationId`, when there is one.
- `status`, `method` and `url`.
- `message`, and `reason` when it is set.
- The time of the failure, in UTC.
- The name of your workspace.

Never send an API key, a password, a token or a signing key.

## See also

- [Authentication](authentication.md)
- [Configuration](configuration.md): timeouts and retries
- [Compatibility](compatibility.md)
