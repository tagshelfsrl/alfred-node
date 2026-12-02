/** The `type` of a request Alfred sends to a webhook URL that is not an event. */
export enum WebhookRequestType {
  /** The check Alfred sends when a webhook URL is registered. */
  UrlVerification = "url_verification",
}
