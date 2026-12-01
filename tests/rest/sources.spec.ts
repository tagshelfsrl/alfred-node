import http from "http";
import { AddressInfo } from "net";
import Sources from "../../src/rest/sources";
import { BadRequestError } from "../../src/errors";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: sources", () => {
  it("lists the sources as Alfred sends them", async () => {
    const client = new AlfredClient(config, auth);
    const answer = [
      { id: "s1", source_name: "invoices-bucket" },
      { id: "s2", source_name: "" },
    ];
    client._http.get = mockRequest(client, { data: answer });

    const resp = await new Sources(client).getAll();

    expect(resp).toBe(answer);
    expect(client._http.get).toHaveBeenCalledWith("/api/source/list");
  });

  it("creates an AWS source with the API's field names", async () => {
    const client = new AlfredClient(config, auth);
    const answer = { id: "s1" };
    client._http.post = mockRequest(client, { data: answer, status: 202 });

    const resp = await new Sources(client).create({
      source_name: "invoices-bucket",
      type: "aws",
      access_key: "AKIAEXAMPLE",
      secret_key: "s3cr3t",
      region: "us-east-1",
    });

    expect(resp).toBe(answer);
    expect(client._http.post).toHaveBeenCalledWith("/api/source/create", {
      source_name: "invoices-bucket",
      type: "aws",
      account_name: undefined,
      access_key: "AKIAEXAMPLE",
      secret_key: "s3cr3t",
      region: "us-east-1",
    });
  });

  it("creates an Azure source and leaves out what it was not given", async () => {
    const client = new AlfredClient(config, auth);
    client._http.post = mockRequest(client, { data: { id: "s2" } });

    await new Sources(client).create({
      source_name: "az",
      type: "azure",
      account_name: "storageacct",
      access_key: "key==",
    });

    const body = (client._http.post as jest.Mock).mock.calls[0][1];
    expect(JSON.parse(JSON.stringify(body))).toEqual({
      source_name: "az",
      type: "azure",
      account_name: "storageacct",
      access_key: "key==",
    });
  });

  it("removes a source by name and resolves with nothing", async () => {
    const client = new AlfredClient(config, auth);
    client._http.delete = mockRequest(client, { data: "", status: 200 });

    const resp = await new Sources(client).remove("invoices-bucket");

    expect(resp).toBeUndefined();
    expect(client._http.delete).toHaveBeenCalledWith(
      "/api/source/remove/invoices-bucket"
    );
  });

  it("encodes the source name in the path", async () => {
    const client = new AlfredClient(config, auth);
    client._http.delete = mockRequest(client, { data: "" });

    await new Sources(client).remove("my bucket/../x?y#z");

    const url = (client._http.delete as jest.Mock).mock.calls[0][0];
    expect(url).toBe("/api/source/remove/my%20bucket%2F..%2Fx%3Fy%23z");
    expect(url.slice("/api/source/remove/".length)).not.toMatch(/[?/#]/);
  });

  it.each(["", "  ", undefined, null, 5])(
    "rejects a blank source name (%p) before any request",
    async (name) => {
      const client = new AlfredClient(config, auth);
      client._http.delete = jest.fn();

      await expect(new Sources(client).remove(name as any)).rejects.toThrow(
        "sourceName is required."
      );
      expect(client._http.delete).not.toHaveBeenCalled();
    }
  );

  it.each([".", ".."])(
    "rejects %p, which a URL would read as path navigation",
    async (name) => {
      const client = new AlfredClient(config, auth);
      client._http.delete = jest.fn();

      await expect(new Sources(client).remove(name)).rejects.toThrow(
        "sourceName is not a valid id."
      );
      expect(client._http.delete).not.toHaveBeenCalled();
    }
  );
});

describe("rest: sources.create and credentials", () => {
  const secrets = {
    access_key: "AKIA-ACCESS-CANARY-1",
    secret_key: "SECRET-CANARY-2",
  };
  let server: http.Server;
  let baseURL: string;
  let received: {
    url?: string;
    body: string;
    headers: http.IncomingHttpHeaders;
  };

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        received = { url: req.url, body, headers: req.headers };
        res.statusCode = 400;
        res.setHeader("Content-Type", "application/json");
        // What Alfred answers when the vault writer refuses a source.
        res.end(
          JSON.stringify({
            Message:
              "The request cannot be fulfilled due to bad syntax or bad data.",
          })
        );
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve())
    );
    baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise((resolve) => server.close(resolve)));

  it("sends the credentials in the body only, and a refusal does not repeat them", async () => {
    const client = new AlfredClient(
      Configuration.v1("staging", { baseURL }),
      auth
    );
    const spies = (["log", "info", "warn", "error", "debug"] as const).map(
      (name) => jest.spyOn(console, name).mockImplementation(() => undefined)
    );
    const warnings = jest.spyOn(process, "emitWarning");

    let error: unknown;
    try {
      await new Sources(client).create({
        source_name: "invoices-bucket",
        type: "aws",
        ...secrets,
        region: "us-east-1",
      });
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(BadRequestError);
    const refused = error as BadRequestError;
    expect(refused.status).toBe(400);

    // The credentials travelled in the body, not in the URL or the headers.
    expect(received.url).toBe("/api/source/create");
    expect(JSON.parse(received.body)).toMatchObject(secrets);
    expect(JSON.stringify(received.headers)).not.toContain(secrets.secret_key);

    // Nothing the error holds, and nothing the SDK printed, contains them.
    const everything = [
      refused.message,
      refused.url,
      JSON.stringify(refused.data),
      JSON.stringify(refused),
      refused.stack ?? "",
      ...spies.flatMap((spy) => spy.mock.calls.map((c) => JSON.stringify(c))),
      ...warnings.mock.calls.map((c) => JSON.stringify(c)),
    ].join("\n");
    for (const value of Object.values(secrets))
      expect(everything).not.toContain(value);

    spies.forEach((spy) => spy.mockRestore());
    warnings.mockRestore();
  });

  it("keeps no copy of the credentials on the instance", async () => {
    const client = new AlfredClient(config, auth);
    client._http.post = mockRequest(client, { data: { id: "s1" } });
    const sources = new Sources(client);

    await sources.create({
      source_name: "n",
      type: "digital_ocean",
      ...secrets,
      region: "nyc3",
    });

    expect(Object.keys(sources)).toEqual(["client"]);
    expect(
      JSON.stringify(Object.values(sources), (k, v) =>
        k === "client" ? undefined : v
      )
    ).not.toContain(secrets.secret_key);
  });
});
