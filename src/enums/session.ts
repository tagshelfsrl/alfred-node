/** Where a deferred session stands. */
export enum SessionStatus {
  /** Files can still be uploaded into it. */
  Open = "open",
  /** A job was created from it. */
  Closed = "closed",
  /** It was never used. */
  Expired = "expired",
}
