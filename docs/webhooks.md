# Webhooks

A webhook is the other way to receive the events described in [real-time events](realtime.md). Instead of keeping a socket open, you register a URL and Alfred posts each event to it as a JSON request. Each account has one webhook URL.

The SDK gives you types and two small functions for the part that is easy to get wrong: the registration check. It does not include a web server. The functions have no dependency on a web framework, so they work with Node's `http` module, Express, Fastify or anything else that gives you the parsed JSON body.

```ts
import {
  isUrlVerification,
  urlVerificationResponse,
} from "@tagshelf/alfred";
import type {
  WebhookDelivery,
  WebhookUrlVerification,
} from "@tagshelf/alfred";
```

## Registering the URL

Register the URL with `client.accounts.registerWebhook(url)`. It is documented in [account](account.md). The URL must be an absolute HTTPS URL of at most 300 characters, and the call needs an API key of the account.

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

await client.accounts.registerWebhook(
  "https://hooks.example.com/alfred/replace-with-a-long-random-string"
);
```

Before it saves the URL, Alfred checks that your endpoint answers. See the next section. Start your receiver before you register.

## The verification check

Alfred posts this JSON body to the new URL:

```json
{ "token": "<12 random characters>", "challenge": "<random text>", "type": "url_verification" }
```

Your endpoint must answer within 15 seconds with a 2xx status, sending the challenge back either as JSON `{"challenge":"<the same text>"}` or as a `text/plain` body that holds only the challenge. Alfred saves the URL only when this succeeds. If the account already holds the same URL, the call succeeds without a check, so you can repeat it.

| Function | What it does |
| --- | --- |
| `isUrlVerification(body)` | Type guard. Requires `type` to equal `url_verification` (`WebhookRequestType.UrlVerification`) and both `challenge` and `token` to be strings. This checks the body’s shape, not the sender’s identity. |
| `urlVerificationResponse(body)` | Returns `{ challenge }`, the object to send back as JSON. |

A complete minimal receiver, with only Node's `http` module:

```ts
import { createServer } from "http";
import {
  AlfredEvent,
  isUrlVerification,
  urlVerificationResponse,
} from "@tagshelf/alfred";

// Part of the URL you registered. Keep it secret.
const SECRET_PATH = "/alfred/replace-with-a-long-random-string";

const server = createServer((request, response) => {
  if (request.method !== "POST" || request.url !== SECRET_PATH) {
    response.writeHead(404).end();
    return;
  }

  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      response.writeHead(400).end();
      return;
    }

    if (isUrlVerification(body)) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(urlVerificationResponse(body)));
      return;
    }

    if (body === null || typeof body !== "object" ||
        !("event_id" in body) || typeof body.event_id !== "string" ||
        !("event" in body) || body.event === null || typeof body.event !== "object" ||
        !("event_name" in body.event) || typeof body.event.event_name !== "string") {
      response.writeHead(400).end();
      return;
    }

    // Answer at once, then work on the event.
    response.writeHead(200).end();
    switch (body.event.event_name) {
      case AlfredEvent.JobFinished:
        console.log("job finished:", body.event_id);
        break;
      case AlfredEvent.FileDone:
        console.log("file done:", body.event_id);
        break;
      default:
        // An event this receiver does not act on.
        break;
    }
  });
});

server.listen(3000);
```

## What a delivery looks like

A delivery is the whole envelope Alfred wraps around an event:

```json
{
  "event_id": "k3j9x0p2m1qa",
  "event_type": "job_event",
  "event_time": 1764000091.25,
  "event": {
    "event_name": "alfred_event_job_finished",
    "timestamp": "2026-11-24T17:25:31.1234567Z",
    "company_id": "286e2ed0-3626-4faa-a745-8ebf3488fbd7",
    "job_id": "7a1d5c3e-9b2f-4e8a-8c61-3f2b9d0e4a17",
    "creation_date": "2026-11-24T17:24:00Z",
    "update_date": "2026-11-24T17:25:31Z"
  }
}
```

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `event_id` | string | yes | A random id of 12 characters, made when the event was wrapped. |
| `event_type` | `EventType.JobEvent` (`job_event`) or `EventType.FileEvent` (`file_event`) | yes | The stream the event belongs to. |
| `event_time` | number | yes | When the envelope was made, in seconds since 1970-01-01 UTC, with a fraction. A number, not text. Use `timestamp` inside `event` for the time of the event. |
| `event` | object | yes | The event. The fields are the ones in [real-time events](realtime.md#payload-fields). |
| `sequence` | number | no | The position of the event in the history of its file, increasing. Sent only for events written by Alfred's atomic file status path. |

Inside `event`, the stage of a job is a `JobStage`, the status of a file is a `FileStatus` and its classification status is a `FileEventClassificationStatus`, as in the socket events. Compare with the members, for example `event.stage === JobStage.Completed`; every member is listed in [enums.md](enums.md).

The type is `WebhookDelivery<T>`. `T` is the type of `event`. It defaults to any job or file event, and you can narrow it, for example `WebhookDelivery<FileDoneEvent>`.

How it differs from a socket payload:

- A socket client receives only the `event` object. A webhook receives the envelope, with `event_id`, `event_type`, `event_time` and, sometimes, `sequence`.
- The `event` is the same in both, with the same snake_case names. The dates inside it are text, and Alfred sends some of them without a timezone designator. The webhook helpers do not change the body, so a date such as `2026-11-26T16:34:41.94` is UTC but `new Date()` would read it as local time. Append `Z` to such a value before you parse it.
- `event_time` is a number of seconds. The dates in the event are text.

## Delivery semantics

What the sender code does, as of this version:

- Alfred posts the event to your URL with a timeout of 1 second. A read timeout is ignored: the event is not sent again. Answer quickly and do the work afterwards.
- It does not look at the status code of your answer. A 4xx or 5xx answer does not cause a retry.
- It retries, up to 5 times with a delay of 2 to 10 seconds, only when the request fails before an answer arrives, for example when it cannot connect.
- Events can be sent more than once, and events of one file can arrive in a different order than they happened. Use `event_id` to recognise a repeat. When `sequence` is present, use the file id with `sequence` to order and de-duplicate.
- A delivery can be lost: there is no replay. If a missed event would matter, check the state through the API now and then.

## Security

A delivery has no signature. The request carries only a `User-Agent` and a JSON body. The `token` of the registration check is not repeated on deliveries. The SDK offers no verification function because there is nothing to verify: a receiver cannot authenticate a delivery from the request alone, and anyone who knows your URL can send it a body that looks like an event.

What to do instead:

- Use a URL that is hard to guess, for example with a long random string in the path, as in the receiver above. Treat the URL as a secret and do not publish it.
- Do not act on the body alone. Take the job or file id from the event, read the job or file through the API (`client.jobs.get`, `client.files.get`, see [jobs](jobs.md) and [files](files.md)) and act on what Alfred answers.
- Check the body before you use it: that it is JSON, that `event_type` and `event.event_name` are ones you expect, and that ids have the shape of an id.
- Answer quickly and keep your own record of the `event_id` values you handled.

## See also

- [account](account.md) for `registerWebhook`.
- [real-time events](realtime.md) for the event catalogue and fields.
- [errors](errors.md).
