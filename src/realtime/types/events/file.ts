import { CompanyInfo, Timestamps, EventProperties } from "./base";
import {
  AlfredEvent,
  FileEventClassificationStatus,
  FileStatus,
} from "../../../enums";
import { Extensible } from "../../../interfaces";

/** Fields every file event carries. */
type FileBase = EventProperties & CompanyInfo;

/** The job the file belongs to, when it belongs to one. */
type FileJob = {
  /** Id of the job the file belongs to. Missing or `null` when it has none. */
  job_id?: string | null;
};

/** The file's blob. */
type FileBlob = {
  /** Name of the file's blob in storage. */
  blob_name: string;
  /** URL of the file's blob in storage. */
  blob_url: string;
};

/** The file's name, with and without its extension. */
type FileNames = {
  /** The file's name, with its extension. */
  file_name: string;
  /** The file's name, without its extension. */
  file_name_without_extension: string;
};

/**
 * The file's document type (tag). Alfred leaves both fields out, or sends
 * `null`, while the file has none and depending on which Alfred process
 * emitted the event.
 */
type FileTag = {
  /** Id of the file's document type. */
  tag_id?: string | null;
  /** Name of the file's document type. */
  tag_name?: string | null;
};

// File events

/** A file was created. Alfred defines it but does not send it today. */
export type FileCreateEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_create`. */
    event_name: AlfredEvent.FileCreate;
    /** Id of the file. */
    file_id: string;
  };

/** A file's status changed. */
export type FileStatusUpdateEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileTag & {
    /** Always `alfred_event_file_status_update`. */
    event_name: AlfredEvent.FileStatusUpdate;
    /** Id of the file. */
    file_id: string;
    /** Whether a person, not the classifier, chose the document type. */
    manual_classification: boolean;
    /** The classifier's confidence, from 0 to 1. */
    classification_score: number;
    /** The state of the file's classification. */
    classification_status: Extensible<FileEventClassificationStatus>;
    /** The status the file moved to. */
    file_status: Extensible<FileStatus>;
  };

/** A file was moved to another folder. */
export type FileMoveEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_move`. */
    event_name: AlfredEvent.FileMove;
    /** Id of the file. */
    file_id: string;
    /** The folder the file left. */
    previous_file_directory: string;
    /** The folder the file entered. */
    new_file_directory: string;
  };

/** A file finished processing. */
export type FileDoneEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileTag & {
    /** Always `alfred_event_file_done`. */
    event_name: AlfredEvent.FileDone;
    /** Id of the file. */
    file_id: string;
    /** The status of the file. */
    file_status: Extensible<FileStatus>;
  };

/** A file linked to a job. This event carries no `creation_date` or `update_date`. */
export type FileAddToJobEvent = FileBase & {
  /** Always `alfred_event_file_added_to_job`. */
  event_name: AlfredEvent.FileAddToJob | AlfredEvent.FileAddedToJob;
  /** Id of the file. */
  file_id: string;
  /** Id of the job the file was linked to. */
  job_id: string;
};

/** A file linked to a job. */
export type FileAddedToJobEvent = FileAddToJobEvent;

/** A category (a classifier label) was added to a file. */
export type FileCategoryCreateEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_category_create`. */
    event_name: AlfredEvent.FileCategoryCreate;
    /** Id of the file's log entry the category belongs to. */
    file_log_id: string;
    /** The category's label. Missing or `null` when it has none. */
    description?: string | null;
    /** The classifier's confidence in the category, from 0 to 1. */
    confidence: number;
  };

/** A category (a classifier label) was removed from a file. */
export type FileCategoryDeleteEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_category_delete`. */
    event_name: AlfredEvent.FileCategoryDelete;
    /** Id of the file's log entry the category belonged to. */
    file_log_id: string;
    /** The category's label. Missing or `null` when it has none. */
    description?: string | null;
    /** The classifier's confidence in the category, from 0 to 1. */
    confidence: number;
  };

/**
 * A person changed a file's document type. This event carries no
 * `creation_date` or `update_date`. The "previous" and "proposed" ids are the
 * all-zero id (`00000000-0000-0000-0000-000000000000`) when there is none.
 */
export type FileChangeTagEvent = FileBase &
  FileJob & {
    /** Always `alfred_event_file_change_tag`. */
    event_name: AlfredEvent.FileChangeTag;
    /** Id of the file. */
    file_id: string;
    /** Id of the document type before the change; all zeros when there was none. */
    previous_tag_id: string;
    /** Name of the document type before the change. Missing or `null` when there was none. */
    previous_tag_name?: string | null;
    /** Id of the document type the classifier proposed; all zeros when it proposed none. */
    proposed_tag_id: string;
    /** The classifier's confidence, from 0 to 1. */
    classification_score: number;
    /** Id of the document type after the change. */
    new_tag_id: string;
    /** Name of the document type after the change. */
    new_tag_name: string;
  };

/** Extracted data was stored for a file. */
export type FileExtractedDataCreateEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_extracted_data_create`. */
    event_name: AlfredEvent.FileExtractedDataCreate;
    /** Id of the file's log entry the data belongs to. */
    file_log_id: string;
    /** The extracted content as text (often JSON). Missing or `null` when empty. */
    content?: string | null;
    /** Name of the extractor that produced it. Missing or `null` when unknown. */
    provider?: string | null;
  };

/** Extracted data was removed from a file. */
export type FileExtractedDataDeleteEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_extracted_data_delete`. */
    event_name: AlfredEvent.FileExtractedDataDelete;
    /** Id of the file's log entry the data belonged to. */
    file_log_id: string;
    /** The extracted content as text (often JSON). Missing or `null` when empty. */
    content?: string | null;
    /** Name of the extractor that produced it. Missing or `null` when unknown. */
    provider?: string | null;
  };

/** A file failed. */
export type FileFailedEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileTag & {
    /** Always `alfred_event_file_failed`. */
    event_name: AlfredEvent.FileFailed;
    /** Id of the file. */
    file_id: string;
    /** The classifier's confidence, from 0 to 1. */
    classification_score: number;
    /** The state of the file's classification. */
    classification_status: Extensible<FileEventClassificationStatus>;
    /** The failed status of the file. */
    file_status: Extensible<FileStatus>;
    /** The errors recorded on the file. Missing or `null` when it has no log. */
    error_messages?: string[] | null;
  };

/** A file was moved to Pending. */
export type FileMoveToPendingEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_move_to_pending`. */
    event_name: AlfredEvent.FileMoveToPending;
    /** Id of the file. */
    file_id: string;
  };

/** A file was moved to the recycle bin. */
export type FileMoveToRecycleBinEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_move_to_recycle_bin`. */
    event_name: AlfredEvent.FileMoveToRecycleBin;
    /** Id of the file. */
    file_id: string;
  };

/** A file was moved to Decomposed. */
export type FileMoveToDecomposedEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_move_to_decomposed`. */
    event_name: AlfredEvent.FileMoveToDecomposed;
    /** Id of the file. */
    file_id: string;
  };

/** A file was split into its documents. This event carries no `job_id`. */
export type FileDecomposedEvent = FileBase &
  Timestamps &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_decomposed`. */
    event_name: AlfredEvent.FileDecomposed;
    /** Id of the file. */
    file_id: string;
  };

/** A property (a data point value) was added to a file. */
export type FilePropertyCreateEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_property_create`. */
    event_name: AlfredEvent.FilePropertyCreate;
    /** Id of the file's log entry the property belongs to. */
    file_log_id: string;
    /** The property's name. */
    name: string;
    /** The property's value. Missing or `null` when it has none. */
    value?: string | null;
  };

/** A property (a data point value) was removed from a file. */
export type FilePropertyDeleteEvent = FileBase &
  Timestamps &
  FileJob & {
    /** Always `alfred_event_file_property_delete`. */
    event_name: AlfredEvent.FilePropertyDelete;
    /** Id of the file's log entry the property belonged to. */
    file_log_id: string;
    /** The property's name. */
    name: string;
    /** The property's value. Missing or `null` when it had none. */
    value?: string | null;
  };

/**
 * A document type removed from a file. Alfred before 1.131.0 sends it with the
 * `event_name` `alfred_event_file_change_tag`; from 1.131.0 it is
 * `alfred_event_file_remove_tag`. The SDK delivers both to subscribers of
 * {@link AlfredEvent.FileRemoveTag} and leaves `event_name` as sent. This
 * event carries no `creation_date` or `update_date`.
 */
export type FileRemoveTagEvent = FileBase &
  FileJob & {
    /** The name Alfred used: the new one, or the one before 1.131.0. */
    event_name: AlfredEvent.FileRemoveTag | AlfredEvent.FileChangeTag;
    /** Id of the file. */
    file_id: string;
    /** Id of the document type that was removed. */
    tag_being_removed_id: string;
    /** Name of the document type that was removed. */
    tag_being_removed_name: string;
    /** The classifier's confidence, from 0 to 1. */
    classification_score: number;
  };

/** A file was updated. Alfred defines it but does not send it today. */
export type FileUpdateEvent = FileBase &
  Timestamps &
  FileJob &
  FileBlob &
  FileNames & {
    /** Always `alfred_event_file_update`. */
    event_name: AlfredEvent.FileUpdate;
    /** Id of the file. */
    file_id: string;
    /** Id of the file's log entry. */
    file_log_id: string;
  };

/** Any event of the `file_event` stream. */
export type FileEventType =
  | FileCreateEvent
  | FileStatusUpdateEvent
  | FileMoveEvent
  | FileDoneEvent
  | FileUpdateEvent
  | FileRemoveTagEvent
  | FilePropertyDeleteEvent
  | FilePropertyCreateEvent
  | FileMoveToRecycleBinEvent
  | FileMoveToPendingEvent
  | FileMoveToDecomposedEvent
  | FileDecomposedEvent
  | FileFailedEvent
  | FileExtractedDataDeleteEvent
  | FileExtractedDataCreateEvent
  | FileChangeTagEvent
  | FileCategoryDeleteEvent
  | FileAddToJobEvent
  | FileCategoryCreateEvent;

/** Any event of the `file_event` stream. */
export type FileEvent = FileEventType;
