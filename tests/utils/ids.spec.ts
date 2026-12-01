import { pathId, requireId } from "../../src/utils/ids";

describe("utils: ids", () => {
  describe("pathId", () => {
    it("returns an ordinary id unchanged", () => {
      expect(pathId("3fa85f64-5717-4562-b3fc-2c963f66afa6", "fileId")).toBe(
        "3fa85f64-5717-4562-b3fc-2c963f66afa6"
      );
    });

    it("encodes the characters that would change the endpoint", () => {
      const encoded = pathId("../../job/all?page=1#", "fileId");

      expect(encoded).toBe("..%2F..%2Fjob%2Fall%3Fpage%3D1%23");
      expect(encoded).not.toMatch(/[?/#]/);
    });

    it.each(["", "   ", undefined, null, 5, {}])(
      "refuses %p as missing, naming the parameter",
      (value) => {
        expect(() => pathId(value as any, "jobId")).toThrow(
          "jobId is required."
        );
      }
    );

    it.each([".", ".."])("refuses %p, which a URL reads as navigation", (value) => {
      expect(() => pathId(value, "sessionId")).toThrow(
        "sessionId is not a valid id."
      );
    });
  });

  describe("requireId", () => {
    it("returns the id as it was given, not encoded", () => {
      expect(requireId("a/b c", "jobId")).toBe("a/b c");
    });

    it("applies the same checks", () => {
      expect(() => requireId(" ", "jobId")).toThrow("jobId is required.");
      expect(() => requireId("..", "jobId")).toThrow("jobId is not a valid id.");
    });
  });
});
