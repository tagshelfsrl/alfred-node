import Account from "../../src/rest/accounts";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const apiKey = "AXXXXXXXX";
const auth = { apiKey };

const mockAccount = {
  request_origin_ip_address: "203.0.113.7:59385",
  authentication_type: "ApiKey",
  roles: ["Account Admin", "Application"],
  app_id: "22a7a11b-0000-0000-0000-000000000000",
  app_name: "My integration",
  status: "active",
  company_id: "fb9268c7-0000-0000-0000-000000000000",
  company_name: "ACME",
  user_id: "00000000-0000-0000-0000-000000000000",
  user_name: "",
  name: "",
  last_name: "",
};

describe("rest: account", () => {
  describe("whoAmI", () => {
    it("returns the answer as Alfred sent it, in wire names", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: mockAccount });

      const result = await new Account(client).whoAmI();

      expect(result).toBe(mockAccount);
      expect(result.company_id).toBe("fb9268c7-0000-0000-0000-000000000000");
      expect(result.app_name).toBe("My integration");
      expect(result.user_id).toBe("00000000-0000-0000-0000-000000000000");
      expect(client._http.get).toHaveBeenCalledWith("/api/tagshelf/who-am-i");
    });

    it("no longer carries the deprecated data property", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, { data: { ...mockAccount } });

      const result = await new Account(client).whoAmI();

      expect(Object.getOwnPropertyNames(result)).not.toContain("data");
      expect((result as any).data).toBeUndefined();
      expect(JSON.stringify(result)).not.toContain(apiKey);
    });
  });

  describe("ping", () => {
    it("asks the ping endpoint and returns the answer", async () => {
      const client = new AlfredClient(config, auth);
      const answer = { pong: "My integration" };
      client._http.get = mockRequest(client, { data: answer });

      const result = await new Account(client).ping();

      expect(result).toBe(answer);
      expect(client._http.get).toHaveBeenCalledWith("/api/tagshelf/ping");
    });
  });

  describe("status", () => {
    it("returns the version and database status", async () => {
      const client = new AlfredClient(config, auth);
      const answer = { api_version: "1.131.0.0", db_status: "online" };
      client._http.get = mockRequest(client, { data: answer });

      const result = await new Account(client).status();

      expect(result).toBe(answer);
      expect(result.db_reasons).toBeUndefined();
      expect(client._http.get).toHaveBeenCalledWith("/api/tagshelf/status");
    });

    it("passes db_reasons through when Alfred sends them", async () => {
      const client = new AlfredClient(config, auth);
      client._http.get = mockRequest(client, {
        data: {
          api_version: "1.131.0.0",
          db_status: "degraded",
          db_reasons: ["slow"],
        },
      });

      const result = await new Account(client).status();

      expect(result.db_reasons).toEqual(["slow"]);
    });
  });

  describe("registerWebhook", () => {
    it("posts the url as the body and returns the workspace id", async () => {
      const client = new AlfredClient(config, auth);
      const answer = { id: "fb9268c7-0000-0000-0000-000000000000" };
      client._http.post = mockRequest(client, { data: answer });

      const result = await new Account(client).registerWebhook(
        "https://hooks.example.com/alfred?token=a b"
      );

      expect(result).toBe(answer);
      expect(client._http.post).toHaveBeenCalledWith("/api/account/webhook", {
        url: "https://hooks.example.com/alfred?token=a b",
      });
    });

    it.each(["", "   ", undefined, null, 5])(
      "rejects a blank url (%p) before any request",
      async (url) => {
        const client = new AlfredClient(config, auth);
        client._http.post = jest.fn();

        await expect(
          new Account(client).registerWebhook(url as any)
        ).rejects.toThrow("url is required.");
        expect(client._http.post).not.toHaveBeenCalled();
      }
    );

    it("leaves every other rule about the url to the API", async () => {
      const client = new AlfredClient(config, auth);
      client._http.post = mockRequest(client, { data: { id: "x" } });

      await new Account(client).registerWebhook("http://not-https");

      expect(client._http.post).toHaveBeenCalledWith("/api/account/webhook", {
        url: "http://not-https",
      });
    });

    it.each([
      ["no body, as Alfred before 1.131.0 answers a URL it did not save", ""],
      ["nothing at all", undefined],
      ["an object without an id", {}],
      ["an empty id", { id: "" }],
      ["an id that is not text", { id: 7 }],
    ])(
      "does not report a registration when the answer is %s",
      async (_label, data) => {
        const client = new AlfredClient(config, auth);
        client._http.post = mockRequest(client, { status: 204, data });

        await expect(
          new Account(client).registerWebhook("https://hooks.example.com/a")
        ).rejects.toThrow(
          "Alfred did not confirm that the webhook URL was saved."
        );
      }
    );
  });

  describe("cloudInfo", () => {
    it("returns what a workspace caller gets", async () => {
      const client = new AlfredClient(config, auth);
      const answer = {
        company_id: "fb9268c7-0000-0000-0000-000000000000",
        metadata_templates: '[{"name":"invoice"}]',
      };
      client._http.get = mockRequest(client, { data: answer });

      const result = await new Account(client).cloudInfo();

      expect(result).toBe(answer);
      expect(JSON.parse(result?.metadata_templates ?? "[]")).toEqual([
        { name: "invoice" },
      ]);
      expect(client._http.get).toHaveBeenCalledWith("/api/company/cloudinfo");
    });

    it("passes the administrator's further settings through untouched", async () => {
      const client = new AlfredClient(config, auth);
      const answer = {
        company_id: "c",
        metadata_templates: "",
        web_hook_url: "https://hooks.example.com/alfred",
      };
      client._http.get = mockRequest(client, { data: answer });

      const result = await new Account(client).cloudInfo();

      expect(result?.web_hook_url).toBe("https://hooks.example.com/alfred");
    });

    it("returns null to an administrator when no settings exist", async () => {
      const client = new AlfredClient(config, auth);
      const answer: Awaited<ReturnType<Account["cloudInfo"]>> = null;
      client._http.get = mockRequest(client, { data: answer });

      await expect(new Account(client).cloudInfo()).resolves.toBeNull();
    });

    it("preserves an empty settings object for a workspace caller", async () => {
      const client = new AlfredClient(config, auth);
      const answer = {};
      client._http.get = mockRequest(client, { data: answer });

      await expect(new Account(client).cloudInfo()).resolves.toBe(answer);
    });
  });
});
