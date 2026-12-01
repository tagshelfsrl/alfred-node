/** Status of a classification request. */
export enum ClassificationStatus {
  /** Every state until the request completes or fails. */
  Queued = "queued",
  Completed = "completed",
  Failed = "failed",
}

/** Why a classification request failed. */
export enum ClassificationFailureCode {
  /** The classifier failed, its answer could not be applied or the request never reached it. */
  ClassificationFailed = "classification_failed",
  /** The job was cancelled or expired first. */
  Canceled = "canceled",
  /** Any other failure. */
  Failed = "failed",
}

/** What a classification request was made from. Only file requests report it. */
export enum ClassificationInputKind {
  File = "file",
}

/** How the text of a classified file was read. */
export enum ClassificationInputMode {
  /** The file's own text was used. */
  NativeText = "native_text",
  /** OCR was needed. */
  OcrText = "ocr_text",
}
