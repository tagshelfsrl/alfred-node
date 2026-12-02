# Data points

A data point is a piece of information Alfred extracts from a document, such as an invoice total or a customer name. The data points a file gets depend on its document type. The API calls a document type a "tag" and, in some names, a data point "metadata" (`metadata_id`).

Use this page to read the values of one file, to read the confirmed values of every file of a document type, and to read the definitions of a document type's data points.

## Setup

```ts
import { AlfredClient, Configuration, Environment } from "@tagshelf/alfred";

const client = new AlfredClient(Configuration.v1(Environment.Production), {
  apiKey: process.env.ALFRED_API_KEY,
});
```

## Which method to use

| You want | Method |
| --- | --- |
| The values of one file, with confidence and validation | [`getValues`](#getvalues) |
| The confirmed values of every file of a document type, in one answer | [`getValuesByTag`](#getvaluesbytag) |
| The same, one page at a time | [`getReport`](#getreport) |
| What a document type's data points are: key, kind, rules | [`getDefinitions`](#getdefinitions) and [`getDefinition`](#getdefinition) |

`getValues` reads one file and gives each value with its confidence and validation. `getValuesByTag` and `getReport` read only confirmed values, one row per file, with no confidence and no validation.

Every method returns the answer exactly as Alfred sends it. The SDK does not rename keys or convert values.

## getValues

`client.dataPoints.getValues(fileId)` reads the values of one file.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `fileId` | `string` | Id of the file: the id a [file upload](files.md) returns, or the id of a file of a [job](jobs.md). |

It returns an array with one row (`DataPointResult`) per data point of the file's document type.

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | Id of this value. |
| `file_log_id` | string | yes | Id of the file's processing record that holds the value. |
| `metadata_id` | string | yes | Id of the data point definition. It is the id that [`getDefinition`](#getdefinition) takes. |
| `metadata_name` | string | yes | Display name of the data point. It can be renamed. Empty when there is none. |
| `field_key` | string | yes | Stable machine key of the data point. Empty when there is none. Key your code on this. |
| `value` | string | yes | The final value, after formatting. Empty when the data point was not found in the document. |
| `classification_score` | number | yes | How sure the extractor is of the value, from 0 to 1. |
| `extracted_value` | string | no | What the extractor read before formatting. See [Formatting and normalized value](#formatting-and-normalized-value). |
| `normalized_value` | string | no | The value in the standard form of the data point's type. |
| `validation` | object, array or string | no | What the validators found. See [Validation](#validation). |

Values are strings, whatever the kind of data point.

```ts
const values = await client.dataPoints.getValues(
  "559167cb-4c76-4e28-bf15-34cbf614119c"
);

const byKey = new Map(values.map((v) => [v.field_key, v.value]));
console.log(byKey.get("total"));
```

### Found and not found

A row is returned for every data point of the document type, including those Alfred did not find in the document. A data point that was not found has an empty `value`. Test for that first: `value === ""` means "not found", and a low score on a value that is not there says nothing about the document.

### Confidence

`classification_score` is the extractor's confidence in this one value. The name is historical: it is not the score of the file's classification, which is a field of [`files.get`](files.md). The API sends the number as it is; deciding what counts as too low is up to you.

```ts
const REVIEW_BELOW = 0.8; // your own threshold

const missing = values.filter((v) => v.value === "").map((v) => v.field_key);
const toReview = values
  .filter((v) => v.value !== "" && v.classification_score < REVIEW_BELOW)
  .map((v) => v.field_key);
```

### Formatting and normalized value

A data point can have formatters, rules that rewrite what the extractor read.

- `value` is the result after the formatters ran. Use this field.
- `extracted_value` is present only when a formatter changed the value, and then holds what the extractor read. When it is absent, `value` is what the extractor read.
- `normalized_value` is the value in the standard form of the data point's type. Alfred leaves it out when it has none, so check that it exists before you read it.

### Validation

A data point can have validators, rules that check the value, such as a required value, a pattern, a check digit, or a script of your own. `validation` reports what they found for this value.

`validation` is absent when validation did not run. That is not the same as passing: a value that passed has a `validation` block that says so.

Alfred returns the block as it stored it. The keys of the block are not snake_case like the rest of the row. Three forms can arrive. Tell them apart in this order:

1. An array: the list form.
2. A string: stored text that Alfred could not read as JSON.
3. Any other object: the object form.

#### Object form

Keys are PascalCase. A key with no value is left out.

| Key | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `Status` | `DataPointValidationStatus`: `"passed"`, `"failed"` or `"skipped"` | yes | Overall outcome of the run. |
| `ExecutedAt` | string | yes | When the validators ran (ISO 8601, UTC). |
| `DurationMs` | number | yes | How long the whole run took, in milliseconds. |
| `Results` | array | yes | One entry per validator, in the order they ran. |
| `Summary` | object | no | Counts over `Results`. |
| `Reason` | string | no | Why the run was skipped, when Alfred says so. Alfred does not fill it in today, so expect it to be missing. |
| `MustPassValidation` | boolean | yes | Whether the data point is set so that its value must pass validation. |

Each entry of `Results`:

| Key | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `ValidatorId` | string | yes | Id of the validator in the data point's configuration. |
| `Type` | string | yes | Kind of validator, such as `required`, `regex` or `custom`. |
| `Passed` | boolean | yes | Whether the value passed. Meaningful only when `Skipped` is `false`. |
| `Skipped` | boolean | yes | `true` when the validator did not run. That is neither a pass nor a failure. |
| `Severity` | `DataPointValidationSeverity` (number) | yes | `0` information, `1` warning, `2` error. |
| `BlocksCompletion` | boolean | yes | Whether a failure of this validator keeps the file from completing. |
| `Message` | string | no | Explanation from the validator. |
| `Metadata` | object | no | Details that depend on the validator. Its keys are the validator's own and are never renamed. |
| `DurationMs` | number | yes | How long this validator took, in milliseconds. |
| `ScriptName`, `Runtime` | string | no | For `custom` validators: the script that ran and its runtime. |

`Summary` has `Total`, `Passed`, `Failed`, `Skipped` and `HasBlockingFailures`, always present, and `HighestSeverityFailed` (a `DataPointValidationSeverityName`: `"info"`, `"warning"` or `"error"`, in lower case), left out when nothing failed.

Compare with the enums (`DataPointValidationStatus.Failed` is `failed`, `DataPointValidationSeverity.Error` is `2`, `DataPointValidationSeverityName.Error` is `error`); every member is listed in [enums.md](enums.md).

```ts
import { DataPointValidationSeverity, DataPointValidationStatus } from "@tagshelf/alfred";
import type { DataPointValidation } from "@tagshelf/alfred";

// True when the value failed a validator whose severity is "error".
function failedWithAnError(run: DataPointValidation): boolean {
  return (
    run.Status === DataPointValidationStatus.Failed &&
    run.Results.some(
      (result) => !result.Skipped && !result.Passed && result.Severity === DataPointValidationSeverity.Error
    )
  );
}
```

#### List form

When a file is processed by the extraction worker, Alfred stores the worker's list of results as it received it, and `validation` is that list. The API code does not define this shape, because the worker is outside it. The SDK types the keys the Python library documents (`validator_id`, `type`, `passed`, `skipped`, `severity`, `blocks_completion`, `message`, `metadata`), all optional, and allows other keys. These keys have not been confirmed against the API source. There is no overall status in this form: read each entry.

#### Reading either form

```ts
import {
  DataPointResult,
  DataPointValidation,
  DataPointValidatorOutcome,
} from "@tagshelf/alfred";

/** The kinds of the validators that failed for one value, in either form. */
function failedValidators(row: DataPointResult): string[] {
  const validation = row.validation;
  if (Array.isArray(validation)) {
    return validation
      .filter((r: DataPointValidatorOutcome) => !r.skipped && r.passed === false)
      .map((r) => r.type ?? "unknown");
  }
  if (validation === undefined || typeof validation === "string") return [];
  const run: DataPointValidation = validation;
  return run.Results.filter((r) => !r.Skipped && !r.Passed).map((r) => r.Type);
}

for (const row of values) {
  for (const type of failedValidators(row)) {
    console.log(row.field_key, "failed", type);
  }
}
```

Worked example. This row has an object-form block in which one validator failed and blocks the file:

```json
{
  "id": "6c1e2d63-4b5f-4b72-8e1f-1d8f1b0e22bb",
  "file_log_id": "559167cb-4c76-4e28-bf15-34cbf614119c",
  "metadata_id": "9d2a7f1e-8b3c-4c9f-a1b5-3a7e4d0f6b21",
  "metadata_name": "Tax ID",
  "field_key": "tax_id",
  "value": "402-1912052-0",
  "classification_score": 0.88,
  "extracted_value": "402 1912052 0",
  "normalized_value": "402-1912052-0",
  "validation": {
    "Status": "failed",
    "ExecutedAt": "2026-08-11T17:20:22.9238048Z",
    "DurationMs": 14,
    "Results": [
      {
        "ValidatorId": "v_2yy94x",
        "Type": "required",
        "Passed": true,
        "Skipped": false,
        "Severity": 1,
        "BlocksCompletion": false,
        "DurationMs": 0
      },
      {
        "ValidatorId": "v_9k1q0d",
        "Type": "checksum",
        "Passed": false,
        "Skipped": false,
        "Severity": 2,
        "BlocksCompletion": true,
        "Message": "The check digit does not match.",
        "Metadata": { "expected": "1", "actual": "0" },
        "DurationMs": 2
      }
    ],
    "Summary": {
      "Total": 2,
      "Passed": 1,
      "Failed": 1,
      "Skipped": 0,
      "HighestSeverityFailed": "error",
      "HasBlockingFailures": true
    },
    "MustPassValidation": true
  }
}
```

To read it: `Status` is `failed`. In `Results`, find the entries with `Passed: false` and `Skipped: false`: here `checksum`. Its `Severity` is `2` (error) and `BlocksCompletion` is `true`, so a failure of this validator keeps the file from completing. `Message` says why, and `Metadata` carries what the validator compared. The `required` validator passed.

**Changed in version 2.** Version 1 converted every key to camelCase, so the block arrived as `status`, `results`, `validatorId`, `blocksCompletion` and so on. Version 2 does not convert, so the object form is read as `Status`, `Results`, `ValidatorId`, `BlocksCompletion`. Version 1 also lowercased only the first letter of keys inside `Metadata`, which turned a key such as `URL` into `uRL`. Those keys now arrive as the validator wrote them.

### When to call it, and what can go wrong

Call `getValues` after the file has finished processing. Alfred answers 404 while the file is still being classified or processed.

| Error | When |
| --- | --- |
| `Error` (no request sent) | `fileId` is blank, `.` or `..`. |
| `NotFoundError` (404) | The file does not exist; it is still waiting to be classified, has no document type, is canceled or failed, or has not finished; or its document type has no data points to extract (the body says so). Treat it as "no values for this file". |
| `AuthenticationError` (401) | The file belongs to another workspace, or a signed-in user is not allowed to use the file's document type. |

See [errors](errors.md) for how these errors look.

**Changed in version 2.** Every field name is the name Alfred sends: `file_log_id`, `metadata_id`, `metadata_name`, `field_key`, `classification_score`, `extracted_value`, `normalized_value` (version 1: `fileLogId`, `metadataId`, `metadataName`, `fieldKey`, `classificationScore`, `extractedValue`, `normalizedValue`).

## getValuesByTag

`client.dataPoints.getValuesByTag(tagId)` reads the confirmed values of every file of one document type, in one answer. There is no paging and no filter, so the answer grows with the number of files. For a large document type use [`getReport`](#getreport).

| Parameter | Type | Meaning |
| --- | --- | --- |
| `tagId` | `string` | Id of the document type. |

It returns an array of rows, one per file version, as described under [Report rows](#report-rows). Only confirmed values of files that no newer version replaced are included.

```ts
const rows = await client.dataPoints.getValuesByTag(
  "0e0b6c27-9f5d-4a39-a3b3-7a9d5f9c2f11"
);
for (const row of rows) console.log(row.file_id, row.invoice_number);
```

| Error | When |
| --- | --- |
| `BadRequestError` (400) | The document type does not exist. |
| `AuthenticationError` (401) | The caller may not see the document type. |

## getReport

`client.dataPoints.getReport(tagId, options?)` reads the same rows as `getValuesByTag`, one page at a time.

| Parameter | Type | Default | Meaning |
| --- | --- | --- | --- |
| `tagId` | `string` | required | Id of the document type. |
| `options.page` | `number` | 1 when `page_size` is given | Page to read, starting at 1. |
| `options.page_size` | `number` | 10 when `page` is given | Rows per page. Alfred sets no maximum. |

With neither option, every row comes back, as with `getValuesByTag`. The answer is a bare array, even when paged: it carries no total and no page count. Read pages until one comes back with fewer rows than `page_size`. A page counts file versions, not cells.

```ts
import { DataPointReportRow } from "@tagshelf/alfred";

const pageSize = 100;
const all: DataPointReportRow[] = [];
for (let page = 1; ; page++) {
  const rows = await client.dataPoints.getReport(
    "0e0b6c27-9f5d-4a39-a3b3-7a9d5f9c2f11",
    { page, page_size: pageSize }
  );
  all.push(...rows);
  if (rows.length < pageSize) break;
}
```

| Error | When |
| --- | --- |
| `AuthenticationError` (401) | The document type does not exist, belongs to another workspace, or the caller has no workspace. |

`getReport` reports an unknown document type as 401, where `getValuesByTag` reports 400.

### Report rows

A row (`DataPointReportRow`) is a dictionary. Which columns it has, and in which order, is the document type's own report setting, so two document types give different rows. A key is left out when the file has no value for it.

- File columns, when the report includes them: `file_log_id`, `file_id`, `tag_id`, `parent_id`, `tag_name`, `user_name`, `blob_name`, `blob_url`, `file_size` (bytes, a number), `content_type`, `creation_date` and `update_date` (ISO 8601, UTC). A document type with no report setting gets all of these and no data point columns.
- One key per data point in the report. The key is the data point's `name` converted to snake_case by Alfred (`Invoice Number` is expected to arrive as `invoice_number`). The conversion was not run against the API for names with spaces or punctuation, so compare a real row with the names from [`getDefinitions`](#getdefinitions) before you rely on such a name. The value is the confirmed value, a string.

These keys are not the `field_key` of the data point.

## getDefinitions

`client.dataPoints.getDefinitions(tagId)` reads what each data point of a document type is.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `tagId` | `string` | Id of the document type. |

It returns an array of `DataPointDefinition`, one per data point.

| Field | Type | Always present | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | Id of the data point. The `metadata_id` of its values. |
| `tag_id` | string | yes | Id of the document type. |
| `name` | string | yes | Display name. It can be renamed. Empty when there is none. |
| `tag_name` | string | no | Name of the document type. Sent by `getDefinitions` only. |
| `field_key` | string | yes | Stable machine key. Empty when there is none. |
| `is_pii` | boolean | yes | Whether the data point holds personal data. |
| `pii_mask` | string | yes | Mask applied to personal data. Empty when there is none. |
| `field_type` | `DataPointFieldType` | yes | `SimpleValue`, `MultipleValues`, `LineItems`, `CapturedFeature` or `StructuredObject`. |
| `structured_schema` | object | no | Layout of a structured data point, when it has one. |
| `formatters` | unknown | no | Formatting rules, when some are set. |
| `validators` | unknown | no | Validation rules, when some are set. |

`field_type` is sent as the .NET name, for example `SimpleValue` (`DataPointFieldType.SimpleValue`), not in snake_case. Another route of the API writes such values as `simple_value`; this route does not. `formatters` and `validators` are the rules as stored, usually a list of objects. Their inner shape depends on the rule and is not typed. When the stored rules are not valid JSON, Alfred sends the stored text as a string, so check the type before you read them.

```ts
import { DataPointFieldType } from "@tagshelf/alfred";

const definitions = await client.dataPoints.getDefinitions(
  "0e0b6c27-9f5d-4a39-a3b3-7a9d5f9c2f11"
);
for (const d of definitions) {
  console.log(d.field_key, d.field_type, d.is_pii ? "personal data" : "");
}
const lineItems = definitions.filter((d) => d.field_type === DataPointFieldType.LineItems);
```

| Error | When |
| --- | --- |
| `NotFoundError` (404) | The document type does not exist or the caller may not see it. |

## getDefinition

`client.dataPoints.getDefinition(dataPointId)` reads one data point's definition. The answer has the same fields as above, without `tag_name`.

| Parameter | Type | Meaning |
| --- | --- | --- |
| `dataPointId` | `string` | Id of the data point, for example the `metadata_id` of a value. |

```ts
const definition = await client.dataPoints.getDefinition(values[0].metadata_id);
console.log(definition.field_key, definition.validators);
```

| Error | When |
| --- | --- |
| `NotFoundError` (404) | The data point does not exist, or its document type is not visible to the caller. |

## Ids

Every method refuses a blank id, `.` and `..` before sending anything, with `<name> is required.` or `<name> is not a valid id.`, and encodes the id as one path segment.

## See also

- [Files](files.md): file details, including the document type and status
- [Jobs](jobs.md): find a job's files
- [Real-time events](realtime.md): be told when a file is done
- [Errors](errors.md)
