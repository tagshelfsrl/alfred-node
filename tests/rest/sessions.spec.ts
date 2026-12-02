import Sessions from "../../src/rest/sessions";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: sessions", () => {
  it("opens a session and returns Alfred's answer as it was sent", async () => {
    const client = new AlfredClient(config, auth);
    const answer = { session_id: "123" };
    client._http.post = mockRequest(client, { data: answer });

    const resp = await new Sessions(client).create();

    expect(resp).toBe(answer);
    expect(resp.session_id).toBe("123");
    expect(client._http.post).toHaveBeenCalledWith("/api/deferred/create");
  });

  it("reads a session with the API's field names", async () => {
    const client = new AlfredClient(config, auth);
    const sessionId = "123";
    client._http.get = mockRequest(client, {
      data: {
        id: sessionId,
        creation_date: "2021-01-01T00:00:00Z",
        update_date: "2021-01-01T00:00:00Z",
        status: "open",
        user_name: "test",
        company_id: "123",
      },
    });

    const resp = await new Sessions(client).get(sessionId);

    expect(resp).toEqual({
      id: sessionId,
      creation_date: "2021-01-01T00:00:00Z",
      update_date: "2021-01-01T00:00:00Z",
      status: "open",
      user_name: "test",
      company_id: "123",
    });
    // Alfred leaves job_id out until the session has a job.
    expect(resp.job_id).toBeUndefined();
    expect(client._http.get).toHaveBeenCalledWith(
      `/api/deferred/detail/${sessionId}`
    );
  });

  it("encodes the session id in the path", async () => {
    const client = new AlfredClient(config, auth);
    client._http.get = mockRequest(client, { data: { id: "x" } });

    await new Sessions(client).get("../../job/all?page=1#");

    const url = (client._http.get as jest.Mock).mock.calls[0][0];
    expect(url).toBe("/api/deferred/detail/..%2F..%2Fjob%2Fall%3Fpage%3D1%23");
    expect(url.slice("/api/deferred/detail/".length)).not.toMatch(/[?/#]/);
  });

  it.each(["", "  ", undefined, null, 5])(
    "rejects a blank session id (%p) before any request",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(new Sessions(client).get(id as any)).rejects.toThrow(
        "sessionId is required."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );

  it.each([".", ".."])(
    "rejects %p, which a URL would read as path navigation",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(new Sessions(client).get(id)).rejects.toThrow(
        "sessionId is not a valid id."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );
});
