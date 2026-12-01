/** Fields that name the account (tenant) an event belongs to. */
export type CompanyInfo = {
  /** Id of the account (tenant) the event belongs to. */
  company_id: string;
  /**
   * Name of the account. Alfred leaves it out, or sends `null`, on some
   * events, depending on which Alfred process emitted them.
   */
  company_name?: string | null;
};

/** The creation and update dates of the job or file an event is about. */
export type Timestamps = {
  /** When the job or file was created, ISO 8601 UTC text (see the date rule in the real-time guide). */
  creation_date: string;
  /** When the job or file was last updated, ISO 8601 UTC text. */
  update_date: string;
};

/** Fields every event carries. */
export type EventProperties = {
  /**
   * When Alfred built the event, ISO 8601 UTC text, for example
   * `2026-11-24T17:25:31.1234567Z` (up to 7 fractional digits). On Alfred
   * before 1.131.0 it was never set and reads `0001-01-01T00:00:00Z`.
   */
  timestamp: string;
};

/** A field sent only when the job has one: the caller's correlation id. */
export type Correlation = {
  /** The correlation id the caller gave the job. Missing or `null` when it has none. */
  correlation_id?: string | null;
};
