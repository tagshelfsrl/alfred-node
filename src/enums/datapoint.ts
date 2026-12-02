/** Overall outcome of the validation of one value. */
export enum DataPointValidationStatus {
  Passed = "passed",
  Failed = "failed",
  Skipped = "skipped",
}

/** Severity of a validation rule, as the number Alfred stores. */
export enum DataPointValidationSeverity {
  Info = 0,
  Warning = 1,
  Error = 2,
}

/**
 * Severity of a validation rule as a word, as the summary of a validation
 * names the most serious failure.
 */
export enum DataPointValidationSeverityName {
  Info = "info",
  Warning = "warning",
  Error = "error",
}

/**
 * The kind of value a data point holds. These are .NET names, not
 * snake_case, in the answers of `getDefinitions()` and `getDefinition()`.
 * The same five kinds appear in snake_case on a document type: see
 * `TagDataPointFieldType`.
 */
export enum DataPointFieldType {
  SimpleValue = "SimpleValue",
  MultipleValues = "MultipleValues",
  LineItems = "LineItems",
  CapturedFeature = "CapturedFeature",
  StructuredObject = "StructuredObject",
}
