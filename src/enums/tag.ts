/** Kind of value a data point of a document type holds. */
export enum TagDataPointDataType {
  Decimal = "decimal",
  String = "string",
  DateTime = "date_time",
  Boolean = "boolean",
  Integer = "integer",
}

/** Shape of the value of a data point of a document type. */
export enum TagDataPointFieldType {
  SimpleValue = "simple_value",
  MultipleValues = "multiple_values",
  LineItems = "line_items",
  CapturedFeature = "captured_feature",
  StructuredObject = "structured_object",
}

/** Where the value of a data point comes from. */
export enum TagDataPointValueSource {
  None = "none",
  System = "system",
  Data = "data",
  User = "user",
  Visual = "visual",
}

/** What `expand` can ask for when reading one document type. */
export enum TagExpansion {
  DataPoints = "datapoints",
  VisualExtraction = "visual_extraction",
}
