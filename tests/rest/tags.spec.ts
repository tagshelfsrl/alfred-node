import Tags, { Tags as NamedTags } from "../../src/rest/tags";
import {
  CreateTagResult,
  Tag,
  TagListItem,
  TagPage,
} from "../../src/interfaces/tag";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

const row = (n: number): TagListItem => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  name: `Type ${n}`,
  slug: `type-${n}`,
  description: "",
});

describe("rest: tags", () => {
  it("is exported by name and as the default", () => {
    expect(Tags).toBe(NamedTags);
  });

  describe("getAll", () => {
    it("sends no query and returns the bare array Alfred answers", async () => {
      const client = new AlfredClient(config, auth);
      const answer = [row(1), row(2)];
      client._http.get = mockRequest(client, { data: answer });

      const resp: TagListItem[] = await new Tags(client).getAll();

      expect(resp).toBe(answer);
      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: {},
      });
    });

    it("sends the filters alone, still getting the array", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: [row(1)] });

      const resp: TagListItem[] = await new Tags(client).getAll({
        query: "inv",
        include_disabled: false,
      });

      expect(resp).toEqual([row(1)]);
      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: { query: "inv", include_disabled: false },
      });
    });

    it("leaves out options that are undefined", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: [] });

      await new Tags(client).getAll({ query: undefined });

      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: {},
      });
    });

    it("sends page and page_size under the names the API binds and returns the page", async () => {
      const client = new AlfredClient(config, auth);
      const answer = { result: [row(1)], total: 7, page: 2, page_size: 1 };
      client._http.get = mockRequest(client, { data: answer });

      const resp: TagPage = await new Tags(client).getAll({
        page: 2,
        page_size: 1,
        query: "x",
        include_disabled: true,
      });

      expect(resp.total).toBe(7);
      expect(resp.result).toHaveLength(1);
      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: { page: 2, page_size: 1, query: "x", include_disabled: true },
      });
    });

    it("pages when only page is given", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, {
        data: { result: [], total: 0, page: 3, page_size: 50 },
      });

      const resp: TagPage = await new Tags(client).getAll({ page: 3 });

      expect(resp.page_size).toBe(50);
      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: { page: 3 },
      });
    });

    it("pages when only page_size is given", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, {
        data: { result: [], total: 0, page: 1, page_size: 10 },
      });

      const resp: TagPage = await new Tags(client).getAll({ page_size: 10 });

      expect(resp.page).toBe(1);
      expect(client._http.get).toHaveBeenCalledWith("/api/tags", {
        params: { page_size: 10 },
      });
    });

    it("types a paged call as a page, never as an array", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, {
        data: { result: [], total: 0, page: 1, page_size: 50 },
      });

      // @ts-expect-error a call with `page` answers a page, not an array
      const asArray: TagListItem[] = await new Tags(client).getAll({ page: 1 });

      expect(asArray).toHaveProperty("total", 0);
    });
  });

  describe("get", () => {
    const tag: Tag = {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Invoice",
      slug: "invoice",
      company_id: "00000000-0000-4000-8000-0000000000aa",
      datapoints: [{ id: "d1", name: "Total", field_key: "total" }],
    };

    it("reads a type without an expand parameter", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: tag });

      const resp = await new Tags(client).get(tag.id);

      expect(resp).toBe(tag);
      // Alfred leaves description out when it is null.
      expect(resp.description).toBeUndefined();
      expect(client._http.get).toHaveBeenCalledWith(`/api/tag/${tag.id}`, {
        params: {},
      });
    });

    it("sends one expand value", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: tag });

      await new Tags(client).get(tag.id, { expand: "datapoints" });

      expect(client._http.get).toHaveBeenCalledWith(`/api/tag/${tag.id}`, {
        params: { expand: "datapoints" },
      });
    });

    it("joins several expand values with commas", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: tag });

      await new Tags(client).get(tag.id, {
        expand: ["datapoints", "visual_extraction"],
      });

      expect(client._http.get).toHaveBeenCalledWith(`/api/tag/${tag.id}`, {
        params: { expand: "datapoints,visual_extraction" },
      });
    });

    it("returns the expanded data points as sent", async () => {
      const client = new AlfredClient(config, auth);
      const expanded: Tag = {
        ...tag,
        description: "Bills",
        datapoints: [
          {
            id: "d1",
            name: "Total",
            field_key: "total",
            display_text: "",
            data_type: "date_time",
            field_type: "simple_value",
            value_source: "user",
            required: true,
            hidden: true,
            read_only: false,
          },
        ],
        visual_extraction: { models: [] },
      };
      client._http.get = mockRequest(client, { data: expanded });

      const resp = await new Tags(client).get(tag.id, { expand: [] });

      expect(resp).toEqual(expanded);
      expect(client._http.get).toHaveBeenCalledWith(`/api/tag/${tag.id}`, {
        params: { expand: "" },
      });
    });

    it("encodes the id in the path", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: tag });

      await new Tags(client).get("../../tags?x=1#");

      const url = (client._http.get as jest.Mock).mock.calls[0][0];
      expect(url).toBe("/api/tag/..%2F..%2Ftags%3Fx%3D1%23");
      expect(url.slice("/api/tag/".length)).not.toMatch(/[?/#]/);
    });

    it.each(["", "  ", undefined, null, 5])(
      "rejects a blank id (%p) before any request",
      async (id) => {
        const client = new AlfredClient(config, auth);
        client._http.get = jest.fn();

        await expect(new Tags(client).get(id as any)).rejects.toThrow(
          "tagId is required."
        );
        expect(client._http.get).not.toHaveBeenCalled();
      }
    );

    it.each([".", ".."])("rejects %p as an id", async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.get = jest.fn();

      await expect(new Tags(client).get(id)).rejects.toThrow(
        "tagId is not a valid id."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    });
  });

  describe("create", () => {
    it("posts the name and description and returns the id and warnings", async () => {
      const client = new AlfredClient(config, auth);
      const answer: CreateTagResult = { id: "t1" };
      client._http.post = mockRequest(client, { data: answer, status: 201 });

      const resp = await new Tags(client).create({
        name: "Invoice",
        description: "Bills from suppliers",
      });

      expect(resp).toBe(answer);
      expect(resp.warnings).toBeUndefined();
      expect(client._http.post).toHaveBeenCalledWith("/api/tag", {
        name: "Invoice",
        description: "Bills from suppliers",
      });
    });

    it("returns the warnings Alfred sends when there is no description", async () => {
      const client = new AlfredClient(config, auth);
      client._http.post = mockRequest(client, {
        data: { id: "t2", warnings: ["Tag created without a description."] },
      });

      const resp = await new Tags(client).create({ name: "Receipt" });

      expect(resp.warnings).toEqual(["Tag created without a description."]);
      expect(client._http.post).toHaveBeenCalledWith("/api/tag", {
        name: "Receipt",
      });
    });
  });

  describe("update", () => {
    it("patches the description and the disabled flag", async () => {
      const client = new AlfredClient(config, auth);
      client._http.patch = mockRequest(client, { data: { id: "t1" } });

      const resp = await new Tags(client).update("t1", {
        description: "New",
        disabled: true,
      });

      expect(resp).toEqual({ id: "t1" });
      expect(client._http.patch).toHaveBeenCalledWith("/api/tag/t1", {
        description: "New",
        disabled: true,
      });
    });

    it("sends only the field that changes", async () => {
      const client = new AlfredClient(config, auth);
      client._http.patch = mockRequest(client, { data: { id: "t1" } });

      await new Tags(client).update("t1", { disabled: false });

      expect(client._http.patch).toHaveBeenCalledWith("/api/tag/t1", {
        disabled: false,
      });
    });

    it("encodes the id in the path", async () => {
      const client = new AlfredClient(config, auth);
      client._http.patch = mockRequest(client, { data: { id: "x" } });

      await new Tags(client).update("a/b?c#d", { disabled: true });

      expect((client._http.patch as jest.Mock).mock.calls[0][0]).toBe(
        "/api/tag/a%2Fb%3Fc%23d"
      );
    });

    it.each(["", "  ", undefined, null])(
      "rejects a blank id (%p) before any request",
      async (id) => {
        const client = new AlfredClient(config, auth);
        client._http.patch = jest.fn();

        await expect(
          new Tags(client).update(id as any, { disabled: true })
        ).rejects.toThrow("tagId is required.");
        expect(client._http.patch).not.toHaveBeenCalled();
      }
    );

    it.each([".", ".."])("rejects %p as an id", async (id) => {
      const client = new AlfredClient(config, auth);
      client._http.patch = jest.fn();

      await expect(
        new Tags(client).update(id, { disabled: true })
      ).rejects.toThrow("tagId is not a valid id.");
      expect(client._http.patch).not.toHaveBeenCalled();
    });
  });
});
