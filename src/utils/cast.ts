// Fields of an event that hold a date. Alfred sends them as ISO 8601 text.
export const DATE_FIELDS = [
  "creation_date",
  "update_date",
  "timestamp",
  "attempt_started_at",
];

// A date and time with no timezone designator: `YYYY-MM-DDTHH:mm`, optional
// seconds and fraction, and nothing after.
const WITHOUT_DESIGNATOR =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;

/**
 * Makes the dates of an event unambiguous, in place. Some Alfred processes
 * send a date and time with no timezone designator (`2026-11-26T16:34:41.94`).
 * It is UTC, but JavaScript would read it as local time. For every field named
 * in `fields`, at any depth, such a string gets `Z` appended. Every other
 * value is left exactly as it arrived: strings that end in `Z` or an offset,
 * `null`, missing fields and values that are not strings.
 * @param value - The event, or any value that may contain objects and arrays.
 * @param fields - The names of the fields that hold dates.
 */
export const markDatesAsUtc = (
  value: unknown,
  fields: string[] = DATE_FIELDS
): void => {
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const item = record[key];
    if (
      fields.includes(key) &&
      typeof item === "string" &&
      WITHOUT_DESIGNATOR.test(item)
    ) {
      record[key] = `${item}Z`;
    } else {
      markDatesAsUtc(item, fields);
    }
  }
};
