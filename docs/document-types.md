# Document types

A document type is a kind of document Alfred knows how to recognise and read, for example "Invoice" or "Bank statement". Each type has a list of data points: the fields Alfred extracts from files of that type. The API and this library call a document type a "tag". This page says "document type" in prose and keeps `tag` in names (`client.tags`, `tag_id`).

You need a document type's id whenever you work with files by type:

- To change the type of a file, you pass the type's id. See [files.md](files.md).
- To search within one type, or to filter a list of files by type, you pass its id. See [search.md](search.md) and [files.md](files.md).
- To read the extracted values of one type, or the definitions of its data points, you pass its id. See [data-points.md](data-points.md).

The `client.tags` methods find those ids, and create and update types.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});

const tags = client.tags;
```

The examples below use `client`. The types are named `Tag`, `TagListItem`, `TagPage`, `TagDataPoint`, `GetTagsOptions`, `GetTagsPagedOptions`, `GetTagOptions`, `CreateTagRequest`, `CreateTagResult`, `UpdateTagRequest` and `UpdateTagResult`.

## Who can call these methods

- An API key acts for its whole workspace. It sees every document type of the workspace, can create types in it, and can update them.
- A signed-in person sees only the types on their own allowed list. Listing and reading return only those. Creating and updating act on the person's workspace.
- No method here needs a particular role. Any authenticated caller may call all four.
- A type created through the API is not added to any person's allowed list. A person who has a restricted list will not see it until it is added to their list.

## Methods

### getAll

Lists document types. The answer depends on whether you ask for paging.

`client.tags.getAll(options?)`

| Option | Type | Default | Meaning |
|---|---|---|---|
| `page` | number | none | Page to read, counting from 1. A value of 0 or less reads page 1. |
| `page_size` | number | 50 when paging | Types per page. A value of 0 or less means 50. Alfred never returns more than 200. |
| `query` | string | none | Keeps types whose name or description contains this text, ignoring case. |
| `include_disabled` | boolean | `false` | Also lists disabled types. |

Without `page` and `page_size`, Alfred answers a plain array of every matching type. As soon as you give either one, it answers a page object. The method's types follow this: with `page` or `page_size` the result is a `TagPage`, without them it is a `TagListItem[]`. Giving `page` or `page_size` to the array form is a type error.

Each type in the list (`TagListItem`):

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the document type. |
| `name` | string | yes | Name. Empty when there is none. |
| `slug` | string | yes | Short name, unique in the workspace, set at creation and never changed. Empty when there is none. |
| `description` | string | yes | What the type is for. Empty when there is none. |

A page (`TagPage`):

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `result` | `TagListItem[]` | yes | The types on this page. |
| `total` | number | yes | Number of matching types across all pages. |
| `page` | number | yes | Page number Alfred used. |
| `page_size` | number | yes | Page size Alfred used. |

```ts
// Every type, no paging.
const all = await client.tags.getAll();

// Search by text, including disabled types.
const found = await client.tags.getAll({ query: "invoice", include_disabled: true });

// One page at a time.
let page = 1;
for (;;) {
  const { result, total, page_size } = await client.tags.getAll({ page, page_size: 100 });
  for (const tag of result) console.log(tag.id, tag.name);
  if (page * page_size >= total) break;
  page += 1;
}
```

Alfred answers 404 with no body when it cannot match the signed-in person to a user. A key whose workspace cannot be determined gets an empty array.

### get

Reads one document type with its data points.

`client.tags.get(tagId, options?)`

| Parameter | Type | Meaning |
|---|---|---|
| `tagId` | string | Id of the document type. Required. |
| `options.expand` | `TagExpansion` (`"datapoints"` or `"visual_extraction"`), or an array of them | Extra detail. Alfred ignores case. The library sends an array as a comma separated list. |

Without `expand`, each data point has `id`, `name` and `field_key`, and hidden data points are left out. With `expand: "datapoints"`, every data point has all fields below and hidden ones are included. A hidden data point is one that reviewers do not see. Alfred still extracts it and it still has values. With `expand: "visual_extraction"`, the answer also has `visual_extraction`.

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the document type. |
| `name` | string | yes | Name. |
| `slug` | string | yes | Short name, set at creation and never changed. |
| `description` | string | no | What the type is for. Left out when there is none. |
| `company_id` | string | yes | Id of the workspace that owns the type. |
| `datapoints` | array | yes | Data points, ordered the way people arrange them in Alfred, then by name. |
| `visual_extraction` | unknown | no | The type's visual extraction settings, as stored. Only with `expand: "visual_extraction"`. It is `null` when the type has none. Alfred does not describe its shape, so it is typed `unknown`. |

Each data point (`TagDataPoint`):

| Field | Type | Present | Meaning |
|---|---|---|---|
| `id` | string | always | Id of the data point. Use it with `client.dataPoints.getDefinition`. |
| `name` | string | always | Name. |
| `field_key` | string | always | Key of the data point in extracted data. |
| `display_text` | string | with `datapoints` | Label shown to reviewers. Empty when there is none. |
| `data_type` | `TagDataPointDataType` | with `datapoints` | `decimal`, `string`, `date_time`, `boolean` or `integer`. |
| `field_type` | `TagDataPointFieldType` | with `datapoints` | `simple_value`, `multiple_values`, `line_items`, `captured_feature` or `structured_object`. |
| `value_source` | `TagDataPointValueSource` | with `datapoints` | `none`, `system`, `data`, `user` or `visual`. |
| `required` | boolean | with `datapoints` | Whether a value is required. |
| `hidden` | boolean | with `datapoints` | Whether reviewers do not see it. |
| `read_only` | boolean | with `datapoints` | Whether reviewers cannot edit it. |

Compare with the enums (`TagDataPointFieldType.SimpleValue` is `simple_value`, `TagDataPointDataType.DateTime` is `date_time`, `TagDataPointValueSource.User` is `user`); every member is listed in [enums.md](enums.md).

```ts
import { TagDataPointFieldType, TagExpansion } from "@tagshelf/alfred";

const tag = await client.tags.get(tagId, { expand: [TagExpansion.DataPoints] });
for (const dp of tag.datapoints) console.log(dp.field_key, dp.data_type, dp.required);
const lineItems = tag.datapoints.filter((dp) => dp.field_type === TagDataPointFieldType.LineItems);
```

### create

Creates a document type in the caller's workspace.

`client.tags.create(tag)`

| Field | Type | Meaning |
|---|---|---|
| `name` | string | Required. Not blank, and not the name of another type in the workspace. The database stores at most 350 characters for a name. |
| `description` | string | What the type is for. Optional, but Alfred classifies a type without a description poorly and says so in `warnings`. |

Alfred answers 201 with:

| Field | Type | Always present | Meaning |
|---|---|---|---|
| `id` | string | yes | Id of the new type. |
| `warnings` | string[] | no | Notes about the new type. Alfred adds one when the description is missing or blank; otherwise the list is empty. |

```ts
const { id, warnings } = await client.tags.create({
  name: "Purchase order",
  description: "Orders sent to suppliers, with line items and totals.",
});
```

### update

Changes the description of a document type, or disables or enables it. The name cannot be changed. Fields you leave out keep their value.

`client.tags.update(tagId, changes)`

| Field | Type | Meaning |
|---|---|---|
| `description` | string | New description. Replaces the old one. |
| `disabled` | boolean | `true` disables the type, `false` enables it again. |

The type must belong to the caller's workspace. Alfred answers 200 with `{ id }`.

```ts
await client.tags.update(tagId, { disabled: true });
```

## Errors

Methods that take an id throw an `Error` before any request when the id is blank, `.` or `..`: `tagId is required.` or `tagId is not a valid id.` Other errors come from Alfred's answer. See [errors.md](errors.md) for the classes.

| Method | Status | Error class | When |
|---|---|---|---|
| `getAll` | 404 | `NotFoundError` | Alfred cannot match the signed-in person to a user. The body is empty. |
| `get` | 400 | `BadRequestError` | `expand` holds an unknown value. `errors` says `Unknown expand value '<value>'.` and the body lists the allowed values. |
| `get` | 401 | `AuthenticationError` | The type does not exist, or the caller may not see it. Alfred answers the same for both, so a wrong id looks like a missing permission. |
| `get` | 404 | `NotFoundError` | The type was removed while the request ran. |
| `create` | 400 | `BadRequestError` | `errors` holds `A tag with the same name already exists.` for a duplicate name. |
| `create` | 400 | `BadRequestError` | `errors` holds `Unable to create the tag. Ensure your company has cloud settings configured.` when the workspace has no cloud settings. |
| `create` | 400 | `BadRequestError` | `errors` holds `Error creating tag. Confirm that the company has cloud settings.` when the save failed. |
| `create` | 400 | `BadRequestError` | `name` is missing or blank. The message is Alfred's generic bad request text, not a message about the name. |
| `create` | 401 | `AuthenticationError` | The API key has no workspace. |
| `update` | 400 | `BadRequestError` | The id does not exist, or the body is empty. The message is the generic bad request text. |
| `update` | 400 | `BadRequestError` | `errors` holds `Unable to update the tag.` when the change was not saved. |
| `update` | 401 | `AuthenticationError` | The type belongs to another workspace. |

A duplicate name answers 400, not 409, so there is no `ConflictError` here. The generic 400 text for a missing name or an unknown id does not say which field was wrong: check your input first.

## See also

- [files.md](files.md): change the document type of a file.
- [search.md](search.md): search within a document type.
- [data-points.md](data-points.md): values and data point definitions by type.
- [errors.md](errors.md): error classes.
