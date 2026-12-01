import FormData from "form-data";
import Classifications from "../../src/rest/classifications";
import { mockRequest } from "../mock-utils";
import { AlfredClient, Configuration } from "../../src";
import { resetDeprecationWarnings } from "../../src/utils/wire-names";

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

const tags = [
  {
    name: "Invoice",
    description: "A bill for goods or services",
    threshold: 0.5,
  },
  { name: "Receipt", description: "Proof of a completed payment" },
];

const queued = {
  id: "c1",
  file_id: "f1",
  status: "queued",
  created_at: "2026-11-26T16:34:41.94Z",
  correlation_id: "",
  text_truncated: false,
};

const rawForm = (client: AlfredClient, call = 0): string =>
  ((client._http.post as jest.Mock).mock.calls[call][1] as FormData)
    .getBuffer()
    .toString();

describe("rest: classifications", () => {
  let client: AlfredClient;
  let classifications: Classifications;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    resetDeprecationWarnings();
    warn = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
    client = new AlfredClient(config, auth);
    classifications = new Classifications(client);
  });

  afterEach(() => warn.mockRestore());

  describe("create", () => {
    it("sends the request in wire names and returns the answer as received", async () => {
      client._http.post = mockRequest(client, { data: queued });

      const result = await classifications.create({
        tags,
        text: "Invoice 123",
        file_name: "a.txt",
        correlation_id: "corr",
      });

      expect(client._http.post).toHaveBeenCalledWith("api/classify", {
        tags,
        text: "Invoice 123",
        file_name: "a.txt",
        correlation_id: "corr",
      });
      expect(result).toEqual(queued);
      expect(warn).not.toHaveBeenCalled();
    });

    it("does not send options that were not given", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await classifications.create({ tags, text: "hello" });

      const body = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(Object.keys(body).sort()).toEqual(["tags", "text"]);
    });

    it("sends each option alone", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await classifications.create({ tags, text: "t", file_name: "n" });
      await classifications.create({ tags, text: "t", correlation_id: "c" });

      const calls = (client._http.post as jest.Mock).mock.calls;
      expect(calls[0][1]).toEqual({ tags, text: "t", file_name: "n" });
      expect(calls[1][1]).toEqual({ tags, text: "t", correlation_id: "c" });
    });

    it("keeps the version 1 spellings working, with one warning each", async () => {
      client._http.post = mockRequest(client, { data: queued });
      const old = {
        tags,
        text: "t",
        fileName: "n.txt",
        correlationId: "c",
      } as never;

      await classifications.create(old);
      await classifications.create(old);

      const calls = (client._http.post as jest.Mock).mock.calls;
      expect(calls[0][1]).toEqual({
        tags,
        text: "t",
        file_name: "n.txt",
        correlation_id: "c",
      });
      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn.mock.calls.map((c) => c[0]).join("\n")).toContain(
        'Use "file_name"'
      );
      expect(warn.mock.calls.map((c) => c[0]).join("\n")).toContain(
        'Use "correlation_id"'
      );
    });

    it("sends the keys of a criterion unchanged", async () => {
      client._http.post = mockRequest(client, { data: queued });
      const odd = [{ name: "a_b", description: "x", Extra_Key: 1 }, tags[1]];

      await classifications.create({ tags: odd as never, text: "t" });

      const body = (client._http.post as jest.Mock).mock.calls[0][1];
      expect(body.tags[0]).toEqual({
        name: "a_b",
        description: "x",
        Extra_Key: 1,
      });
    });
  });

  describe("createFromFile", () => {
    it("sends a multipart body with the file, the criteria and the reference", async () => {
      client._http.post = mockRequest(client, { data: queued });

      const result = await classifications.createFromFile({
        file: {
          buffer: Buffer.from("file-bytes"),
          original_name: "doc.pdf",
          mimetype: "application/pdf",
        },
        tags,
        correlation_id: "corr-1",
      });

      const [url, form, opts] = (client._http.post as jest.Mock).mock.calls[0];
      expect(url).toBe("api/classify");
      expect(form).toBeInstanceOf(FormData);
      const raw = rawForm(client);
      expect(raw).toContain('name="file"; filename="doc.pdf"');
      expect(raw).toContain("Content-Type: application/pdf");
      expect(raw).toContain("file-bytes");
      expect(raw).toContain('name="tags"');
      expect(raw).toContain(JSON.stringify(tags));
      expect(raw).toContain('name="correlation_id"');
      expect(raw).toContain("corr-1");
      expect(opts.headers["content-type"]).toContain("multipart/form-data");
      expect(result).toEqual(queued);
      expect(warn).not.toHaveBeenCalled();
    });

    it("leaves out the reference when not given, and the type when not given", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await classifications.createFromFile({
        file: { buffer: Buffer.from("x"), original_name: "a.txt" },
        tags,
      });

      const raw = rawForm(client);
      expect(raw).not.toContain("correlation_id");
      expect(raw).toContain('filename="a.txt"');
    });

    it("accepts the version 1 spellings, with a warning", async () => {
      client._http.post = mockRequest(client, { data: queued });
      const old = {
        file: { buffer: Buffer.from("x"), originalName: "old.pdf" },
        tags,
        correlationId: "c-old",
      } as never;

      await classifications.createFromFile(old);

      const raw = rawForm(client);
      expect(raw).toContain('filename="old.pdf"');
      expect(raw).toContain('name="correlation_id"');
      expect(raw).toContain("c-old");
      const messages = warn.mock.calls.map((c) => c[0]).join("\n");
      expect(messages).toContain('Use "original_name"');
      expect(messages).toContain('Use "correlation_id"');
    });

    it("warns only once for each old spelling", async () => {
      client._http.post = mockRequest(client, { data: queued });
      const old = {
        file: { buffer: Buffer.from("x"), originalName: "old.pdf" },
        tags,
      } as never;

      await classifications.createFromFile(old);
      await classifications.createFromFile(old);

      expect(warn).toHaveBeenCalledTimes(1);
    });

    it("prefers the new spelling when both are given", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await classifications.createFromFile({
        file: {
          buffer: Buffer.from("x"),
          original_name: "new.pdf",
          originalName: "old.pdf",
        },
        tags,
      } as never);

      expect(rawForm(client)).toContain('filename="new.pdf"');
    });

    it("throws without a request when the buffer or the name is missing", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await expect(
        classifications.createFromFile({
          file: { original_name: "a.pdf" } as never,
          tags,
        })
      ).rejects.toThrow("file.buffer is required.");
      await expect(
        classifications.createFromFile({ tags } as never)
      ).rejects.toThrow("file.buffer is required.");
      await expect(
        classifications.createFromFile({
          file: { buffer: Buffer.from("x"), original_name: "" },
          tags,
        })
      ).rejects.toThrow("file.original_name is required");
      await expect(
        classifications.createFromFile({
          file: { buffer: Buffer.from("x") } as never,
          tags,
        })
      ).rejects.toThrow("file.original_name is required");
      expect(client._http.post).not.toHaveBeenCalled();
    });

    it("keeps a hostile file name inside the file part's header line", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await classifications.createFromFile({
        file: {
          buffer: Buffer.from("x"),
          original_name: 'a.pdf"; name="session_id\r\nX-Injected: 1',
        },
        tags,
      });

      const raw = rawForm(client);
      expect(raw.split("\r\n").some((l) => l.startsWith("X-Injected"))).toBe(
        false
      );
      expect(raw.match(/; name="file"/g)).toHaveLength(1);
      expect(raw).not.toContain('name="session_id"');
      expect(raw).toContain(
        'filename="a.pdf%22; name=%22session_id%0D%0AX-Injected: 1"'
      );
    });

    it("rejects a malformed MIME type before any request", async () => {
      client._http.post = mockRequest(client, { data: queued });

      await expect(
        classifications.createFromFile({
          file: {
            buffer: Buffer.from("x"),
            original_name: "a.pdf",
            mimetype: "application/pdf\r\n\r\nINJECTED",
          },
          tags,
        })
      ).rejects.toThrow("MIME");
      expect(client._http.post).not.toHaveBeenCalled();
    });
  });

  describe("get", () => {
    it("reads a completed classification as received", async () => {
      const answer = {
        ...queued,
        status: "completed",
        completed_at: "2026-11-26T16:34:45Z",
        result: {
          class: "",
          score: 0.2,
          below_threshold: true,
          predictions: [{ class: "Invoice", score: 0.2 }],
          model: "zero",
          reason: "no_match",
          answered: "Other",
        },
        input: { kind: "file", bytes: 10, pages: 1, mode: "native_text" },
      };
      client._http.get = mockRequest(client, { data: answer });

      const result = await classifications.get("a b/1");

      expect(client._http.get).toHaveBeenCalledWith("api/classify/a%20b%2F1");
      expect(result).toBe(answer);
    });

    it("reads a failed classification", async () => {
      const answer = {
        ...queued,
        status: "failed",
        completed_at: "2026-11-26T16:34:45Z",
        error: { code: "canceled", message: "The job was canceled." },
      };
      client._http.get = mockRequest(client, { data: answer });

      const result = await classifications.get("c1");

      expect(client._http.get).toHaveBeenCalledWith("api/classify/c1");
      expect(result).toEqual(answer);
    });

    it("throws on a blank id", async () => {
      client._http.get = mockRequest(client, { data: {} });

      await expect(classifications.get("  ")).rejects.toThrow(
        "classificationId is required."
      );
      expect(client._http.get).not.toHaveBeenCalled();
    });

    it.each([".", ".."])(
      "throws on %p, which a URL would read as path navigation",
      async (id) => {
        client._http.get = mockRequest(client, { data: {} });

        await expect(classifications.get(id)).rejects.toThrow(
          "classificationId is not a valid id."
        );
        expect(client._http.get).not.toHaveBeenCalled();
      }
    );

    it.each(["a/b", "a?x=1", "a#b"])(
      "encodes %p so it stays one path segment",
      async (id) => {
        client._http.get = mockRequest(client, { data: {} });

        await classifications.get(id);

        expect(client._http.get).toHaveBeenCalledWith(
          `api/classify/${encodeURIComponent(id)}`
        );
      }
    );
  });

  it("is the same instance on repeated access", () => {
    expect(client.classifications).toBe(client.classifications);
    expect(client.classifications).toBeInstanceOf(Classifications);
  });
});
