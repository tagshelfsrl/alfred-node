import { Choice, Extensible } from "./common";
import {
  ClassificationFailureCode,
  ClassificationInputKind,
  ClassificationInputMode,
  ClassificationStatus,
} from "../enums";

export type { ClassificationStatus } from "../enums";

/**
 * One class the text or file can be classified as. Criteria are supplied with
 * each request, so no document types need to exist in the workspace.
 */
export interface ClassificationCriterion {
  /** Name of the class. Required, at most 350 characters, unique ignoring case. */
  name: string;
  /** What documents of this class look like. Required, at most 1,000 characters. */
  description: string;
  /**
   * Minimum score, from 0 to 1, for this class to count as a match. Optional.
   * Defaults to 0, which always picks the best class.
   */
  threshold?: number;
}

/** Options to classify a text. */
export interface CreateClassification {
  /** The classes to choose from. Between 2 and 50 criteria. */
  tags: ClassificationCriterion[];
  /** The text to classify. Required, at most 200,000 characters; only the first 32,000 are classified. */
  text: string;
  /** Name for the stored text, at most 250 characters. ".txt" is added when missing. */
  file_name?: string;
  /** Reference of your own, at most 512 characters. Stored and echoed back. */
  correlation_id?: string;
}

/** The file to classify, as handed to the SDK. */
export interface ClassificationFileInput {
  /** The content of the file: at most 20 MB. */
  buffer: Buffer;
  /**
   * Name sent with the file. The API decides the file type from its
   * extension, so it must end in a supported one (.pdf, .png, .jpg, .jpeg,
   * .webp, .tif, .tiff, .gif or .txt).
   */
  original_name: string;
  /** Content type sent with the file, for example `application/pdf`. Optional. */
  mimetype?: string;
}

/** Options to classify a file. */
export interface CreateClassificationFromFile {
  /**
   * The file to classify: PDF, PNG, JPEG, WebP, TIFF, GIF or UTF-8 text.
   * Only the first 10 pages are used.
   */
  file: ClassificationFileInput;
  /** The classes to choose from. Between 2 and 50 criteria. Sent as JSON in the `tags` field. */
  tags: ClassificationCriterion[];
  /** Reference of your own, at most 512 characters. Stored and echoed back. */
  correlation_id?: string;
}

/** A class and the score the classifier gave it. */
export interface ClassificationPrediction {
  /** Name of the class, spelled as in the request. */
  class: string;
  /** How well the class fits, from 0 to 1. */
  score: number;
}

/** The outcome of a completed classification. */
export interface ClassificationResult {
  /** Name of the class picked, spelled as in the request. Empty when no class matched (see `reason`). */
  class: string;
  /** Score of the class picked, from 0 to 1. */
  score: number;
  /** True when the score is under the threshold of the class picked (or no class matched). */
  below_threshold: boolean;
  /** Every class with its score as the classifier gave it, best first. Empty when no call was made. */
  predictions: ClassificationPrediction[];
  /** Name of the model that decided. Empty when unknown. */
  model: string;
  /** The classifier's explanation. Left out when there is none. */
  reasoning?: string;
  /**
   * The raw label the classifier answered when it matched none of the
   * classes, as text. Left out when there is none.
   */
  answered?: string;
  /**
   * Why no class was picked, such as `no_match`, `no_text` or
   * `no_candidates`. Open text of at most 64 characters: the classifier
   * can report other reasons. Left out when a class was picked.
   */
  reason?: string;
}

/** Why a classification request failed. */
export interface ClassificationFailure {
  /**
   * `classification_failed` when the classifier failed, its answer could not
   * be applied or the request never reached it; `canceled` when the job was
   * cancelled or expired first; `failed` for any other failure.
   */
  code: Extensible<ClassificationFailureCode>;
  /** What went wrong, in words. */
  message: string;
}

/** How a file was read. Only present on file requests, once the read is recorded. */
export interface ClassificationInput {
  /** Always `file`. */
  kind: Choice<ClassificationInputKind>;
  /** Size of the file in bytes. */
  bytes: number;
  /** Pages (or image frames) in the file. */
  pages: number;
  /** Pages that were classified, at most 10. */
  classified_pages: number;
  /** True when pages beyond the limit were dropped. */
  pages_truncated: boolean;
  /** True when the text was cut to the classifier's limit of 32,000 characters. */
  text_truncated: boolean;
  /** `native_text` when the file's own text was used, `ocr_text` when OCR was needed. */
  mode: Extensible<ClassificationInputMode>;
  /** Pages read with OCR. Left out by older workers. */
  ocr_pages?: number;
  /** Pages read from the file's own text. Left out by older workers. */
  native_pages?: number;
  /** OCR provider (`google`, `aws` or `doctr`). Absent when OCR did not run. */
  ocr_provider?: string;
}

/** The fields every classification answer has. */
export interface ClassificationBase {
  /** Id of the request. It is also the id of the job created for it. */
  id: string;
  /** Id of the file created for the request, the job's only file. */
  file_id: string;
  /** When the request was created (ISO 8601 UTC). */
  created_at: string;
  /** Your `correlation_id`, or an empty string when none was given. */
  correlation_id: string;
  /** True when the text was longer than the 32,000 characters that are classified. */
  text_truncated: boolean;
  /** How the file was read. Only on file requests, once the read is recorded. */
  input?: ClassificationInput;
}

/** A request waiting for its answer. Keep polling. This is also what `create` returns. */
export interface QueuedClassification extends ClassificationBase {
  /** `queued`. */
  status: Choice<typeof ClassificationStatus.Queued>;
}

/** A request that has its answer. */
export interface CompletedClassification extends ClassificationBase {
  /** `completed`. */
  status: Choice<typeof ClassificationStatus.Completed>;
  /** When the request finished (ISO 8601 UTC). */
  completed_at: string;
  /** The decision. */
  result: ClassificationResult;
}

/** A request that failed or was stopped. */
export interface FailedClassification extends ClassificationBase {
  /** `failed`. */
  status: Choice<typeof ClassificationStatus.Failed>;
  /** When the request stopped (ISO 8601 UTC). */
  completed_at: string;
  /** Why it failed. */
  error: ClassificationFailure;
}

/** A classification request, as returned by `get`: tell the three apart by `status`. */
export type Classification =
  | QueuedClassification
  | CompletedClassification
  | FailedClassification;
