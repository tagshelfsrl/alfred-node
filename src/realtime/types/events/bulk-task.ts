import { CompanyInfo, EventProperties } from "./base";
import { AlfredEvent } from "../../../enums";
import { Extensible } from "../../../interfaces";

/**
 * An event of the `bulk_task_event` stream. Alfred sends nothing on this
 * stream today, and no field is defined for it, so it is typed loosely: read
 * the fields you need and check that they are present.
 */
export type BulkTaskEvent = EventProperties &
  CompanyInfo & {
    /** The name of the event, for example `alfred_event_bulk_task_start` (`AlfredEvent.BulkTaskStart`). */
    event_name: Extensible<AlfredEvent>;
    /** When the bulk task was created, ISO 8601 UTC text, if sent. */
    creation_date?: string;
    /** When the bulk task was last updated, ISO 8601 UTC text, if sent. */
    update_date?: string;
    // Free-form: no field of these events is defined by Alfred.
    [key: string]: any;
  };
