import FormData from "form-data";
import {
  escapeMultipartFilename,
  safeMimeType,
} from "../../src/utils/multipart";

describe("utils: multipart", () => {
  describe("escapeMultipartFilename", () => {
    it("leaves an ordinary name untouched", () => {
      expect(escapeMultipartFilename("Invoice 2026 (final).pdf")).toBe(
        "Invoice 2026 (final).pdf"
      );
      expect(escapeMultipartFilename("résumé ñ.pdf")).toBe("résumé ñ.pdf");
    });

    it("escapes quotes, line breaks and other control characters", () => {
      expect(escapeMultipartFilename('a"b.pdf')).toBe("a%22b.pdf");
      expect(escapeMultipartFilename("a\r\nb.pdf")).toBe("a%0D%0Ab.pdf");
      expect(escapeMultipartFilename("a\u0000b\u007f.pdf")).toBe(
        "a%00b%7F.pdf"
      );
    });

    it("keeps a hostile name inside the file's own header line", () => {
      const form = new FormData();
      form.append("file", Buffer.from("x"), {
        filename: escapeMultipartFilename(
          'a.pdf"; name="session_id\r\nX-Injected: 1'
        ),
        contentType: "application/pdf",
      });

      const body = form.getBuffer().toString();
      expect(body).not.toMatch(/^X-Injected:/m);
      // One field name only: the hostile name did not add a second one.
      expect(body.match(/; name="/g)).toHaveLength(1);
      expect(body).toContain(
        'filename="a.pdf%22; name=%22session_id%0D%0AX-Injected: 1"'
      );
    });
  });

  describe("safeMimeType", () => {
    it("returns undefined when no type is given", () => {
      expect(safeMimeType(undefined)).toBeUndefined();
      expect(safeMimeType(null)).toBeUndefined();
      expect(safeMimeType("")).toBeUndefined();
    });

    it("accepts well-formed types, with or without parameters", () => {
      for (const type of [
        "application/pdf",
        "image/svg+xml",
        "text/plain; charset=utf-8",
        'text/plain; charset="utf-8"',
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        'application/ld+json; profile="https://example.com/profile"',
        'multipart/mixed; boundary="a,b:c"',
        'text/plain; charset="utf-8"; format=flowed',
        'text/plain; note="a \\"quoted\\" word"',
      ]) {
        expect(safeMimeType(type)).toBe(type);
      }
    });

    it("refuses values that could add or end headers", () => {
      for (const type of [
        "application/pdf\r\nX-Evil: yes",
        "application/pdf\r\n\r\nprepended bytes",
        "application/pdf\n",
        "not a mime type",
        "application/",
        "/pdf",
        'text/plain; charset="a\r\nb"',
        'text/plain; charset="unterminated',
        'text/plain; charset="a"b"',
        "text/plain; =x",
        "text/plain;",
      ]) {
        expect(() => safeMimeType(type)).toThrow("not a valid MIME type");
      }
      expect(() => safeMimeType(42 as unknown as string)).toThrow(
        "not a valid MIME type"
      );
    });

    it("decides quickly on a very long hostile value", () => {
      // An odd number of quotes leaves the last value unterminated.
      const hostile = "a/b" + '; x="'.repeat(200001);
      const started = Date.now();
      expect(() => safeMimeType(hostile)).toThrow("not a valid MIME type");
      expect(Date.now() - started).toBeLessThan(500);
    });
  });
});
