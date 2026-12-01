import { AlfredClient } from "..";
import {
  CreateRemoteSourceRequest,
  CreateRemoteSourceResult,
  RemoteSource,
} from "../../interfaces/source";
import { pathId } from "../../utils/ids";

/**
 * Remote sources: named places, such as a cloud storage account, that jobs can read files from.
 */
export class Sources {
  constructor(private client: AlfredClient) {}

  /**
   * Lists the remote sources of the caller's workspace.
   *
   * @returns The sources, with their ids and names. Credentials are never returned.
   * @throws {AuthenticationError} When the credentials are missing, wrong or expired.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async getAll(): Promise<RemoteSource[]> {
    const response =
      await this.client._http.get<RemoteSource[]>("/api/source/list");
    return response.data;
  }

  /**
   * Saves a remote source, with the credentials Alfred needs to read from it.
   *
   * The credentials are sent in the request body and are not logged or kept by the SDK. Do not
   * log the request yourself.
   *
   * @param source - Name, provider and credentials. See {@link CreateRemoteSourceRequest}.
   * @returns The id of the new source.
   * @throws {BadRequestError} When the body is not a source (no `source_name` or `type`, a `type`
   * Alfred does not offer) or when Alfred refuses the credentials or the name (a missing
   * credential for the provider, a name already taken or longer than 50 characters). For the
   * second kind Alfred does not say which rule failed.
   * @throws {AuthenticationError} When the credentials are missing, wrong or expired.
   * @throws {ServerError} When Alfred could not save the source.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async create(
    source: CreateRemoteSourceRequest
  ): Promise<CreateRemoteSourceResult> {
    const response = await this.client._http.post<CreateRemoteSourceResult>(
      "/api/source/create",
      {
        source_name: source.source_name,
        type: source.type,
        account_name: source.account_name,
        access_key: source.access_key,
        secret_key: source.secret_key,
        region: source.region,
      }
    );
    return response.data;
  }

  /**
   * Removes a remote source from the workspace's list, so new jobs can no
   * longer name it. The key at the storage provider is not touched: revoke it
   * there if it should stop working.
   *
   * @param sourceName - The source's name (its `source_name`, not its `id`).
   * @throws {Error} When `sourceName` is blank, `.` or `..`.
   * @throws {NotFoundError} When the workspace has no source with that name.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async remove(sourceName: string): Promise<void> {
    await this.client._http.delete(
      `/api/source/remove/${pathId(sourceName, "sourceName")}`
    );
  }
}

export default Sources;
