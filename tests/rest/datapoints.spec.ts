import DataPoints from "../../src/rest/datapoints";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";
import {
  DataPointValidation,
  DataPointValidatorOutcome,
} from "../../src/interfaces/datapoint";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };
const id = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

const clientWith = (data: unknown) => {
  const client = new AlfredClient(config, auth);
  client._http.get = mockRequest(client, { data });
  return client;
};

describe("rest: datapoints getValues", () => {
  it("returns the rows as Alfred sends them", async () => {
    const data = [
      {
        id: "1",
        file_log_id: "2",
        metadata_id: "3",
        metadata_name: "Invoice Number",
        field_key: "invoice_number",
        value: "INV-1042",
        classification_score: 0.9,
      },
    ];
    const client = clientWith(data);

    const resp = await new DataPoints(client).getValues(id);

    expect(resp).toBe(data);
    expect(client._http.get).toHaveBeenCalledWith(`api/values/file/${id}`);
  });

  it("keeps the PascalCase keys of the object form of validation", async () => {
    const data = [
      {
        id: "1",
        file_log_id: "2",
        metadata_id: "3",
        metadata_name: "Invoice Number",
        field_key: "invoice_number",
        value: "INV-1042",
        extracted_value: "inv 1042",
        normalized_value: "INV-1042",
        classification_score: 1,
        validation: {
          Status: "failed",
          ExecutedAt: "2026-11-26T16:34:41.94Z",
          DurationMs: 12,
          Results: [
            {
              ValidatorId: "v1",
              Type: "regex",
              Passed: false,
              Skipped: false,
              Severity: 2,
              BlocksCompletion: true,
              Message: "bad format",
              Metadata: { URL: "x", MyKey: 1, snake_key: 2 },
              DurationMs: 3,
              ScriptName: "s",
              Runtime: "js",
            },
          ],
          Summary: {
            Total: 1,
            Passed: 0,
            Failed: 1,
            Skipped: 0,
            HighestSeverityFailed: "error",
            HasBlockingFailures: true,
          },
          Reason: "r",
          MustPassValidation: true,
        },
      },
    ];
    const client = clientWith(data);

    const [row] = await new DataPoints(client).getValues(id);

    expect(row.extracted_value).toBe("inv 1042");
    expect(row.normalized_value).toBe("INV-1042");
    const validation = row.validation as DataPointValidation;
    expect(Object.keys(validation).sort()).toEqual(
      [
        "DurationMs",
        "ExecutedAt",
        "MustPassValidation",
        "Reason",
        "Results",
        "Status",
        "Summary",
      ].sort()
    );
    expect(validation.Results[0].Severity).toBe(2);
    // Keys inside Metadata belong to the validator and are not renamed.
    expect(validation.Results[0].Metadata).toEqual({
      URL: "x",
      MyKey: 1,
      snake_key: 2,
    });
  });

  it("keeps the snake_case keys of the list form of validation", async () => {
    const items = [
      {
        validator_id: "v1",
        type: "regex",
        passed: true,
        skipped: false,
        severity: 0,
        blocks_completion: false,
        message: null,
        metadata: null,
      },
    ];
    const client = clientWith([
      { id: "1", value: "v", field_key: "k", validation: items },
    ]);

    const [row] = await new DataPoints(client).getValues(id);

    const list = row.validation as DataPointValidatorOutcome[];
    expect(Array.isArray(list)).toBe(true);
    expect(list).toEqual(items);
  });

  it("returns validation as text when Alfred could not read the stored JSON", async () => {
    const client = clientWith([
      { id: "1", value: "v", field_key: "k", validation: "not json {" },
    ]);

    const [row] = await new DataPoints(client).getValues(id);

    expect(row.validation).toBe("not json {");
  });

  it("returns a not-found row with an empty value and score 0", async () => {
    const client = clientWith([
      {
        id: "1",
        file_log_id: "2",
        metadata_id: "3",
        metadata_name: "Invoice Number",
        field_key: "invoice_number",
        value: "",
        classification_score: 0,
        normalized_value: "",
      },
    ]);

    const [row] = await new DataPoints(client).getValues(id);

    expect(row.value).toBe("");
    expect(row.classification_score).toBe(0);
    expect(row.normalized_value).toBe("");
    expect(row.extracted_value).toBeUndefined();
    expect(row.validation).toBeUndefined();
  });
});

describe("rest: datapoints getValuesByTag", () => {
  it("reads the confirmed values of a document type", async () => {
    const data = [
      { file_id: "f1", invoice_number: "A-1", total: "10" },
      { file_id: "f2", invoice_number: "A-2" },
    ];
    const client = clientWith(data);

    const resp = await new DataPoints(client).getValuesByTag(id);

    expect(resp).toBe(data);
    expect(resp[1].total).toBeUndefined();
    expect(client._http.get).toHaveBeenCalledWith(`api/values/tag/${id}`);
  });
});

describe("rest: datapoints getReport", () => {
  it("reads every row when no options are given", async () => {
    const data = [{ file_id: "f1", file_size: 120, invoice_number: "A-1" }];
    const client = clientWith(data);

    const resp = await new DataPoints(client).getReport(id);

    expect(resp).toBe(data);
    expect(client._http.get).toHaveBeenCalledWith(`api/report/tag/${id}`, {
      params: {},
    });
  });

  it("sends the page alone", async () => {
    const client = clientWith([]);
    await new DataPoints(client).getReport(id, { page: 2 });
    expect(client._http.get).toHaveBeenCalledWith(`api/report/tag/${id}`, {
      params: { page: 2 },
    });
  });

  it("sends page_size under the name Alfred binds", async () => {
    const client = clientWith([]);
    await new DataPoints(client).getReport(id, { page_size: 25 });
    expect(client._http.get).toHaveBeenCalledWith(`api/report/tag/${id}`, {
      params: { pageSize: 25 },
    });
  });

  it("sends page and page_size together", async () => {
    const client = clientWith([]);
    await new DataPoints(client).getReport(id, { page: 3, page_size: 5 });
    expect(client._http.get).toHaveBeenCalledWith(`api/report/tag/${id}`, {
      params: { page: 3, pageSize: 5 },
    });
  });
});

describe("rest: datapoints definitions", () => {
  const definition = {
    id: "dp1",
    tag_id: id,
    name: "Invoice Number",
    tag_name: "Invoice",
    field_key: "invoice_number",
    is_pii: false,
    pii_mask: "",
    field_type: "SimpleValue",
    validators: [{ type: "required" }],
  };

  it("reads the definitions of a document type", async () => {
    const client = clientWith([definition]);

    const resp = await new DataPoints(client).getDefinitions(id);

    expect(resp).toEqual([definition]);
    expect(resp[0].field_type).toBe("SimpleValue");
    expect(client._http.get).toHaveBeenCalledWith(`api/metadata/tag/${id}`);
  });

  it("reads one definition, which has no tag_name", async () => {
    const { tag_name: _omitted, ...single } = definition;
    const client = clientWith(single);

    const resp = await new DataPoints(client).getDefinition("dp1");

    expect(resp).toEqual(single);
    expect(resp.tag_name).toBeUndefined();
    expect(client._http.get).toHaveBeenCalledWith("api/metadata/detail/dp1");
  });
});
