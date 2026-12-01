import Search from "../../src/rest/search";
import { SearchResults } from "../../src/interfaces/search";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

// One page as Alfred sends it: snake_case, "" for a missing string, no key for a missing value.
const page: SearchResults = {
  result: [
    {
      file_id: "f1",
      job_id: "j1",
      channel: "api",
      user_name: "",
      length: 1204,
      tag_name: "Invoice",
      tag_score: 0.97,
      tag_source: "classifier",
      classifier: "",
      creation_date: "2026-11-24T10:00:00Z",
      update_date: "2026-11-24T10:05:00Z",
      tag_id: "t1",
      data_points: [
        {
          name: "Invoice Number",
          value: "INV-1042",
          value_as_string: "INV-1042",
          data_type: "string",
        },
        { name: "Total", value: 99.5, value_as_string: "99.5", data_type: "" },
        { name: "Note", value_as_string: "", data_type: "string" },
      ],
    },
  ],
  total: 1,
  is_empty: false,
};

const setup = (data: unknown = page) => {
  const client = new AlfredClient(config, auth);
  client._http.get = mockRequest(client, { data });
  return { client, search: new Search(client) };
};

describe("rest: search.basic", () => {
  it("sends only the query and returns the answer as it was sent", async () => {
    const { client, search } = setup();

    const resp = await search.basic({ query: "INV-1042" });

    expect(resp).toBe(page);
    expect(resp.result[0].data_points[2].value).toBeUndefined();
    expect(client._http.get).toHaveBeenCalledWith("/api/search/basic", {
      params: {
        query: "INV-1042",
        tagId: undefined,
        tagName: undefined,
        page: undefined,
        pageSize: undefined,
        fuzzy: undefined,
      },
    });
  });

  it("sends each option under the name the API binds", async () => {
    const { client, search } = setup();

    await search.basic({
      query: "acme",
      tag_id: "0b0c3f3e-0000-4000-8000-000000000001",
      tag_name: "Invoice",
      page: 3,
      page_size: 25,
      fuzzy: true,
    });

    expect(client._http.get).toHaveBeenCalledWith("/api/search/basic", {
      params: {
        query: "acme",
        tagId: "0b0c3f3e-0000-4000-8000-000000000001",
        tagName: "Invoice",
        page: 3,
        pageSize: 25,
        fuzzy: true,
      },
    });
  });

  it("sends a tag name alone", async () => {
    const { client, search } = setup();

    await search.basic({ query: "acme", tag_name: "Invoice" });

    const params = (client._http.get as jest.Mock).mock.calls[0][1].params;
    expect(params.tagName).toBe("Invoice");
    expect(params.tagId).toBeUndefined();
  });

  it("sends false for fuzzy when asked, not nothing", async () => {
    const { client, search } = setup();

    await search.basic({ query: "acme", fuzzy: false });

    expect((client._http.get as jest.Mock).mock.calls[0][1].params.fuzzy).toBe(
      false
    );
  });

  it.each(["", "  ", null, 5])(
    "rejects a blank tag id (%p) before any request",
    async (id) => {
      const { client, search } = setup();

      await expect(
        search.basic({ query: "x", tag_id: id as any })
      ).rejects.toThrow("tag_id is required.");
      expect(client._http.get).not.toHaveBeenCalled();
    }
  );

  it.each([".", ".."])("rejects the tag id %p", async (id) => {
    const { client, search } = setup();

    await expect(search.basic({ query: "x", tag_id: id })).rejects.toThrow(
      "tag_id is not a valid id."
    );
    expect(client._http.get).not.toHaveBeenCalled();
  });

  it("hands over an empty page untouched", async () => {
    const empty = { result: [], total: 0, is_empty: true };
    const { search } = setup(empty);

    expect(await search.basic({ query: "nothing" })).toBe(empty);
  });
});

describe("rest: search.universal", () => {
  it("sends only the query and returns the answer as it was sent", async () => {
    const { client, search } = setup();

    const resp = await search.universal({ query: "acme" });

    expect(resp).toBe(page);
    expect(client._http.get).toHaveBeenCalledWith("/api/search/universal", {
      params: {
        query: "acme",
        page: undefined,
        pageSize: undefined,
        fuzzy: undefined,
      },
    });
  });

  it("sends each option under the name the API binds", async () => {
    const { client, search } = setup();

    await search.universal({
      query: "acme",
      page: 2,
      page_size: 100,
      fuzzy: true,
    });

    expect(client._http.get).toHaveBeenCalledWith("/api/search/universal", {
      params: { query: "acme", page: 2, pageSize: 100, fuzzy: true },
    });
  });
});
