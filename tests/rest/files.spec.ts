import Files, { parseContentDispositionFilename } from "../../src/rest/files";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

describe("rest: files", () => {
  let client: AlfredClient;
  let files: Files;

  beforeEach(() => {
    client = new AlfredClient(config, auth);
    files = new Files(client);
  });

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
      fileName: "testfile",
      isProcessingUnit: true,
      fileSize: 103,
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
    expect(result.originalName).toEqual("testfile.txt");
    expect(result.mimetype).toEqual("text/plain");
    expect(client._http.get).toHaveBeenCalledWith("api/file/download/123", {
      responseType: "arraybuffer",
    });
  });

  it("should upload a file with UploadFilePayload", async () => {
    const mockData = { fileId: "123" };
    const payload = {
      sessionId: "session123",
      file: {
        buffer: Buffer.from("test data"),
        originalName: "testfile.txt",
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
      sessionId: "s1",
      channel: "api",
      file: {
        buffer: Buffer.from("x"),
        originalName: "a.txt",
        mimetype: "text/plain",
      },
    });

    expect(result).toEqual({ fileId: "abc" });
    const form = (client._http.post as jest.Mock).mock.calls[0][1];
    expect(form.getBuffer().toString()).toContain('name="channel"');
    expect(form.getBuffer().toString()).toContain("api");
  });

  it("uploadFile should send metadata as JSON with its keys untouched", async () => {
    client._http.post = mockRequest(client, { data: { file_id: "abc" } });

    await files.uploadFile({
      sessionId: "s1",
      metadata: { invoiceId: 1, snake_key: "two" },
      file: {
        buffer: Buffer.from("x"),
        originalName: "a.txt",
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
        jobId: "j1",
        correlationId: "c1",
        warnings: ["w"],
      });
      expect(post()[0]).toBe("api/file/upload");
      expect(post()[1]).toEqual({ url: "https://example.com/a.pdf" });
    });

    it("sends snake_case names for every mapped field", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({
        url: "u",
        urls: ["u1"],
        source: "s",
        container: "c",
        fileName: "f",
        fileNames: ["f1"],
        merge: true,
        decompose: true,
        pageRotation: 90,
        metadata: { a: 1 },
        propagateMetadata: true,
        parentFilePrefix: "p",
        channel: "api",
        correlationId: "corr",
        password: "pw",
        priority: "high",
      });

      expect(post()[1]).toEqual({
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
        priority: "high",
      });
    });

    it("maps the deprecated filename and filenames", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({ filename: "f", filenames: ["a", "b"] });

      expect(post()[1]).toEqual({ file_name: "f", file_names: ["a", "b"] });
    });

    it("lets the new spelling win over the deprecated one", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({
        filename: "old",
        fileName: "new",
        fileNames: ["n"],
        filenames: ["o"],
      });

      expect(post()[1]).toEqual({ file_name: "new", file_names: ["n"] });
    });

    it("forwards unknown keys and leaves out undefined values", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });

      await files.upload({
        url: "u",
        parent_file_prefix: "x",
        propagateMetadata: undefined,
      } as any);

      expect(post()[1]).toEqual({ url: "u", parent_file_prefix: "x" });
      expect(Object.keys(post()[1])).not.toContain("propagate_metadata");
    });

    it("leaves metadata keys untouched and does not mutate the input", async () => {
      client._http.post = mockRequest(client, { data: { job_id: "j1" } });
      const payload = {
        url: "u",
        fileName: "f",
        propagateMetadata: true,
        metadata: { invoiceId: 1, snake_key: 2 },
      };
      const copy = JSON.parse(JSON.stringify(payload));

      await files.upload(payload);

      expect(post()[1].metadata).toEqual({ invoiceId: 1, snake_key: 2 });
      expect(payload).toEqual(copy);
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

    expect(result.originalName).toBe("");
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
      expect((await files.download("1")).originalName).toBe("a.pdf");
    });
  });

  describe("uploadFile file name and type", () => {
    const upload = (file: any) =>
      files.uploadFile({
        sessionId: "s1",
        file: { buffer: Buffer.from("DATA"), ...file },
      });
    const sentBody = () =>
      (client._http.post as jest.Mock).mock.calls[0][1].getBuffer().toString();

    it("keeps a hostile file name inside its own header line", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({
        originalName: 'a.pdf"; name="session_id\r\nX-Injected: 1',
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
          originalName: "a.pdf",
          mimetype: "application/pdf\r\n\r\nINJECTED",
        })
      ).rejects.toThrow("not a valid MIME type");
      expect(client._http.post).not.toHaveBeenCalled();
    });

    it("leaves a normal upload unchanged", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({
        originalName: "My Report (1).pdf",
        mimetype: "application/pdf",
      });
      const body = sentBody();
      expect(body).toContain(
        'Content-Disposition: form-data; name="file"; filename="My Report (1).pdf"\r\nContent-Type: application/pdf\r\n\r\nDATA'
      );
    });

    it("lets form-data pick a type when none is given", async () => {
      client._http.post = mockRequest(client, { data: { file_id: "a" } });
      await upload({ originalName: "a.txt" });
      expect(sentBody()).toContain("Content-Type: text/plain");
    });
  });
});
