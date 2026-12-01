import { AlfredClient } from "..";
import { CreateSessionResult, GetSessionResult } from "../../interfaces";
import { pathId } from "../../utils/ids";

/**
 * Deferred sessions: a session collects local files, uploaded one at a time,
 * until a job is created from them.
 */
export class Sessions {
  constructor(private client: AlfredClient) {}

  /**
   * Opens a session for uploading files.
   *
   * @returns The id of the new session.
   * @throws {HTTPError} When Alfred answers with an error status.
   */
  async create(): Promise<CreateSessionResult> {
    const resp = await this.client._http.post<CreateSessionResult>(
      "/api/deferred/create"
    );
    return resp.data;
  }

  /**
   * Reads a session.
   *
   * @param sessionId - Id of the session.
   * @returns The session.
   * @throws {Error} When `sessionId` is blank, `.` or `..`.
   * @throws {NotFoundError} When the session does not exist or belongs to another workspace.
   * @throws {HTTPError} When Alfred answers with another error status.
   */
  async get(sessionId: string): Promise<GetSessionResult> {
    const resp = await this.client._http.get<GetSessionResult>(
      `/api/deferred/detail/${pathId(sessionId, "sessionId")}`
    );
    return resp.data;
  }
}

export default Sessions;
