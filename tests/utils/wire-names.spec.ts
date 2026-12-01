import {
  aliasesFor,
  resetDeprecationWarnings,
  toWireNames,
} from "../../src/utils/wire-names";

describe("utils: wire names", () => {
  let warn: jest.SpyInstance;

  beforeEach(() => {
    resetDeprecationWarnings();
    warn = jest.spyOn(process, "emitWarning").mockImplementation(() => {});
  });

  afterEach(() => warn.mockRestore());

  describe("aliasesFor", () => {
    it("lists the camelCase spelling of each API name", () => {
      expect(aliasesFor(["session_id", "page_2", "md5_hash"])).toEqual({
        sessionId: "session_id",
        page2: "page_2",
        md5Hash: "md5_hash",
      });
    });

    it("has no entry for a name that reads the same in camelCase", () => {
      expect(aliasesFor(["channel", "merge"])).toEqual({});
    });

    it("adds other deprecated spellings", () => {
      expect(aliasesFor(["file_name"], { filename: "file_name" })).toEqual({
        fileName: "file_name",
        filename: "file_name",
      });
    });

    it("is not confused by names that exist on every object", () => {
      const aliases = aliasesFor(["session_id"]);

      expect(aliases.toString).toBeUndefined();
      expect(aliases.constructor).toBeUndefined();
    });
  });

  describe("toWireNames", () => {
    const aliases = aliasesFor(["session_id", "correlation_id", "channel"]);

    it("leaves the API's names as they are and warns about nothing", () => {
      const wire = toWireNames(
        { session_id: "s", channel: "api" },
        aliases,
        "jobs.create"
      );

      expect(wire).toEqual({ session_id: "s", channel: "api" });
      expect(warn).not.toHaveBeenCalled();
    });

    it("renames a deprecated spelling and says which name to use", () => {
      const wire = toWireNames({ sessionId: "s" }, aliases, "jobs.create");

      expect(wire).toEqual({ session_id: "s" });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(
        'jobs.create: the option "sessionId" is deprecated and will stop working in version 3. Use "session_id".',
        { type: "DeprecationWarning", code: "ALFRED_DEP_CAMEL_CASE" }
      );
    });

    it("warns once per method and spelling", () => {
      toWireNames({ sessionId: "a" }, aliases, "jobs.create");
      toWireNames({ sessionId: "b" }, aliases, "jobs.create");
      toWireNames({ sessionId: "c" }, aliases, "files.uploadFile");
      toWireNames({ correlationId: "d" }, aliases, "jobs.create");

      expect(warn).toHaveBeenCalledTimes(3);
    });

    it("prefers the API's spelling when both are given, in either order", () => {
      expect(
        toWireNames({ sessionId: "old", session_id: "new" }, aliases, "m")
      ).toEqual({ session_id: "new" });
      expect(
        toWireNames({ session_id: "new", sessionId: "old" }, aliases, "m")
      ).toEqual({ session_id: "new" });
    });

    it("never renames the keys inside a value", () => {
      const metadata = { invoiceNumber: 1, snake_key: 2, nested: { aB: 3 } };

      const wire = toWireNames({ sessionId: "s", metadata }, aliases, "m");

      expect(wire.metadata).toBe(metadata);
      expect(wire.metadata).toEqual({
        invoiceNumber: 1,
        snake_key: 2,
        nested: { aB: 3 },
      });
    });

    it("forwards names it does not know, in whatever spelling", () => {
      expect(
        toWireNames({ brand_new: 1, alsoUnknown: 2 }, aliases, "m")
      ).toEqual({ brand_new: 1, alsoUnknown: 2 });
      expect(warn).not.toHaveBeenCalled();
    });

    it("leaves out undefined values but keeps null, false, 0 and empty text", () => {
      expect(
        toWireNames(
          { sessionId: undefined, channel: undefined, a: null, b: false, c: 0, d: "" },
          aliases,
          "m"
        )
      ).toEqual({ a: null, b: false, c: 0, d: "" });
      expect(warn).not.toHaveBeenCalled();
    });

    it("does not treat an option called like an Object method as an alias", () => {
      expect(
        toWireNames({ toString: "x", constructor: "y" }, aliases, "m")
      ).toEqual({ toString: "x", constructor: "y" });
    });

    it("does not change the caller's object", () => {
      const options = { sessionId: "s", channel: "api" };

      toWireNames(options, aliases, "m");

      expect(options).toEqual({ sessionId: "s", channel: "api" });
    });
  });
});
