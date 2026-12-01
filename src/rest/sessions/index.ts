import { AlfredClient } from "..";
import { CreateSessionResult, GetSessionResult } from "../../interfaces";

export class Sessions {
  constructor(private client: AlfredClient) {}

  /**
   * Creates a new session for uploding files.
   */
  async create(): Promise<CreateSessionResult> {
    const resp = await this.client._http.post<CreateSessionResult>(
      "/api/deferred/create"
    );
    return resp.data;
  }

  /**
   * Returns a session by ID. The id is encoded before it is placed in the
   * request path, so a value from an end user cannot change the endpoint.
   */
  async get(sessionId: string): Promise<GetSessionResult> {
    if (typeof sessionId !== "string" || sessionId.trim() === "")
      throw new Error("sessionId is required.");
    // `.` and `..` survive encoding and would be read as path navigation.
    if (sessionId === "." || sessionId === "..")
      throw new Error("sessionId is not a valid id.");
    const resp = await this.client._http.get<GetSessionResult>(
      `/api/deferred/detail/${encodeURIComponent(sessionId)}`
    );
    return resp.data;
  }
}

export default Sessions;
