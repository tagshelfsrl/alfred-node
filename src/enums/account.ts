/** How a caller proved who it is. */
export enum AuthenticationType {
  ApiKey = "ApiKey",
  Bearer = "Bearer",
  Hmac = "HMAC",
}

/** Whether an account may use Alfred. */
export enum AccountStatus {
  Active = "active",
  Suspended = "suspended",
  Purged = "purged",
}

/** How well the API's database is working. */
export enum DatabaseStatus {
  /** The database answers promptly. */
  Online = "online",
  /** The database is slow or under strain. */
  Degraded = "degraded",
  /** The API cannot reach the database. */
  Offline = "offline",
}
