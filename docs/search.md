# Search

Search finds documents by the text of their data point values. A data point is one extracted field of a document, such as an invoice number or a total. You search for text, and Alfred returns the documents where a data point value matches it, with all the data points of each document.

There are two searches.

| Method | Searches | Use it when |
|---|---|---|
| `search.basic(options)` | Every document type you may use, or one document type you name | You know which document type to look in, or you want the search limited to the types you may use. |
| `search.universal(options)` | Every document type of your workspace | You want everything in the workspace and do not care which type holds it. It can be slower. |

With an API key, which is how this library signs in, both searches can reach every document type of the workspace. A signed-in user may reach fewer types, and `basic` then refuses a type the user is not allowed.

For a call tied to one document type, prefer `basic` with `tag_id` or `tag_name`: Alfred reads only that type.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const search = client.search;
```

The examples below use `client` and `search` from this snippet. Types are importable from `@tagshelf/alfred`: `BasicSearchOptions`, `UniversalSearchOptions`, `SearchResults`, `SearchResult` and `SearchDataPoint`.

## What is searched

- The text you give is matched against the value of each data point, without regard to case. Characters that have a special meaning in a pattern, such as `.` or `*`, are matched as plain characters.
- Only documents Alfred has stored in the workspace's document store are searched. Alfred stores a file there when the file is finished, has a document type, and the document store is turned on for the workspace. A file still being processed, or a file with no document type, is not found.
- A document matches when at least one of its data points matches. The answer lists all the data points of the document, not only the one that matched.
- A blank `query` is not an error. Alfred answers an empty page.

## search.basic

`search.basic(options)` calls `GET api/search/basic`.

| Option | Type | Required | Meaning |
|---|---|---|---|
| `query` | string | yes | Text to find. |
| `tag_id` | string | no | Id of the document type to search in. If you give both `tag_id` and `tag_name`, `tag_id` is used. |
| `tag_name` | string | no | Name of the document type to search in. Matched without regard to case. |
| `page` | number | no | Page to read, counting from 1. Alfred uses 1. |
| `page_size` | number | no | Results per page. Alfred uses 50. See [Paging](#paging). |
| `fuzzy` | boolean | no | Alfred uses `false`. See [Fuzzy matching](#fuzzy-matching). |

With neither `tag_id` nor `tag_name`, Alfred searches every document type you may use. Both are optional.

When you name a document type, Alfred checks that you may use it. If the type does not exist, belongs to another workspace, or is not one you are allowed to use, Alfred answers HTTP 400 with a message that names the type. It gives the same answer in all three cases, so the answer never tells you which one it was. The SDK throws a `BadRequestError`. A name that matches nothing is refused too: it does not widen the search to all types.

Alfred before 1.131.0 answers differently: a `tag_name` that matches no document type gives an empty result (`total` 0, `is_empty` true) and not an error, and a `tag_id` that matches none gives HTTP 500 (`ServerError`). Treat both as "no such document type" if you may be calling an older Alfred.

```ts
const results = await search.basic({
  query: "INV-1042",
  tag_name: "Invoice",
  page_size: 25,
});

for (const row of results.result) {
  console.log(row.file_id, row.tag_name);
}
```

## search.universal

`search.universal(options)` calls `GET api/search/universal`. It takes the same `query`, `page`, `page_size` and `fuzzy` as `search.basic`, and no document type. It searches every document type of your workspace.

If the credentials carry no workspace, Alfred answers an empty page.

```ts
const results = await search.universal({ query: "acme", fuzzy: true });
console.log(`${results.total} documents match`);
```

## The answer

Both methods return the answer exactly as Alfred sends it.

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `result` | array of rows | yes | The documents of the requested page. |
| `total` | number | yes | How many documents matched in all, before paging. |
| `is_empty` | boolean | yes | `true` when this page has no documents or nothing matched. |

### One row of `result`

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `file_id` | string | yes | Id of the file. Empty when the document stores none. |
| `job_id` | string | yes | Id of the job the file came in with. Empty when not stored. |
| `channel` | string | yes | Channel of the job. Empty when not stored. |
| `user_name` | string | yes | Who submitted the job. Empty when not stored. |
| `length` | number | yes | Length of the file's text, as stored. 0 when not stored. |
| `tag_name` | string | yes | Name of the document type. Empty when not stored. |
| `tag_score` | number | yes | Classification score, as stored. 0 when not stored. |
| `tag_source` | string | yes | What assigned the document type. Empty when not stored. |
| `classifier` | string | yes | Classifier that assigned the type. Empty when not stored. |
| `creation_date` | string | yes | ISO 8601, UTC. |
| `update_date` | string | yes | ISO 8601, UTC. |
| `tag_id` | string | yes | Id of the document type. |
| `data_points` | array | yes | The document's data points, see below. |

Each entry of `data_points`:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `name` | string | yes | Name of the data point, as defined for the document type. Empty when the document stores none. |
| `value` | unknown | no | The stored value in its own JSON type: text, number, boolean, list or object. Left out when the document stores no value. The type is not fixed because each data point defines its own, so check it before you use it. |
| `value_as_string` | string | yes | The value written as text. Empty when not stored. |
| `data_type` | string | yes | Kind of the value, as stored (for example `string`). Empty when not stored. |

The row has a fixed set of keys. The only free-form part is `value`. Data points are not keys of the row: they are items of the `data_points` array, and you find one by its `name`.

```json
{
  "result": [
    {
      "file_id": "5d1c2d3e-0000-4000-8000-000000000001",
      "job_id": "6f1c2d3e-0000-4000-8000-000000000001",
      "channel": "api",
      "user_name": "",
      "length": 1204,
      "tag_name": "Invoice",
      "tag_score": 0.97,
      "tag_source": "classifier",
      "classifier": "",
      "creation_date": "2026-11-24T10:00:00Z",
      "update_date": "2026-11-24T10:05:00Z",
      "tag_id": "0b0c3f3e-0000-4000-8000-000000000001",
      "data_points": [
        {
          "name": "Invoice Number",
          "value": "INV-1042",
          "value_as_string": "INV-1042",
          "data_type": "string"
        }
      ]
    }
  ],
  "total": 1,
  "is_empty": false
}
```

Reading one data point by name:

```ts
const total = results.result[0].data_points.find((p) => p.name === "Total");
if (total && typeof total.value === "number") console.log(total.value);
```

## Paging

`page` counts from 1 and `page_size` is the number of rows per page. Alfred does not check either value. It recommends a `page_size` of at most 100 but does not enforce it.

Alfred finds every match, then cuts out the page you asked for. A search with many matches is therefore expensive whichever page you ask for, so keep the query specific. The order of the rows is not documented: do not rely on it.

`total` counts every match, before paging. To read all pages, ask until you have `total` rows or a page is empty:

```ts
const rows = [];
for (let page = 1; ; page++) {
  const answer = await search.basic({ query: "acme", page, page_size: 100 });
  rows.push(...answer.result);
  if (answer.is_empty || rows.length >= answer.total) break;
}
```

`total` can be larger than the number of rows you can read. Alfred counts a match before it builds the row, and skips a document it cannot read. The loop above ends on an empty page for this reason.

## Fuzzy matching

With `fuzzy: true`, the characters of `query` must appear in the value in the same order, but not next to each other. For example `inv42` matches `INV-1042`. Fuzzy matching returns more rows, some of them far from what you meant. It is off by default.

## Errors

| Error | When |
|---|---|
| `Error` thrown by the SDK | `tag_id` is given but blank, `.` or `..`. Nothing is sent. |
| `BadRequestError` (400) | `basic` only: `tag_id` or `tag_name` is not a document type you may use. |
| `AuthenticationError` (401) | The credentials are missing, wrong or expired. |
| `ServerError` (5xx) | Alfred failed to run the search. |

A document type that cannot be read during a search is skipped, and Alfred logs it. The answer then lacks that type's documents without any sign of it.

See [errors.md](errors.md) for the properties every error carries.

## See also

- [data-points.md](data-points.md): the definitions and values behind the data points in a row.
- [document-types.md](document-types.md): how to find a `tag_id` or `tag_name`.
- [files.md](files.md): reading a file by the `file_id` of a row.
- [jobs.md](jobs.md): reading a job by the `job_id` of a row.
