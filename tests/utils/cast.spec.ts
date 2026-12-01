import { DATE_FIELDS, markDatesAsUtc } from "../../src/utils/cast";

const mark = <T>(value: T, fields?: string[]): T => {
  markDatesAsUtc(value, fields);
  return value;
};

describe("utils: cast", () => {
  it("names the date fields of an event", () => {
    expect(DATE_FIELDS).toEqual([
      "creation_date",
      "update_date",
      "timestamp",
      "attempt_started_at",
    ]);
  });

  it("appends Z to a date and time with no designator", () => {
    const event = mark({
      creation_date: "2026-11-26T16:34:41.94",
      update_date: "2026-11-26T16:34:41",
      timestamp: "0001-01-01T00:00:00",
      attempt_started_at: "2026-11-26T16:34",
    });

    expect(event).toEqual({
      creation_date: "2026-11-26T16:34:41.94Z",
      update_date: "2026-11-26T16:34:41Z",
      timestamp: "0001-01-01T00:00:00Z",
      attempt_started_at: "2026-11-26T16:34Z",
    });
  });

  it("reads the result as UTC whatever the machine's timezone", () => {
    const event = mark({ creation_date: "2026-11-26T16:34:41.94" });

    expect(new Date(event.creation_date).toISOString()).toBe(
      "2026-11-26T16:34:41.940Z"
    );
  });

  it("leaves strings with Z or an offset exactly as they are", () => {
    const values = {
      creation_date: "2026-11-26T16:34:41.5Z",
      update_date: "2026-11-26T12:34:41-04:00",
      timestamp: "2026-11-24T17:25:31.1234567Z",
      attempt_started_at: "2026-11-26T12:34:41+0400",
    };

    expect(mark({ ...values })).toEqual(values);
  });

  it("leaves a 7-digit fraction without a designator as it is, plus Z", () => {
    expect(mark({ timestamp: "2026-11-26T16:34:45.1731087" })).toEqual({
      timestamp: "2026-11-26T16:34:45.1731087Z",
    });
  });

  it("leaves null, missing and non-string values alone", () => {
    const event: Record<string, unknown> = {
      creation_date: null,
      update_date: undefined,
      timestamp: 1700000000,
      attempt_started_at: { nested: true },
    };

    markDatesAsUtc(event);

    expect(event).toEqual({
      creation_date: null,
      update_date: undefined,
      timestamp: 1700000000,
      attempt_started_at: { nested: true },
    });
    expect("update_date" in event).toBe(true);
    expect("timestamp" in mark({})).toBe(false);
  });

  it("leaves other strings in a date field as they are", () => {
    const values = {
      creation_date: "",
      update_date: "not a date",
      timestamp: "2026-11-26",
      attempt_started_at: " 2026-11-26T16:34:41",
    };

    expect(mark({ ...values })).toEqual(values);
  });

  it("does not touch fields that are not date fields", () => {
    const event = mark({ other: "2026-11-26T16:34:41", metadata: "x" });

    expect(event.other).toBe("2026-11-26T16:34:41");
  });

  it("finds date fields at any depth, in objects and arrays", () => {
    const event = mark({
      items: [{ update_date: "2026-11-26T16:34:41" }, "2026-11-26T16:34:41"],
      deep: { deeper: { creation_date: "2026-11-26T16:34:41.5" } },
    });

    expect(event).toEqual({
      items: [{ update_date: "2026-11-26T16:34:41Z" }, "2026-11-26T16:34:41"],
      deep: { deeper: { creation_date: "2026-11-26T16:34:41.5Z" } },
    });
  });

  it("ignores values that are not objects", () => {
    expect(() => {
      markDatesAsUtc(null);
      markDatesAsUtc(undefined);
      markDatesAsUtc("2026-11-26T16:34:41");
      markDatesAsUtc(5);
    }).not.toThrow();
  });

  it("uses the fields it is given", () => {
    const event = mark(
      { when: "2026-11-26T16:34:41", timestamp: "2026-11-26T16:34:41" },
      ["when"]
    );

    expect(event).toEqual({
      when: "2026-11-26T16:34:41Z",
      timestamp: "2026-11-26T16:34:41",
    });
  });
});
