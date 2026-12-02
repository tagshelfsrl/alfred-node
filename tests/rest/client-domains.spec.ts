import { inspect } from "util";
import { AlfredClient, Configuration } from "../../src";
import Accounts from "../../src/rest/accounts";
import Classifications from "../../src/rest/classifications";
import DataPoints from "../../src/rest/datapoints";
import Files from "../../src/rest/files";
import Jobs from "../../src/rest/jobs";
import Search from "../../src/rest/search";
import Sessions from "../../src/rest/sessions";
import Sources from "../../src/rest/sources";
import Tags from "../../src/rest/tags";

const API_KEY = "ALFRED_secret-key-for-this-test";

describe("rest: client domains", () => {
  const client = new AlfredClient(Configuration.v1("staging"), {
    apiKey: API_KEY,
  });

  it.each([
    ["accounts", Accounts],
    ["sessions", Sessions],
    ["files", Files],
    ["jobs", Jobs],
    ["dataPoints", DataPoints],
    ["classifications", Classifications],
    ["tags", Tags],
    ["search", Search],
    ["sources", Sources],
  ] as const)("exposes client.%s, created once", (name, domain) => {
    const first = client[name];

    expect(first).toBeInstanceOf(domain);
    expect(client[name]).toBe(first);
  });

  it("shows no credential when a domain is logged or serialized", () => {
    const shown = [client.tags, client.search, client.sources]
      .map(
        (domain) =>
          inspect(domain, { depth: 10, showHidden: true }) +
          JSON.stringify(domain)
      )
      .join("\n");

    expect(shown).not.toContain(API_KEY);
  });
});
