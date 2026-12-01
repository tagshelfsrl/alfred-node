/** Options of `search.basic`. */
export interface BasicSearchOptions {
  /**
   * Text to find in the values of the documents' data points. Matched without regard to case.
   * Alfred answers an empty page when it is blank.
   */
  query: string;
  /** Id of the document type to search in. Wins over `tag_name` when both are given. */
  tag_id?: string;
  /** Name of the document type to search in, matched without regard to case. */
  tag_name?: string;
  /** Page to read, counting from 1. Alfred uses 1 when it is left out. */
  page?: number;
  /** Results per page. Alfred uses 50 and recommends at most 100, but does not enforce it. */
  page_size?: number;
  /** Match the characters of `query` in order but not necessarily next to each other. Alfred uses false. */
  fuzzy?: boolean;
}

/** Options of `search.universal`. */
export interface UniversalSearchOptions {
  /**
   * Text to find in the values of the documents' data points. Matched without regard to case.
   * Alfred answers an empty page when it is blank.
   */
  query: string;
  /** Page to read, counting from 1. Alfred uses 1 when it is left out. */
  page?: number;
  /** Results per page. Alfred uses 50 and recommends at most 100, but does not enforce it. */
  page_size?: number;
  /** Match the characters of `query` in order but not necessarily next to each other. Alfred uses false. */
  fuzzy?: boolean;
}

/** One data point of a document found by a search. */
export interface SearchDataPoint {
  /** Name of the data point, as defined for the document type. Empty when the document stores none. */
  name: string;
  /**
   * The stored value in its own JSON type (text, number, true or false, a list or an object).
   * Left out when the document stores no value. It has no fixed type because each data point
   * defines its own.
   */
  value?: unknown;
  /** The value written as text. Empty when the document stores none. */
  value_as_string: string;
  /** Kind of the value, as stored with the document (for example `string`). Empty when not stored. */
  data_type: string;
}

/** One document found by a search. */
export interface SearchResult {
  /** Id of the file. Empty when the document stores none. */
  file_id: string;
  /** Id of the job the file came in with. Empty when the document stores none. */
  job_id: string;
  /** Channel the job came through. Empty when the document stores none. */
  channel: string;
  /** Who submitted the job. Empty when the document stores none. */
  user_name: string;
  /** Length of the file's text, as stored with the document. */
  length: number;
  /** Name of the document type. Empty when the document stores none. */
  tag_name: string;
  /** Score of the classification, as stored with the document. */
  tag_score: number;
  /** What assigned the document type, as stored with the document. Empty when not stored. */
  tag_source: string;
  /** Classifier that assigned the document type. Empty when not stored. */
  classifier: string;
  /** When the document was created (ISO 8601, UTC). */
  creation_date: string;
  /** When the document last changed (ISO 8601, UTC). */
  update_date: string;
  /** Id of the document type. */
  tag_id: string;
  /** The document's data points. A name appears once for each data point the document holds. */
  data_points: SearchDataPoint[];
}

/** The answer of `GET api/search/basic` and `GET api/search/universal`. */
export interface SearchResults {
  /** The documents of the requested page. */
  result: SearchResult[];
  /** How many documents matched in all, before paging. */
  total: number;
  /** True when this page has no documents or nothing matched. */
  is_empty: boolean;
}
