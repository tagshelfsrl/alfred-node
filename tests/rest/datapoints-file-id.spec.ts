import DataPoints from "../../src/rest/datapoints";
import { AlfredClient, Configuration } from "../../src";
import { mockRequest } from "../mock-utils";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: datapoints file id", () => {
  it("encodes the file id in the path", async () => {
    const client = new AlfredClient(config, auth);
    client._http.get = mockRequest(client, { data: [] });

    await new DataPoints(client).getValues("../../job/all?page=1#");

    const url = (client._http.get as jest.Mock).mock.calls[0][0];
    expect(url).toBe("api/values/file/..%2F..%2Fjob%2Fall%3Fpage%3D1%23");
    expect(url.slice("api/values/file/".length)).not.toMatch(/[?/#]/);
    await new DataPoints(client).getValues("x?y=1");
    expect((client._http.get as jest.Mock).mock.calls[1][0]).toBe(
      "api/values/file/x%3Fy%3D1"
    );
  });

  it.each(["", "  ", undefined, null, 5])(
    "rejects a blank file id (%p) before any request",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(new DataPoints(client).getValues(id as any)).rejects.toThrow(
        "fileId is required."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );

  it.each([".", ".."])(
    "rejects %p, which a URL would read as path navigation",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(new DataPoints(client).getValues(id)).rejects.toThrow(
        "fileId is not a valid id."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );
});
