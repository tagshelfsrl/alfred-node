import DataPoints from "../../src/rest/datapoints";
import { AlfredClient, Configuration } from "../../src";
import { mockRequest } from "../mock-utils";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

const methods: Array<[string, string, string, string]> = [
  ["getValues", "fileId", "api/values/file/", "x"],
  ["getValuesByTag", "tagId", "api/values/tag/", "x"],
  ["getReport", "tagId", "api/report/tag/", "x"],
  ["getDefinitions", "tagId", "api/metadata/tag/", "x"],
  ["getDefinition", "dataPointId", "api/metadata/detail/", "x"],
];

const call = (dp: DataPoints, method: string, id: unknown) =>
  (dp as any)[method](id);

describe.each(methods)("rest: datapoints %s id", (method, name, prefix) => {
  it("encodes the id in the path", async () => {
    const client = new AlfredClient(config, auth);
    client._http.get = mockRequest(client, { data: [] });

    await call(new DataPoints(client), method, "../../job/all?page=1#");

    const url = (client._http.get as jest.Mock).mock.calls[0][0];
    expect(url).toBe(`${prefix}..%2F..%2Fjob%2Fall%3Fpage%3D1%23`);
    expect(url.slice(prefix.length)).not.toMatch(/[?/#]/);
  });

  it.each(["", "  ", undefined, null, 5])(
    "rejects a blank id (%p) before any request",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(call(new DataPoints(client), method, id)).rejects.toThrow(
        `${name} is required.`
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );

  it.each([".", ".."])(
    "rejects %p, which a URL would read as path navigation",
    async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(call(new DataPoints(client), method, id)).rejects.toThrow(
        `${name} is not a valid id.`
      );
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );
});
