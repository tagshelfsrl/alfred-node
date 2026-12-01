import { Extensible } from "./common";

/**
 * Severity of a validation rule, as a number: `0` information, `1` warning,
 * `2` error.
 */
export type DataPointValidationSeverity = 0 | 1 | 2;

/** Overall outcome of the validation of one value. */
export type DataPointValidationStatus = Extensible<
  "passed" | "failed" | "skipped"
>;

/**
 * Outcome of one validator for one value, inside the `Results` list of a
 * {@link DataPointValidation}.
 *
 * Alfred hands this block over exactly as it stored it, so its keys are
 * PascalCase, unlike the rest of the row. A key with no value is left out.
 */
export interface DataPointValidatorResult {
  /** Id of the validator, as set in the data point's configuration. */
  ValidatorId: string;
  /** Kind of validator, such as `required`, `regex` or `custom`. */
  Type: string;
  /** `true` when the value satisfied the validator. Meaningful only when `Skipped` is `false`. */
  Passed: boolean;
  /** `true` when the validator did not run. That is neither a pass nor a failure. */
  Skipped: boolean;
  /** How serious a failure is: `0` information, `1` warning, `2` error. */
  Severity: DataPointValidationSeverity;
  /** `true` when a failure of this validator keeps the file from completing. */
  BlocksCompletion: boolean;
  /** Explanation from the validator. Left out when it has none. */
  Message?: string;
  /** Details that depend on the validator, such as expected and actual values. Its keys are the validator's own and reach you as sent. Left out when there are none. */
  Metadata?: Record<string, unknown>;
  /** How long this validator took to run, in milliseconds. */
  DurationMs: number;
  /** Name of the script that ran. Only for `custom` validators. */
  ScriptName?: string;
  /** Runtime of the script that ran. Only for `custom` validators. */
  Runtime?: string;
}

/** Counts over all validators that ran for one value. PascalCase, as stored. */
export interface DataPointValidationSummary {
  /** Number of validators in `Results`. */
  Total: number;
  /** Number that passed. */
  Passed: number;
  /** Number that failed. */
  Failed: number;
  /** Number that did not run. */
  Skipped: number;
  /** Most serious severity among the failed validators, in lower case. Left out when none failed. */
  HighestSeverityFailed?: "info" | "warning" | "error";
  /** `true` when at least one failed validator blocks completion. */
  HasBlockingFailures: boolean;
}

/**
 * The object form of the `validation` block of a value: the recorded run of
 * all validators of the data point. Keys are PascalCase, as stored.
 */
export interface DataPointValidation {
  /** Overall outcome of the run. */
  Status: DataPointValidationStatus;
  /** When the validators ran (ISO 8601, UTC). */
  ExecutedAt: string;
  /** How long the whole run took, in milliseconds. */
  DurationMs: number;
  /** One entry per validator, in the order they ran. */
  Results: DataPointValidatorResult[];
  /** Counts over `Results`. */
  Summary?: DataPointValidationSummary;
  /** Why the run was skipped, when Alfred says so. Alfred does not fill it in today, so expect it to be missing. */
  Reason?: string;
  /** `true` when the data point is set so that its value must pass validation. */
  MustPassValidation: boolean;
}

/**
 * One entry of the list form of the `validation` block of a value.
 *
 * Alfred stores this list as the extraction worker sent it. The worker is not
 * part of the API source, so the keys below are not confirmed there: they are
 * the ones the Python library documents. Every key is optional, and other
 * keys can occur. Keys are snake_case in this form.
 */
export interface DataPointValidatorOutcome {
  /** Id of the validator, as set in the data point's configuration. */
  validator_id?: string;
  /** Kind of validator, such as `required` or `regex`. */
  type?: string;
  /** `true` when the value satisfied the validator. */
  passed?: boolean;
  /** `true` when the validator did not run. */
  skipped?: boolean;
  /** Severity configured for the validator. A number or a word; not confirmed. */
  severity?: number | string;
  /** `true` when a failure of this validator keeps the file from completing. */
  blocks_completion?: boolean;
  /** Why the value failed, when it did. */
  message?: string | null;
  /** Details that depend on the validator. */
  metadata?: Record<string, unknown> | null;
  /** Any other key the worker sent. */
  [key: string]: unknown;
}

/**
 * One data point value of a file, as returned by
 * `client.dataPoints.getValues()`.
 */
export interface DataPointResult {
  /** Id of this value. */
  id: string;
  /** Id of the file's processing record that holds this value. */
  file_log_id: string;
  /** Id of the data point definition this value belongs to. */
  metadata_id: string;
  /** Display label of the data point. It can be renamed, so key integrations on `field_key`. Empty when the data point has no name. */
  metadata_name: string;
  /** Stable machine key of the data point, such as `invoice_number`. Empty when the data point has none. */
  field_key: string;
  /** The final value, after formatting rules. Empty when the data point was not found in the document. */
  value: string;
  /** How sure the extractor is of the value, from 0 to 1. `0` when the data point was not found. */
  classification_score: number;
  /** What the extractor read before formatting. Present only when formatting changed the value; when absent, `value` is the original. */
  extracted_value?: string;
  /** The value in the standard form of the data point's type. Left out when Alfred has none. */
  normalized_value?: string;
  /**
   * What the validators found for this value. Left out when validation did
   * not run (which is not the same as having passed).
   *
   * Three forms are possible. Tell them apart like this:
   * - an array: the list form, see {@link DataPointValidatorOutcome};
   * - a string: stored text that Alfred could not read as JSON;
   * - any other object: the object form, see {@link DataPointValidation}.
   */
  validation?: DataPointValidation | DataPointValidatorOutcome[] | string;
}

/** Clearer name for `DataPointResult`. */
export type DataPointValue = DataPointResult;

/**
 * The kind of value a data point holds. These are .NET names, not
 * snake_case, in the answers of `getDefinitions()` and `getDefinition()`.
 */
export type DataPointFieldType = Extensible<
  | "SimpleValue"
  | "MultipleValues"
  | "LineItems"
  | "CapturedFeature"
  | "StructuredObject"
>;

/**
 * The definition of one data point of a document type, as returned by
 * `client.dataPoints.getDefinitions()` and `getDefinition()`.
 */
export interface DataPointDefinition {
  /** Id of the data point. The same as `metadata_id` on a value. */
  id: string;
  /** Id of the document type the data point belongs to. */
  tag_id: string;
  /** Display name of the data point. It can be renamed. Empty when it has none. */
  name: string;
  /** Name of the document type. Sent by `getDefinitions()` only. */
  tag_name?: string;
  /** Stable machine key. Key integrations on this, not on `name`. Empty when the data point has none. */
  field_key: string;
  /** `true` when the data point holds personal data. */
  is_pii: boolean;
  /** Mask applied to personal data. Empty when there is none. */
  pii_mask: string;
  /** Kind of value the data point holds. */
  field_type: DataPointFieldType;
  /** Layout of a structured data point. Present only when it has one. Free-form JSON that Alfred parsed from its stored definition. */
  structured_schema?: Record<string, unknown>;
  /** Formatting rules. Present only when some are set. Free-form JSON as stored, usually a list; text when the stored rules are not valid JSON. */
  formatters?: unknown;
  /** Validation rules. Present only when some are set. Free-form JSON as stored, usually a list; text when the stored rules are not valid JSON. */
  validators?: unknown;
}

/**
 * One row of the report of a document type: the confirmed values of one file.
 *
 * It is a dictionary because the columns depend on the document type: which
 * columns come, and in which order, is the type's own report setting. A key
 * is left out when the file has no value for it. Two kinds of keys occur:
 *
 * - File columns, named below, when the type's report includes them. A type
 *   with no report setting gets all of them and no data points.
 * - One key per data point in the report: the data point's `name` converted
 *   to snake_case by Alfred (for example `invoice_number`), with its
 *   confirmed value as a string. Use `getDefinitions()` to learn the names.
 */
export interface DataPointReportRow {
  /** Id of the processing record the values come from. */
  file_log_id?: string;
  /** Id of the file. */
  file_id?: string;
  /** Id of the document type. */
  tag_id?: string;
  /** Id of the parent file, when the file is part of a split document. */
  parent_id?: string;
  /** Name of the document type. */
  tag_name?: string;
  /** User recorded on the processing record. */
  user_name?: string;
  /** Name of the stored file. */
  blob_name?: string;
  /** Address of the stored file. */
  blob_url?: string;
  /** Size of the file in bytes. */
  file_size?: number;
  /** Media type of the file, such as `application/pdf`. */
  content_type?: string;
  /** When the file was created (ISO 8601, UTC). */
  creation_date?: string;
  /** When the file was last updated (ISO 8601, UTC). */
  update_date?: string;
  /** A data point's confirmed value. */
  [column: string]: string | number | undefined;
}

/** Options of `client.dataPoints.getReport()`. */
export interface GetReportOptions {
  /** Page to read, starting at 1. When only `page_size` is given, the page is 1. */
  page?: number;
  /** Rows per page. When only `page` is given, the page size is 10. Alfred sets no maximum. */
  page_size?: number;
}
