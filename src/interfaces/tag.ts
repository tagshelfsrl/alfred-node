import { Extensible } from "./common";

/** One document type as `GET api/tags` lists it. */
export interface TagListItem {
  /** Id of the document type. */
  id: string;
  /** Name of the document type. Empty when there is none. */
  name: string;
  /** Short name, unique within the workspace, set when the type is created and never changed. Empty when there is none. */
  slug: string;
  /** What the document type is for. Empty when there is none. */
  description: string;
}

/** Options that filter the list of document types without asking for paging. */
export interface GetTagsOptions {
  /** Keeps only types whose name or description contains this text, ignoring case. */
  query?: string;
  /** Also lists disabled types. Alfred leaves them out unless this is true. */
  include_disabled?: boolean;
  /** Not allowed here: asking for a page changes the shape of the answer, see {@link GetTagsPagedOptions}. */
  page?: undefined;
  /** Not allowed here: asking for a page changes the shape of the answer, see {@link GetTagsPagedOptions}. */
  page_size?: undefined;
}

/**
 * Options that ask for one page of document types. Give `page`, `page_size`
 * or both: Alfred pages the list as soon as either is present.
 */
export type GetTagsPagedOptions = Omit<GetTagsOptions, "page" | "page_size"> &
  (
    | {
        /** Page to read, counting from 1. Alfred reads page 1 when this is 0 or negative. */
        page: number;
        /** Types per page. Alfred uses 50 when this is missing, 0 or negative, and at most 200. */
        page_size?: number;
      }
    | {
        /** Page to read, counting from 1. Alfred reads page 1 when this is missing, 0 or negative. */
        page?: number;
        /** Types per page. Alfred uses 50 when this is 0 or negative, and at most 200. */
        page_size: number;
      }
  );

/** One page of document types, the answer of `GET api/tags` when a page was asked for. */
export interface TagPage {
  /** The types on this page. */
  result: TagListItem[];
  /** Number of types that match the filters, across all pages. */
  total: number;
  /** Page number Alfred used, counting from 1. */
  page: number;
  /** Types per page Alfred used. */
  page_size: number;
}

/** Kind of value a data point holds. */
export type TagDataPointDataType = Extensible<
  "decimal" | "string" | "date_time" | "boolean" | "integer"
>;

/** Shape of a data point's value. */
export type TagDataPointFieldType = Extensible<
  | "simple_value"
  | "multiple_values"
  | "line_items"
  | "captured_feature"
  | "structured_object"
>;

/** Where the value of a data point comes from. */
export type TagDataPointValueSource = Extensible<
  "none" | "system" | "data" | "user" | "visual"
>;

/**
 * A data point (a field Alfred extracts) of a document type. Without
 * `expand=datapoints` only `id`, `name` and `field_key` are sent, and hidden
 * data points are left out; with it, every field is sent and hidden data
 * points are included.
 */
export interface TagDataPoint {
  /** Id of the data point. */
  id: string;
  /** Name of the data point. */
  name: string;
  /** Key of the data point in extracted data. */
  field_key: string;
  /** Label shown to people reviewing a file. Empty when there is none. Only with `expand=datapoints`. */
  display_text?: string;
  /** Kind of value. Only with `expand=datapoints`. */
  data_type?: TagDataPointDataType;
  /** Shape of the value. Only with `expand=datapoints`. */
  field_type?: TagDataPointFieldType;
  /** Where the value comes from. Only with `expand=datapoints`. */
  value_source?: TagDataPointValueSource;
  /** Whether a file needs a value for this data point. Only with `expand=datapoints`. */
  required?: boolean;
  /** Whether people reviewing a file do not see it. Alfred still extracts it. Only with `expand=datapoints`. */
  hidden?: boolean;
  /** Whether reviewers cannot edit the value. Only with `expand=datapoints`. */
  read_only?: boolean;
}

/** What `expand` can ask for when reading one document type. */
export type TagExpansion = "datapoints" | "visual_extraction";

/** Options for reading one document type. */
export interface GetTagOptions {
  /**
   * Extra detail to include. `"datapoints"` sends every field of every data
   * point, hidden ones too. `"visual_extraction"` adds the type's visual
   * extraction settings. Several values are sent as a comma separated list.
   */
  expand?: TagExpansion | readonly TagExpansion[];
}

/** One document type as `GET api/tag/{id}` sends it. */
export interface Tag {
  /** Id of the document type. */
  id: string;
  /** Name of the document type. Empty when there is none. */
  name: string;
  /** Short name, unique within the workspace, set when the type is created and never changed. Empty when there is none. */
  slug: string;
  /** What the document type is for. Missing when there is none. */
  description?: string;
  /** Id of the workspace that owns the type. */
  company_id: string;
  /** The type's data points, ordered as people arrange them, then by name. */
  datapoints: TagDataPoint[];
  /**
   * The type's visual extraction settings, as stored. Sent only with
   * `expand=visual_extraction`, and `null` when the type has none. Free
   * form JSON that Alfred does not describe, so it is not typed here.
   */
  visual_extraction?: unknown;
}

/** What to send to create a document type. */
export interface CreateTagRequest {
  /** Name of the new type. Must not be blank and must not be used by another type of the workspace. */
  name: string;
  /** What the type is for. Alfred warns when it is missing or blank, because types without one classify poorly. */
  description?: string;
}

/** The answer to creating a document type. */
export interface CreateTagResult {
  /** Id of the new document type. */
  id: string;
  /** Notes about the new type, for example that no description was given. An empty list when there is nothing to say. */
  warnings?: string[];
}

/** What to change on a document type. Fields left out keep their value. */
export interface UpdateTagRequest {
  /** New description. Replaces the old one. */
  description?: string;
  /** `true` disables the type, `false` enables it again. */
  disabled?: boolean;
}

/** The answer to updating a document type. */
export interface UpdateTagResult {
  /** Id of the document type that was changed. */
  id: string;
}
