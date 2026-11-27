import DataPoints from "../../src/rest/datapoints";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: datapoints", () => {
  it("should get datapoint values by file id", async () => {
    const client = new AlfredClient(config, auth);

    const mockResponse = {
      data: [
        {
          id: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          fileLogId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          metadataId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          metadataName: "metadataName_1",
          value: "value_1",
          classificationScore: 0.9,
        },
        {
          id: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          fileLogId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          metadataId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
          metadataName: "metadataName_2",
          value: "value_2",
          classificationScore: 0.8,
        },
      ],
    };

    client._http.get = mockRequest(client, mockResponse);

    const dataPoints = new DataPoints(client);
    const resp = await dataPoints.getValues(
      "3fa85f64-5717-4562-b3fc-2c963f66afa6"
    );

    expect(resp).toEqual(mockResponse.data);
    expect(client._http.get).toHaveBeenCalledWith(
      "api/values/file/3fa85f64-5717-4562-b3fc-2c963f66afa6"
    );
  });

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
});
