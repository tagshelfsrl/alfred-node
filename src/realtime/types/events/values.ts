import { Extensible, FileStatus, JobStage } from "../../../interfaces";

/**
 * A stage of a job, as Alfred names it in an event (`JobStage` in the API,
 * written in snake_case). Note the single "l" in `canceled`.
 */
export type JobEventStage = JobStage;

/** The state of a file's classification, as Alfred names it in an event. */
export type FileEventClassificationStatus = Extensible<
  "waiting" | "classified" | "no_tag" | "failed"
>;

/** The processing status of a file, as Alfred names it in an event. */
export type FileEventStatus = FileStatus;
