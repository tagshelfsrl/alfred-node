# Authentication

Every request to Alfred must be authenticated. The client supports three ways to do it: an API key, a username and password (OAuth), and HMAC request signing. You choose one when you build the client, by what you put in its second argument.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

The second argument is required. It has three optional properties: `apiKey`, `oauth` and `hmac`. The client picks the method when it is constructed. If it finds no usable credentials it throws a `ConfigurationError` with the message `You must provide at least one valid authorization property.`

## Choosing a method

| Method | Use it for | Property | Sent as |
| --- | --- | --- | --- |
| API key | A service or an unattended job. This is the method to start with. | `apiKey` | Header `X-TagshelfAPI-Key` |
| Username and password (OAuth) | Acting as one signed-in user. | `oauth` | Header `Authorization: Bearer <token>` |
| HMAC | Acting as one user without sending a password or a token: each request carries its own signature. | `hmac` | Header `Authorization: amx <secretKey>:<signature>:<nonce>:<timestamp>` |

What Alfred does with each, from the API's own notes:

- An API key belongs to an application in a workspace. A call made with it runs with the full access of that workspace, as its Account Admin. A user's status does not affect it: suspending a person does not stop a key.
- A bearer token and an HMAC signature identify a user account, and the call runs with that account's roles. Both stop working when the account is suspended or purged (a signed request is refused at once; a token within about a minute).
- Accounts that must sign in with an authenticator app need a one-time code to get a token. API keys and HMAC requests carry no password and are not asked for one.

Prefer an API key for a service. It is the only method the [real-time client](realtime.md) accepts.

### Which one wins

If you pass more than one, the client uses the first of this list and ignores the rest:

1. `apiKey`
2. `oauth`
3. `hmac`

The `ALFRED_API_KEY` environment variable comes into play only when none of the three is given. See [the environment variable](#the-alfred_api_key-environment-variable).

## API key

Create the key for an application in the Alfred console. Its secret is shown once, when the key is created or rotated. Alfred keeps only a hash of it, so a lost secret cannot be shown again: rotate the key to get a new one.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const me = await client.accounts.whoAmI();
```

Alfred also shows a key id that starts with `ak_live_` (`ak_test_` outside production). The key id names the key in the console and in usage reports. It is not a secret and Alfred does not accept it as a credential: always send the secret.

The client sets the key on each request. It does not keep it in the HTTP defaults, so it cannot be read back from the client.

## The ALFRED_API_KEY environment variable

When the second argument has no `apiKey`, no `oauth` and no `hmac`, the client reads `ALFRED_API_KEY` and uses its value as the API key.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

// ALFRED_API_KEY is set in the environment.
const client = new AlfredClient(Configuration.v1(Environment.Production), {});
```

Exactly when it is used:

- It is read once, when the client is constructed. Changing the variable afterwards has no effect on that client.
- It is used only if you gave no credentials at all. An `apiKey`, `oauth` or `hmac` in the code always wins, so a variable set in your environment never overrides what you passed.
- An empty variable counts as not set. With no credentials and no variable, the constructor throws `ConfigurationError`.
- Only the REST client reads it. The real-time client does not (see [real-time](#the-real-time-client)).

## Username and password (OAuth)

The client exchanges the username and password for a bearer token and sends the token on each request.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  oauth: {
    username: "user@example.com",
    password: process.env.ALFRED_PASSWORD as string,
  },
});

const me = await client.accounts.whoAmI();
```

### Accounts that sign in with an authenticator app

An account that uses an authenticator app (Google Authenticator, 1Password and similar) must send the current 6-digit code with its password. Put it in the `otp` option, as text or as a function.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

// Your own code: read the current code from where you keep it.
declare function currentAuthenticatorCode(): Promise<string>;

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  oauth: {
    username: "user@example.com",
    password: process.env.ALFRED_PASSWORD as string,
    otp: () => currentAuthenticatorCode(),
  },
});
```

Why a function: a code is valid for one 30-second step, and Alfred accepts a code only once. A fixed string works for the first token and for nothing after it, because the client asks for a new token whenever the old one stops working, and a new token needs a new code. For an account with two-factor sign-in, `otp` should therefore be a function that returns a fresh code. A function is called each time the client needs a token (it may be `async`), so every token request carries a fresh code.

Details:

- `otp` is `string | (() => string | Promise<string>)`.
- If the code is empty or the function returns nothing, no `otp` is sent. Alfred then refuses an account that needs one, with an explanation that says so.
- The code is sent only in the token request. It never appears when the client is logged or serialized.
- An account that must use an authenticator but has not set one up cannot get a token from the client. Alfred asks the person to sign in to Alfred in a browser once to set it up.

### How tokens are obtained, reused and renewed

- The client does not ask for a token when you build it. It asks on the first request, with `POST /token` (form-encoded `grant_type=password`, `username`, `password` and, if you gave one, `otp`).
- The token is kept in memory, inside the client, and reused for every later request.
- If several requests start together, they share one token request.
- Tokens are short-lived, and Alfred reports each token's lifetime in the `expires_in` field of the token response. The client does not read it; it renews a token only when a request is refused. When a request is answered with 401, the client drops the token, asks for a new one and sends that request once more. It does this once per request, for any method, and it is separate from the retries described in [configuration](configuration.md#retries). If the second try is also refused, the call throws `AuthenticationError`.
- A response that holds no access token makes the call throw `ConfigurationError`.

## HMAC

Each request is signed with its own signature.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  hmac: {
    apiKey: process.env.ALFRED_HMAC_KEY as string,
    secretKey: process.env.ALFRED_HMAC_SECRET as string,
  },
});

const me = await client.accounts.whoAmI();
```

- `apiKey` is the signing key, as base64 text. The client decodes it and uses the bytes to compute the signature. It is never sent.
- `secretKey` identifies the account to Alfred. It is sent at the start of the `Authorization` value and is part of what is signed.
- The signature is an HMAC-SHA256 over the secret key, the method, the full request URL (lower-cased and URL-encoded), a Unix timestamp in seconds, a one-time value (a random UUID) and, when the request has a body, the MD5 hash of the body bytes.
- The client signs the bytes it sends. Request bodies are turned into bytes before they are signed, so a file upload is held in memory in full while it is sent.

## What each part of the library supports

| Part | API key | OAuth | HMAC |
| --- | --- | --- | --- |
| REST client (`AlfredClient`) | Yes | Yes | Yes |
| Real-time client (`AlfredRealTimeClient`) | Yes | No | No |

### The real-time client

`AlfredRealTimeClient` takes the API key as its second constructor argument and nothing else. It does not accept OAuth or HMAC credentials and it does not read `ALFRED_API_KEY`. Pass the key yourself:

```ts
import { AlfredRealTimeClient, Configuration, Environment } from "@tagshelf/alfred";

const realtime = new AlfredRealTimeClient(
  Configuration.v1(Environment.Production),
  process.env.ALFRED_API_KEY as string
);
```

The key travels in the query string of the connection request, so keep the real-time URL on `https` and be aware that anything that records request URLs, such as a proxy, can see it. The client removes the key from its own errors. See [real-time](realtime.md).

## When credentials are refused

| What happened | What you get |
| --- | --- |
| An API key or HMAC signature is wrong, revoked or expired | `AuthenticationError` (401). The client does not retry it. |
| A bearer token is refused, and a new token is refused too | `AuthenticationError` (401), after one renewal. |
| Alfred refuses the username, the password or the one-time code when issuing a token (any 4xx answer except 429) | `ConfigurationError` with the message `Alfred refused the username and password: <Alfred's explanation>`. |
| The token request is rate limited, or Alfred fails | `RateLimitError` or `ServerError`, because neither says anything about your credentials. |
| The account's workspace is not active (suspended, cancelled) | `PermissionError` (403), with Alfred's message. |

The client does not send refused credentials again. When the token request is refused, it sends that request once, throws, and never sends the call that needed the token. A later call on the same client starts again with a new token request, so stop on a `ConfigurationError` instead of retrying in a loop: wrong passwords and wrong codes count toward a lockout of 15 minutes after five failures.

```ts
import { AlfredClient, Configuration, ConfigurationError, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  oauth: {
    username: "user@example.com",
    password: process.env.ALFRED_PASSWORD as string,
  },
});

try {
  await client.accounts.whoAmI();
} catch (error) {
  if (error instanceof ConfigurationError) {
    // Fix the credentials; do not retry.
    console.error(error.message);
  } else {
    throw error;
  }
}
```

## Keeping credentials safe

- Keep keys, passwords and secrets out of source control and out of code that runs in a browser. Read them from the environment or a secret store.
- The client never shows credentials. `console.log(client)` and `util.inspect(client)` print only a summary, and so does `JSON.stringify(client)`:

  ```text
  AlfredClient {
    baseURL: 'https://app.tagshelf.com',
    environment: 'production',
    authMethod: 'apikey',
    version: '2.0.0'
  }
  ```

  `authMethod` is `apikey`, `oauth` or `hmac`. The same holds for the objects you get from the client, such as `client.jobs`, which hold the client.
- Credentials and tokens live in private fields and closures, not in properties. They are not in the HTTP defaults either.
- Errors the client throws carry the method, the URL without its query string, the status and Alfred's answer. They never carry request headers or configuration. See [errors](errors.md#what-is-safe-to-log).
- The REST client does not log requests, headers or credentials.
- The real-time client prints only `{ realTimeURL, connected }` and removes the API key from the errors it reports.

## Rotating an API key

Rotate a key from the Alfred console. Rotation creates a new secret and shows it once.

What happens to the old secret:

- By default it keeps working for a grace period of 24 hours after the rotation, or until someone ends the grace earlier. Calls with it are authenticated as the same key.
- After the grace ends, calls with it are refused: Alfred treats them as anonymous, so the client throws `AuthenticationError`.
- A rotation made without a grace ends the old secret at once.
- A revoked key stops working at once, with either secret.

To rotate without downtime: rotate, deploy the new secret to every service that uses the key, then check that nothing still sends the old one before the grace ends. Calls made with a key, including refused ones, are recorded against the key on the console's API usage page.

## See also

- [Getting started](getting-started.md)
- [Configuration](configuration.md): URLs, timeouts, retries
- [Real-time events](realtime.md)
- [Errors](errors.md)
