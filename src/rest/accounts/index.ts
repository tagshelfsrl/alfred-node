import { AlfredClient } from "..";
import {
  CloudInfoResult,
  PingResult,
  RegisterWebhookResult,
  StatusResult,
  WhoAmIResult,
} from "../../interfaces";

/**
 * The caller's account: who the credentials belong to, the API's health, the
 * webhook URL and the workspace settings.
 */
export class Accounts {
  constructor(private client: AlfredClient) {}

  /**
   * Tells who the credentials belong to.
   *
   * @returns The caller's identity and workspace, as Alfred sent it.
   * @throws {AuthenticationError} When the credentials are missing or not accepted.
   * @throws {PermissionError} When the account is not active.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async whoAmI(): Promise<WhoAmIResult> {
    const resp = await this.client._http.get<WhoAmIResult>(
      "/api/tagshelf/who-am-i"
    );
    return resp.data;
  }

  /**
   * Confirms that the credentials work.
   *
   * @returns The caller's name, as `pong`.
   * @throws {AuthenticationError} When the credentials are missing or not accepted.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async ping(): Promise<PingResult> {
    const resp = await this.client._http.get<PingResult>("/api/tagshelf/ping");
    return resp.data;
  }

  /**
   * Reads the API's version and the health of its database. Alfred answers
   * this without credentials; the client still sends them.
   *
   * @returns The API version and database status.
   * @throws {HTTPError} When Alfred answers with an error status.
   */
  async status(): Promise<StatusResult> {
    const resp = await this.client._http.get<StatusResult>(
      "/api/tagshelf/status"
    );
    return resp.data;
  }

  /**
   * Sets the URL Alfred posts the workspace's events to. Alfred first posts a
   * challenge to the URL and saves it only when the URL answers correctly.
   * Registering a URL the workspace already holds succeeds without sending
   * anything.
   *
   * @param url - The URL to register. The API decides whether it is acceptable.
   * @returns The id of the workspace.
   * @throws {Error} When `url` is not a non-blank string.
   * @throws {BadRequestError} When the URL is not valid, or did not answer the challenge as required (400).
   * @throws {AuthenticationError} When the credentials are not accepted (401).
   * @throws {PermissionError} When a signed-in person lacks the Developer role (403).
   * @throws {ConflictError} When another workspace holds the URL, or this workspace cannot hold one (409).
   * @throws {ServerError} When Alfred could not save the URL; nothing is wrong with the request (500).
   * @throws {Error} When Alfred answers with success but does not name the workspace: Alfred before
   * 1.131.0 answers a URL it did not save that way, so the answer is not taken as a registration.
   */
  async registerWebhook(url: string): Promise<RegisterWebhookResult> {
    if (typeof url !== "string" || url.trim() === "")
      throw new Error("url is required.");
    const resp = await this.client._http.post<
      RegisterWebhookResult | undefined
    >("/api/account/webhook", { url });
    const result = resp.data;
    // Alfred before 1.131.0 answers 204 with no body when the URL was not saved.
    if (!result || typeof result.id !== "string" || result.id === "")
      throw new Error(
        "Alfred did not confirm that the webhook URL was saved. Check that it is an absolute HTTPS URL and try again."
      );
    return result;
  }

  /**
   * Reads the workspace's settings. A workspace caller gets its id and its
   * metadata templates; a platform administrator gets every setting except
   * the storage account key.
   *
   * @returns The settings the caller may see. A platform administrator whose workspace has no
   * settings yet gets an empty answer (`null`); a workspace caller always gets an object.
   * @throws {AuthenticationError} When the credentials are not accepted.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async cloudInfo(): Promise<CloudInfoResult | null> {
    const resp = await this.client._http.get<CloudInfoResult | null>(
      "/api/company/cloudinfo"
    );
    return resp.data;
  }
}

export default Accounts;
