import Sessions from "../../src/rest/sessions";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: sessions", () => {
  it("should create a deferred session", async () => {
    const client = new AlfredClient(config, auth);

    client._http.post = mockRequest(client, {
      data: {
        sessionId: "123",
      },
    });

    const sessions = new Sessions(client);
    const resp = await sessions.create();

    expect(resp.sessionId).toBe("123");
    expect(client._http.post).toHaveBeenCalledWith("/api/deferred/create");
  });

  it("should get a deferred session", async () => {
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
        job_id: null,
      },
    });

    const sessions = new Sessions(client);
    const resp = await sessions.get(sessionId);

    expect(resp.id).toBe(sessionId);
    expect(resp.creationDate).toBe("2021-01-01T00:00:00Z");
    expect(resp.updateDate).toBe("2021-01-01T00:00:00Z");
    expect(resp.status).toBe("open");
    expect(resp.userName).toBe("test");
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
