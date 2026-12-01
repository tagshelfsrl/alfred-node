import Files, { parseContentDispositionFilename } from "../../src/rest/files";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";
import { resetDeprecationWarnings } from "../../src/utils/wire-names";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: files", () => {
  let client: AlfredClient;
  let files: Files;

  let warn: jest.SpyInstance;

  beforeEach(() => {
    client = new AlfredClient(config, auth);
    files = new Files(client);
    resetDeprecationWarnings();
    warn = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
  });

  afterEach(() => warn.mockRestore());

  it("should get file details", async () => {
    client._http.get = mockRequest(client, {
      data: {
        id: "123",
        file_name: "testfile",
        is_processing_unit: true,
        file_size: 103,
      },
    });

    const file = await files.get("123");

    expect(file).toEqual({
      id: "123",
      file_name: "testfile",
      is_processing_unit: true,
      file_size: 103,
    });
    expect(client._http.get).toHaveBeenCalledWith("api/file/detail/123");
  });

  it("should download a file", async () => {
    // Create a new TextEncoder
    const mockData = "test data";
    const mockHeaders = {
      "content-disposition": "attachment; filename=testfile.txt",
      "content-type": "text/plain",
    };

    client._http.get = mockRequest(client, {
      data: mockData,
      headers: mockHeaders,
      config: {
        responseType: "arraybuffer",
      },
    });

    const result = await files.download("123");

    // evaluate the result type.
    expect(result.buffer).toBeInstanceOf(Buffer);
    expect(result.original_name).toEqual("testfile.txt");
    expect(result.mimetype).toEqual("text/plain");
    expect(client._http.get).toHaveBeenCalledWith("api/file/download/123", {
      responseType: "arraybuffer",
    });
  });

  it("should upload a file with UploadFilePayload", async () => {
    const mockData = { file_id: "123" };
    const payload = {
      session_id: "session123",
      file: {
        buffer: Buffer.from("test data"),
        original_name: "testfile.txt",
        mimetype: "text/plain",
      },
    };
    client._http.post = mockRequest(client, { data: mockData });

    const result = await files.uploadFile(payload);

    expect(result).toEqual(mockData);
    expect(client._http.post).toHaveBeenCalledWith(
      "api/file/uploadfile",
      expect.anything(),
      expect.anything()
    );
  });

  it("uploadFile should send channel when given", async () => {
    client._http.post = mockRequest(client, { data: { file_id: "abc" } });

    const result = await files.uploadFile({
      session_id: "s1",
      channel: "api",
      file: {
        buffer: Buffer.from("x"),
        original_name: "a.txt",
        mimetype: "text/plain",
      },
    });

    expect(result).toEqual({ file_id: "abc" });
    const form = (client._http.post as jest.Mock).mock.calls[0][1];
    expect(form.getBuffer().toString()).toContain('name="channel"');
    expect(form.getBuffer().toString()).toContain("api");
  });

  it("uploadFile should send metadata as JSON with its keys untouched", async () => {
    client._http.post = mockRequest(client, { data: { file_id: "abc" } });

    await files.uploadFile({
      session_id: "s1",
      metadata: { invoiceId: 1, snake_key: "two" },
      file: {
        buffer: Buffer.from("x"),
        original_name: "a.txt",
        mimetype: "text/plain",
      },
    });

    const form = (client._http.post as jest.Mock).mock.calls[0][1];
    const body = form.getBuffer().toString();
    expect(body).toContain('name="metadata"');
    expect(body).toContain('{"invoiceId":1,"snake_key":"two"}');
    expect(body).not.toContain('name="channel"');
  });

  describe("upload", () => {
    const post = () => (client._http.post as jest.Mock).mock.calls[0];

    it("returns the created job", async () => {
      client._http.post = mockRequest(client, {
        data: { job_id: "j1", correlation_id: "c1", warnings: ["w"] },
      });

      const result = await files.upload({ url: "https://example.com/a.pdf" });

      expect(result).toEqual({
        job_id: "j1",
        correlation_id: "c1",
        warnings: ["w"],
      });
      expect(post()[0]).toBe("api/file/upload");
      expect(post()[1]).toEqual({ url: "https://example.com/a.pdf" });
    });

    it("sends the API's names for every option", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });
      const payload = {
        url: "u",
        urls: ["u1"],
        source: "s",
        container: "c",
        file_name: "f",
        file_names: ["f1"],
        merge: true,
        decompose: true,
        page_rotation: 90,
        metadata: { a: 1 },
        propagate_metadata: true,
        parent_file_prefix: "p",
        channel: "api",
        correlation_id: "corr",
        password: "pw",
        priority: "high" as const,
      };

      await files.upload(payload);

      expect(post()[1]).toEqual(payload);
      expect(warn).not.toHaveBeenCalled();
    });

    it.each([
      ["fileName", "file_name", "f"],
      ["fileNames", "file_names", ["f1"]],
      ["filename", "file_name", "f"],
      ["filenames", "file_names", ["f1"]],
      ["pageRotation", "page_rotation", 90],
      ["propagateMetadata", "propagate_metadata", true],
      ["parentFilePrefix", "parent_file_prefix", "p"],
      ["correlationId", "correlation_id", "corr"],
    ])(
      "still accepts the version 1 spelling %s, sends %s and warns",
      async (old, wire, value) => {
        client._http.post = mockRequest(client, { data: { job_id: "j1" } });

        await files.upload({ [old]: value } as any);

        expect(post()[1]).toEqual({ [wire]: value });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain(`"${old}"`);
        expect(warn.mock.calls[0][0]).toContain(`"${wire}"`);
        expect(warn.mock.calls[0][1]).toMatchObject({
          type: "DeprecationWarning",
        });
      }
    );

    it("lets the API's name win over a version 1 spelling", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({
        filename: "old",
        fileName: "older",
        file_name: "new",
        file_names: ["n"],
        filenames: ["o"],
      } as any);

      expect(post()[1]).toEqual({ file_name: "new", file_names: ["n"] });
    });

    it("forwards unknown names and leaves out undefined values", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({
        url: "u",
        bulk_id: "x",
        merge: undefined,
      } as any);

      expect(post()[1]).toEqual({ url: "u", bulk_id: "x" });
      expect(Object.keys(post()[1])).not.toContain("merge");
    });

    it("leaves metadata keys untouched and does not mutate the input", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });
      const payload = {
        url: "u",
        file_name: "f",
        propagate_metadata: true,
        metadata: { invoiceId: 1, snake_key: 2, fileName: "x" },
      };
      const copy = JSON.parse(JSON.stringify(payload));

      await files.upload(payload);

      expect(post()[1].metadata).toEqual({
        invoiceId: 1,
        snake_key: 2,
        fileName: "x",
      });
      expect(payload).toEqual(copy);
    });

    it("returns the answer without an empty warnings list", async () => {
      const answer = { job_id: "j1", correlation_id: "" };
      client._http.post = mockRequest(client, { data: answer });

      const result = await files.upload({ url: "u" });

      expect(result).toBe(answer);
      expect(result.warnings).toBeUndefined();
    });
  });

  describe("uploadFile with version 1 spellings", () => {
    const send = (payload: any) => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      return files.uploadFile(payload);
    };
    const sentBody = () =>
      (client._http.post as jest.Mock).mock.calls[0][1].getBuffer().toString();

    it("accepts sessionId and warns once", async () => {
      const payload = {
        sessionId: "s1",
        file: { buffer: Buffer.from("D"), original_name: "a.txt" },
      };

      await send(payload);
      await send(payload);

      expect(sentBody()).toContain('name="session_id"\r\n\r\ns1');
      const messages = warn.mock.calls.map((c) => c[0]);
      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('"sessionId"');
      expect(messages[0]).toContain('"session_id"');
    });

    it("accepts file.originalName and warns once, naming that option", async () => {
      const payload = {
        session_id: "s1",
        file: { buffer: Buffer.from("D"), originalName: "old.txt" },
      };

      await send(payload);
      await send(payload);

      expect(sentBody()).toContain('filename="old.txt"');
      const messages = warn.mock.calls.map((c) => c[0]);
      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain('"originalName"');
      expect(messages[0]).toContain('"original_name"');
    });

    it("lets the API's names win", async () => {
      await send({
        sessionId: "old",
        session_id: "new",
        file: {
          buffer: Buffer.from("D"),
          originalName: "old.txt",
          original_name: "new.txt",
        },
      });

      expect(sentBody()).toContain('name="session_id"\r\n\r\nnew');
      expect(sentBody()).toContain('filename="new.txt"');
    });

    it("does not change the caller's file object", async () => {
      const file = { buffer: Buffer.from("D"), originalName: "old.txt" };
      await send({ session_id: "s1", file });
      expect(Object.keys(file)).toEqual(["buffer", "originalName"]);
    });

    it("requires a session id and sends nothing without one", async () => {
      client._http.post = jest.fn();
      await expect(
        files.uploadFile({
          file: { buffer: Buffer.from("D"), original_name: "a.txt" },
        } as any)
      ).rejects.toThrow("session_id is required.");
      await expect(
        files.uploadFile({
          session_id: " ",
          file: { buffer: Buffer.from("D"), original_name: "a.txt" },
        } as any)
      ).rejects.toThrow("session_id is required.");
      expect(client._http.post).not.toHaveBeenCalled();
    });

    it("sends the multipart request to api/file/uploadfile and returns the answer", async () => {
      const answer = { file_id: "a" };
      client._http.post = mockRequest(client, { data: answer });

      const result = await files.uploadFile({
        session_id: "s1",
        file: {
          buffer: Buffer.from("D"),
          original_name: "a.txt",
          mimetype: "text/plain",
        },
      });

      expect(result).toBe(answer);
      const call = (client._http.post as jest.Mock).mock.calls[0];
      expect(call[0]).toBe("api/file/uploadfile");
      expect(String(call[2].headers["content-type"])).toContain(
        "multipart/form-data"
      );
    });
  });

  describe("getAll", () => {
    const page = { result: [], total: 0, is_empty: true };

    it("asks for the default page when given no options", async () => {
      client._http.get = mockRequest(client, { data: page });

      const result = await files.getAll();

      expect(result).toBe(page);
      expect(client._http.get).toHaveBeenCalledWith("api/file/all", {
        params: {},
      });
    });

    it("sends page as currentPage", async () => {
      client._http.get = mockRequest(client, { data: page });
      await files.getAll({ page: 3 });
      expect(client._http.get).toHaveBeenCalledWith("api/file/all", {
        params: { currentPage: 3 },
      });
    });

    it("sends page_size as pageSize", async () => {
      client._http.get = mockRequest(client, { data: page });
      await files.getAll({ page_size: 50 });
      expect(client._http.get).toHaveBeenCalledWith("api/file/all", {
        params: { pageSize: 50 },
      });
    });

    it("sends both together and returns the items as Alfred sent them", async () => {
      const answer = {
        result: [{ id: "f1", file_name: "a.pdf", status: "finished" }],
        total: 41,
        is_empty: false,
      };
      client._http.get = mockRequest(client, { data: answer });

      const result = await files.getAll({ page: 2, page_size: 25 });

      expect(client._http.get).toHaveBeenCalledWith("api/file/all", {
        params: { currentPage: 2, pageSize: 25 },
      });
      expect(result).toEqual(answer);
    });
  });

  describe("getEvents and getVersions", () => {
    it("lists the events of a file", async () => {
      const events = [
        {
          id: "e1",
          creation_date: "2026-11-01T10:00:00Z",
          update_date: "2026-11-01T10:00:00Z",
          file_id: "f1",
          event_name: "alfred_event_file_status_update",
          event_envelope: "{}",
          sent_to_event_broker: true,
          sent_to_web_hook: false,
        },
      ];
      client._http.get = mockRequest(client, { data: events });

      const result = await files.getEvents("f1");

      expect(result).toEqual(events);
      expect(client._http.get).toHaveBeenCalledWith("api/file/events/f1");
    });

    it("lists the versions of a file", async () => {
      const versions = [
        {
          id: "v1",
          update_date: "2026-11-01T10:00:00Z",
          creation_date: "2026-11-01T10:00:00Z",
          file_log_id: "l1",
          content: "Total due",
          rotate: 0,
          orientation: 0,
        },
      ];
      client._http.get = mockRequest(client, { data: versions });

      const result = await files.getVersions("f1");

      expect(result).toEqual(versions);
      expect(client._http.get).toHaveBeenCalledWith("api/file/versions/f1");
    });
  });

  describe("share", () => {
    it("sends the options as the API names them", async () => {
      const answer = { file_id: "f1", share_url: "https://x/y" };
      client._http.post = mockRequest(client, { data: answer });
      const options = {
        length: 3600,
        always_use_last_version: false,
        short_url: false,
      };

      const result = await files.share("f1", options);

      expect(result).toBe(answer);
      expect(client._http.post).toHaveBeenCalledWith(
        "api/file/share/f1",
        options
      );
    });

    it("can ask for a link that never expires", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.share("f1", { does_not_expire: true });
      expect(client._http.post).toHaveBeenCalledWith("api/file/share/f1", {
        does_not_expire: true,
      });
    });

    it("sends an empty body when given no options", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.share("f1");
      expect(client._http.post).toHaveBeenCalledWith("api/file/share/f1", {});
    });
  });

  describe("changeType", () => {
    it("sends tag_id in the body", async () => {
      const answer = { id: "f1", tag_id: "t1" };
      client._http.post = mockRequest(client, { data: answer });

      const result = await files.changeType("f1", "t1");

      expect(result).toBe(answer);
      expect(client._http.post).toHaveBeenCalledWith("api/file/f1/tag", {
        tag_id: "t1",
      });
    });

    it.each(["", " ", ".", ".."])(
      "rejects the document type id %p before any request",
      async (id) => {
        client._http.post = jest.fn();
        await expect(files.changeType("f1", id)).rejects.toThrow(/tagId is/);
        expect(client._http.post).not.toHaveBeenCalled();
      }
    );
  });

  describe("reextract", () => {
    it("posts with no query by default", async () => {
      const answer = { id: "f1", request_review: false };
      client._http.post = mockRequest(client, { data: answer });

      const result = await files.reextract("f1");

      expect(result).toBe(answer);
      expect(client._http.post).toHaveBeenCalledWith(
        "api/file/reextract/f1",
        undefined,
        { params: {} }
      );
    });

    it("sends request_review as requestReview", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.reextract("f1", { request_review: true });
      expect(client._http.post).toHaveBeenCalledWith(
        "api/file/reextract/f1",
        undefined,
        { params: { requestReview: true } }
      );
    });

    it("sends false when asked to", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.reextract("f1", { request_review: false });
      expect((client._http.post as jest.Mock).mock.calls[0][2].params).toEqual({
        requestReview: false,
      });
    });
  });

  describe("reprocess", () => {
    const params = () =>
      (client._http.post as jest.Mock).mock.calls[0][2].params;

    it("posts with no query by default", async () => {
      const answer = { id: "f1", skip_cache: false, request_review: false };
      client._http.post = mockRequest(client, { data: answer });

      const result = await files.reprocess("f1");

      expect(result).toBe(answer);
      expect((client._http.post as jest.Mock).mock.calls[0][0]).toBe(
        "api/file/reprocess/f1"
      );
      expect(params()).toEqual({});
    });

    it("sends skip_cache as skipCache", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.reprocess("f1", { skip_cache: true });
      expect(params()).toEqual({ skipCache: true });
    });

    it("sends request_review as requestReview", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.reprocess("f1", { request_review: true });
      expect(params()).toEqual({ requestReview: true });
    });

    it("sends both together", async () => {
      client._http.post = mockRequest(client, { data: {} });
      await files.reprocess("f1", { skip_cache: false, request_review: true });
      expect(params()).toEqual({ skipCache: false, requestReview: true });
    });
  });

  describe("ids in the path of the new methods", () => {
    const hostile = "../../job/all?page=1#";
    const encoded = "..%2F..%2Fjob%2Fall%3Fpage%3D1%23";
    const calls: [string, (id: string) => Promise<unknown>, string][] = [
      ["getEvents", (id) => files.getEvents(id), "api/file/events/"],
      ["getVersions", (id) => files.getVersions(id), "api/file/versions/"],
      ["share", (id) => files.share(id), "api/file/share/"],
      ["changeType", (id) => files.changeType(id, "t"), "api/file/"],
      ["reextract", (id) => files.reextract(id), "api/file/reextract/"],
      ["reprocess", (id) => files.reprocess(id), "api/file/reprocess/"],
    ];

    it.each(calls)("%s encodes the id", async (_name, call, prefix) => {
      client._http.get = mockRequest(client, { data: [] });
      client._http.post = mockRequest(client, { data: {} });
      await call(hostile);
      const mock = [client._http.get, client._http.post].find(
        (m) => (m as jest.Mock).mock.calls.length > 0
      ) as jest.Mock;
      const url: string = mock.mock.calls[0][0];
      expect(url.startsWith(`${prefix}${encoded}`)).toBe(true);
      expect(url.slice(prefix.length).split("/")[0]).not.toMatch(/[?#]/);
    });

    it.each(calls)("%s rejects blank, . and ..", async (_name, call) => {
      client._http.get = jest.fn();
      client._http.post = jest.fn();
      for (const id of ["", "  ", undefined, ".", ".."]) {
        await expect(call(id as any)).rejects.toThrow(/fileId is/);
      }
      expect(client._http.get).not.toHaveBeenCalled();
      expect(client._http.post).not.toHaveBeenCalled();
    });
  });

  describe("parseContentDispositionFilename", () => {
    it("reads a plain name", () => {
      expect(
        parseContentDispositionFilename("attachment; filename=report.pdf")
      ).toBe("report.pdf");
    });
    it("reads a quoted name with spaces", () => {
      expect(
        parseContentDispositionFilename('attachment; filename="my report.pdf"')
      ).toBe("my report.pdf");
    });
    it("unescapes quotes", () => {
      expect(
        parseContentDispositionFilename('attachment; filename="a\\"b.pdf"')
      ).toBe('a"b.pdf');
    });
    it("reads the RFC 5987 form", () => {
      expect(
        parseContentDispositionFilename(
          "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf"
        )
      ).toBe("résumé.pdf");
    });
    it("prefers the starred form when both are present", () => {
      expect(
        parseContentDispositionFilename(
          "attachment; filename=\"resume.pdf\"; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf"
        )
      ).toBe("résumé.pdf");
    });
    it("stops at a semicolon", () => {
      expect(
        parseContentDispositionFilename(
          "attachment; filename=report.pdf; size=123"
        )
      ).toBe("report.pdf");
    });
    it("returns an empty string when the header is missing", () => {
      expect(parseContentDispositionFilename(undefined)).toBe("");
      expect(parseContentDispositionFilename("attachment")).toBe("");
    });
  });

  it("download falls back when headers are missing", async () => {
    client._http.get = mockRequest(client, { data: "x", headers: {} });

    const result = await files.download("1");

    expect(result.original_name).toBe("");
    expect(result.mimetype).toBe("application/octet-stream");
  });

  describe("ids in the request path", () => {
    const hostile = "../../job/all?page=1#";
    const encoded = "..%2F..%2Fjob%2Fall%3Fpage%3D1%23";

    it("get encodes the id", async () => {
      client._http.get = mockRequest(client, { data: { id: "x" } });
      await files.get(hostile);
      const url = (client._http.get as jest.Mock).mock.calls[0][0];
      expect(url).toBe(`api/file/detail/${encoded}`);
      expect(url.slice("api/file/detail/".length)).not.toMatch(/[?/#]/);
    });

    it("download encodes the id", async () => {
      client._http.get = mockRequest(client, { data: "x", headers: {} });
      await files.download(hostile);
      const url = (client._http.get as jest.Mock).mock.calls[0][0];
      expect(url).toBe(`api/file/download/${encoded}`);
      expect(url.slice("api/file/download/".length)).not.toMatch(/[?/#]/);
    });

    it.each(
      [
        ["", " \t"],
        [undefined, null],
      ].flat()
    )(
      "get and download reject a blank id (%p) before any request",
      async (id) => {
        client._http.get = jest.fn();
        await expect(files.get(id as any)).rejects.toThrow(
          "fileId is required."
        );
        await expect(files.download(id as any)).rejects.toThrow(
          "fileId is required."
        );
        expect(client._http.get).not.toHaveBeenCalled();
      }
    );

    it("rejects a non-string id", async () => {
      client._http.get = jest.fn();
      await expect(files.get(5 as any)).rejects.toThrow("fileId is required.");
      expect(client._http.get).not.toHaveBeenCalled();
    });

    it.each([".", ".."])(
      "get and download reject %p, which a URL would read as path navigation",
      async (id) => {
        client._http.get = jest.fn();
        await expect(files.get(id)).rejects.toThrow(
          "fileId is not a valid id."
        );
        await expect(files.download(id)).rejects.toThrow(
          "fileId is not a valid id."
        );
        expect(client._http.get).not.toHaveBeenCalled();
      }
    );
  });

  describe("encoded words in the file name", () => {
    const name = (cd: string) => parseContentDispositionFilename(cd);
    const b64 = (text: string) => Buffer.from(text, "utf8").toString("base64");

    it("decodes the form .NET writes for a non-ASCII name (base64)", () => {
      expect(
        name(`attachment; filename="=?utf-8?B?${b64("résumé 日本.pdf")}?="`)
      ).toBe("résumé 日本.pdf");
    });
    it("decodes an unquoted encoded word and a capital charset and B", () => {
      expect(name(`attachment; filename==?UTF-8?B?${b64("é.pdf")}?=`)).toBe(
        "é.pdf"
      );
    });
    it("decodes the Q encoding, with _ as a space", () => {
      expect(
        name('attachment; filename="=?utf-8?Q?r=C3=A9sum=C3=A9_final.pdf?="')
      ).toBe("résumé final.pdf");
      expect(name('attachment; filename="=?utf-8?q?a=2Db.pdf?="')).toBe(
        "a-b.pdf"
      );
    });
    it("decodes other charsets the runtime knows", () => {
      expect(name('attachment; filename="=?iso-8859-1?Q?caf=E9.pdf?="')).toBe(
        "café.pdf"
      );
    });
    it("joins consecutive encoded words", () => {
      expect(
        name(
          `attachment; filename="=?utf-8?B?${b64("a é")}?= =?utf-8?B?${b64(
            "b.pdf"
          )}?="`
        )
      ).toBe("a éb.pdf");
    });
    it("leaves a value that is not only encoded words as it is", () => {
      expect(name('attachment; filename="x =?utf-8?B?YQ==?= y.pdf"')).toBe(
        "x =?utf-8?B?YQ==?= y.pdf"
      );
      expect(name('attachment; filename="plain.pdf"')).toBe("plain.pdf");
      expect(name('attachment; filename="=?broken"')).toBe("=?broken");
    });
    it("leaves a word with an unknown charset or invalid bytes as it is", () => {
      expect(name('attachment; filename="=?x-nope?B?YQ==?="')).toBe(
        "=?x-nope?B?YQ==?="
      );
      expect(name('attachment; filename="=?utf-8?Q?=FF=FE.pdf?="')).toBe(
        "=?utf-8?Q?=FF=FE.pdf?="
      );
    });
    it("still returns a bare name with no control characters", () => {
      expect(
        name(
          `attachment; filename="=?utf-8?B?${b64("../../etc/pa\u0000ss")}?="`
        )
      ).toBe("pass");
      expect(
        name(`attachment; filename="=?utf-8?B?${b64("..\\..\\x.exe")}?="`)
      ).toBe("x.exe");
    });
    it("download decodes the name", async () => {
      client._http.get = mockRequest(client, {
        data: "x",
        headers: {
          "content-disposition": `attachment; filename="=?utf-8?B?${b64(
            "é.pdf"
          )}?="`,
        },
      });
      expect((await files.download("1")).original_name).toBe("é.pdf");
    });
  });

  describe("download file names", () => {
    const name = (cd: string) => parseContentDispositionFilename(cd);

    it("drops folders from an encoded name", () => {
      expect(
        name("attachment; filename*=UTF-8''..%2F..%2F.ssh%2Fauthorized_keys")
      ).toBe("authorized_keys");
    });
    it("treats a backslash as a separator", () => {
      expect(name('attachment; filename="..\\..\\evil.exe"')).toBe("evil.exe");
    });
    it("treats an escaped backslash as a separator", () => {
      expect(name('attachment; filename="..\\\\..\\\\evil.exe"')).toBe(
        "evil.exe"
      );
    });
    it("drops a Windows drive path", () => {
      expect(name('attachment; filename="C:\\Users\\x\\a.pdf"')).toBe("a.pdf");
    });
    it("removes NUL and line breaks", () => {
      const result = name("attachment; filename*=UTF-8''a%00b%0D%0Ac.pdf");
      expect(result).toBe("abc.pdf");
      expect(result).not.toMatch(/[\x00-\x1f\x7f]/);
      expect(name("attachment; filename*=UTF-8''a%7Fb.pdf")).toBe("ab.pdf");
    });
    it("removes control characters that would leave a dot name", () => {
      expect(name("attachment; filename*=UTF-8''.%00.")).toBe("");
    });
    it("returns an empty string for dot names and separators only", () => {
      expect(name("attachment; filename=.")).toBe("");
      expect(name("attachment; filename=..")).toBe("");
      expect(name("attachment; filename*=UTF-8''..%2F..")).toBe("");
      expect(name('attachment; filename=" ../ "')).toBe("");
      expect(name('attachment; filename="/"')).toBe("");
      expect(name('attachment; filename="\\\\"')).toBe("");
      expect(name('attachment; filename="   "')).toBe("");
      expect(name('attachment; filename="a/"')).toBe("");
    });
    it("trims the name", () => {
      expect(name('attachment; filename="  a.pdf  "')).toBe("a.pdf");
    });
    it("keeps ordinary names unchanged", () => {
      expect(name('attachment; filename="My Report (final) v1.2.pdf"')).toBe(
        "My Report (final) v1.2.pdf"
      );
      expect(name("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf")).toBe(
        "résumé.pdf"
      );
      expect(name("attachment; filename=.hidden")).toBe(".hidden");
      expect(name("attachment; filename=a..b.txt")).toBe("a..b.txt");
    });
    it("download returns the bare name", async () => {
      client._http.get = mockRequest(client, {
        data: "x",
        headers: {
          "content-disposition": "attachment; filename*=UTF-8''..%2Fa.pdf",
        },
      });
      expect((await files.download("1")).original_name).toBe("a.pdf");
    });
  });

  describe("uploadFile file name and type", () => {
    const upload = (file: any) =>
      files.uploadFile({
        session_id: "s1",
        file: { buffer: Buffer.from("DATA"), ...file },
      });
    const sentBody = () =>
      (client._http.post as jest.Mock).mock.calls[0][1].getBuffer().toString();

    it("keeps a hostile file name inside its own header line", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({
        original_name: 'a.pdf"; name="session_id\r\nX-Injected: 1',
        mimetype: "application/pdf",
      });
      const body = sentBody();
      const header = body
        .split("\r\n")
        .find((l: string) => l.includes("filename="));
      expect(header).toBe(
        'Content-Disposition: form-data; name="file"; filename="a.pdf%22; name=%22session_id%0D%0AX-Injected: 1"'
      );
      expect(body).not.toContain("\r\nX-Injected");
      expect(body.match(/name="session_id"/g)).toHaveLength(1);
    });

    it("rejects a malformed MIME type before any request", async () => {
      client._http.post = jest.fn();
      await expect(
        upload({
          original_name: "a.pdf",
          mimetype: "application/pdf\r\n\r\nINJECTED",
        })
      ).rejects.toThrow("not a valid MIME type");
      expect(client._http.post).not.toHaveBeenCalled();
    });

    it("leaves a normal upload unchanged", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({
        original_name: "My Report (1).pdf",
        mimetype: "application/pdf",
      });
      const body = sentBody();
      expect(body).toContain(
        'Content-Disposition: form-data; name="file"; filename="My Report (1).pdf"\r\nContent-Type: application/pdf\r\n\r\nDATA'
      );
    });

    it("lets form-data pick a type when none is given", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({ original_name: "a.txt" });
      expect(sentBody()).toContain("Content-Type: text/plain");
    });
  });
});
