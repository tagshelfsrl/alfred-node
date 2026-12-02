# Configuration

A client is built from three arguments: an environment configuration, the credentials ([authentication](authentication.md)) and optional transport settings. This page covers the first and the third, and what the client does on every request.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(
  Configuration.v1(Environment.Production),
  { apiKey: process.env.ALFRED_API_KEY },
  { timeout: 30000, maxRetries: 3 }
);
```

## Environments

`Configuration.v1(environment, overrides?)` returns the settings for one environment. `Configuration.default(environment)` is the same as `Configuration.v1(environment)`.

| Environment | REST base URL | Real-time URL |
| --- | --- | --- |
| `Environment.Production` (`"production"`) | `https://app.tagshelf.com` | `https://sockets.tagshelf.io` |
| `Environment.Staging` (`"staging"`) | `https://staging.tagshelf.com` | `https://sockets.tagshelf.dev` |

The environment is the `Environment` enum. The text `"production"` or `"staging"` is accepted too. Every member is listed in [enums.md](enums.md). From plain JavaScript, any value other than `"staging"` gives the production settings, so check the spelling.

The result is a `ClientConfiguration` with `baseURL`, `realTimeURL`, `environment` and `version` (the API version, `1`). Pass it to `AlfredClient` for REST calls and to `AlfredRealTimeClient` for events.

## Overriding the URLs

The second argument of `Configuration.v1` replaces either URL. Use it to point the library at another host, for example a local test server.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const configuration = Configuration.v1(Environment.Staging, {
  baseURL: "https://alfred.internal.example.com",
  realTimeURL: "https://events.internal.example.com",
});

const client = new AlfredClient(configuration, {
  apiKey: process.env.ALFRED_API_KEY,
});
```

- Both overrides are optional. A missing or empty one keeps the environment's URL.
- The `environment` stays what you passed, whatever the URLs are.
- Every request must go to the origin (scheme, host and port) of `baseURL`. See [redirects and the request origin](#redirects-and-the-request-origin).

## Timeouts and retries

The third argument of `AlfredClient` is optional and has two settings.

| Setting | Type | Default | Meaning |
| --- | --- | --- | --- |
| `timeout` | number, milliseconds | `60000` for ordinary calls; none for file transfers | How long one attempt may take before it fails. `0` turns the timeout off. |
| `maxRetries` | number | `2` | How many times a failed read is tried again after the first attempt. `0` turns retries off. |

Valid values are finite numbers that are zero or greater. A negative number, `NaN`, `Infinity` or a value that is not a number makes the constructor throw a `ConfigurationError`, for example `The "timeout" option must be a number greater than or equal to 0.` A fractional `maxRetries` is rounded down.

### Timeouts

- An ordinary call uses `timeout`, or 60000 ms when you give none.
- A file transfer is a multipart upload (`files.uploadFile`, `classifications.createFromFile`) or a file download (`files.download`). When you leave `timeout` out, file transfers have no timeout, because a large file can take longer than a minute.
- When you give `timeout`, it applies to every call, file transfers included. `timeout: 0` turns it off for everything.
- The timeout applies to each attempt, including a retry. The requests that fetch an OAuth token follow the same rule.
- A call that times out throws `TimeoutError` (see [errors](errors.md)).

### Retries

The client retries a request only when both of these are true:

- it is a read (`GET`), and
- it failed for a reason that is likely to be temporary: a network error, a timeout, or an HTTP answer of 429, 502, 503 or 504.

Never retried:

- Any request that is not a `GET`. Creating a job, uploading a file, cancelling or restarting could act twice, so those are sent once.
- A 500 or 501 answer, and any 4xx other than 429 (400, 401, 403, 404, 409, 413 ...). Asking again will not change them.
- A request that was cancelled, and a redirect that was refused.

Separately, with OAuth the client renews an expired token and sends the request once more after a 401. That is not a retry in this sense and does not use `maxRetries`. See [authentication](authentication.md#how-tokens-are-obtained-reused-and-renewed).

How long it waits between attempts:

- When Alfred sends a valid `Retry-After` header (a number of seconds or an HTTP date), the client waits that long, at most 30 seconds.
- Otherwise it waits 500 ms before the first retry, then 1 s, 2 s, 4 s and so on, doubling each time.

When the retries run out you get the error of the last attempt, with Alfred's own message, for example `RateLimitError` or `ServerError`. For a 429 or 5xx answer, `error.retryAfter` holds the number of seconds Alfred asked for. The value is not capped, so you can wait longer than the client did.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

// Fail fast: no retries and a 10 second timeout.
const client = new AlfredClient(
  Configuration.v1(Environment.Production),
  { apiKey: process.env.ALFRED_API_KEY },
  { maxRetries: 0, timeout: 10000 }
);
```

## Redirects and the request origin

The client follows a redirect only when it stays on the same origin: the same scheme, host and port as `baseURL`. A redirect to anything else is refused before the request is sent on, so your API key, token or request body never reaches another host. The call throws `RequestError`, and its message says that the redirect to another host was refused and names the host and path it pointed to, without the query string. A refused redirect is never retried.

Two consequences:

- A base URL given as `http://` is a different origin from `https://`. If the server answers an `http://` request by redirecting to the `https://` address, the client refuses to follow it. Use the `https://` address as the base URL.
- A redirect from `example.com` to `www.example.com` is also another host and is refused.

The client also checks each request before it sends it. A request whose address does not resolve to the origin of `baseURL` is rejected with a `ConfigurationError` (`The request URL must resolve to the configured Alfred origin.`), and nothing is sent. Setting your own `beforeRedirect` hook on the underlying HTTP instance is rejected too.

## What the client sends on every request

| Header | Value |
| --- | --- |
| `User-Agent` | `alfred-node/<version>`, for example `alfred-node/2.0.0`. `client.version()` returns the version. |
| `Content-Type` | `application/json` by default. Token requests are sent as `application/x-www-form-urlencoded`, and uploads as multipart form data. |
| `X-TagshelfAPI-Key` or `Authorization` | Your credentials, according to the [method you chose](authentication.md). |

## Proxies and custom HTTP agents

The client has no option for a proxy or a custom HTTP agent, and this library does not document one.

## Using the library from TypeScript and JavaScript

The package is published as CommonJS. It ships compiled files in `lib/`, with type declarations next to them (`lib/index.d.ts`), and the compiled code targets ES6. There is a single build and no separate ES module build.

TypeScript:

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";
```

CommonJS JavaScript:

```js
const { AlfredClient, Configuration, Environment } = require("@tagshelf/alfred");

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

ES module JavaScript (`.mjs`, or `"type": "module"`): Node can read the names exported by the CommonJS build, so named imports work:

```js
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";
```

Everything is exported from the package root: the clients, `Configuration`, the error classes, the enums and the TypeScript types. See [compatibility](compatibility.md) for supported Node versions.

## See also

- [Authentication](authentication.md)
- [Errors](errors.md)
- [Real-time events](realtime.md)
