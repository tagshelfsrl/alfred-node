import http from "http";
import { AddressInfo } from "net";
import { inspect } from "util";
import {
  AxiosError,
  AxiosHeaders,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

import {
  AlfredClient,
  AuthenticationError,
  ConfigurationError,
  Configuration,
  HTTPError,
  NotFoundError,
  RateLimitError,
  RequestError,
  ServerError,
  TimeoutError,
} from "../../src";
import { isSameOrigin, refuseRedirectsOutside } from "../../src/rest/http";

const moduleInfo = require("../../package.json");

const config = Configuration.v1("staging");
const auth = { apiKey: "AXXXXXXXX" };

const API_KEY = "SECRET-API-KEY-1234567890";
const ACCESS_TOKEN = "SECRET-BEARER-TOKEN-0987654321";
const PASSWORD = "SECRET-PASSWORD-555";

interface Reply {
  status?: number;
  statusText?: string;
  data?: any;
  headers?: Record<string, string>;
}

type Handler = (
  config: InternalAxiosRequestConfig,
  call: number
) => Reply | Promise<Reply>;

/**
 * Replaces the axios adapter, so the client's real interceptors run end to end. Non-2xx replies
 * are rejected the way axios' own adapters do.
 */
const stubAdapter = (client: AlfredClient, handler: Handler) => {
  const calls: InternalAxiosRequestConfig[] = [];
  client._http.defaults.adapter = async (cfg: InternalAxiosRequestConfig) => {
    calls.push(cfg);
    const reply = await handler(cfg, calls.length);
    const status = reply.status ?? 200;
    const response: AxiosResponse = {
      status,
      statusText: reply.statusText ?? "",
      data: reply.data ?? "",
      headers: new AxiosHeaders(reply.headers ?? {}),
      config: cfg,
      request: {},
    };
    if (status >= 200 && status < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      cfg,
      {},
      response
    );
  };
  return calls;
};

const networkError = (cfg: InternalAxiosRequestConfig, code: string) =>
  new AxiosError(`connect ${code} 10.0.0.1:443`, code, cfg, {});

const newClient = (options?: any) => {
  const client = new AlfredClient(config, { apiKey: API_KEY }, options);
  const sleep = jest.fn(async (_ms: number) => undefined);
  client._sleep = sleep;
  return { client, sleep };
};

const oauthClient = () => {
  const client = new AlfredClient(config, {
    oauth: { username: "user@example.com", password: PASSWORD },
  });
  client._sleep = jest.fn(async () => undefined);
  return client;
};

const catchError = async (promise: Promise<unknown>): Promise<any> => {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error("Expected the call to fail");
};

const jobReply = {
  data: { id: "1", priority: "normal", failed_files_count: 0 },
};

const uploadPayload = {
  sessionId: "session-1",
  file: {
    buffer: Buffer.from("hello"),
    originalName: "a.txt",
    mimetype: "text/plain",
  },
};

describe("rest: alfred-client", () => {
  it("should provide package version", () => {
    const client = new AlfredClient(config, auth);
    expect(client.version()).toBe(moduleInfo.version);
  });

  it("should send a User-Agent identifying the SDK", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => jobReply);
    await client.jobs.get("1");
    expect(calls[0].headers["User-Agent"]).toBe(
      `alfred-node/${moduleInfo.version}`
    );
  });
});

describe("rest: client options", () => {
  it.each([
    [{ timeout: -1 }],
    [{ maxRetries: -1 }],
    [{ timeout: "10" }],
    [{ maxRetries: NaN }],
  ])("should reject invalid options %p", (options) => {
    expect(() => new AlfredClient(config, auth, options as any)).toThrow(
      ConfigurationError
    );
  });

  it("should accept zero values", () => {
    expect(
      () => new AlfredClient(config, auth, { timeout: 0, maxRetries: 0 })
    ).not.toThrow();
  });
});

describe("rest: timeouts", () => {
  it("should apply the default timeout to a normal call", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => jobReply);
    await client.jobs.get("1");
    expect(calls[0].timeout).toBe(60000);
  });

  it("should keep a timeout set on the request", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({ data: {} }));
    await client._http.get("api/job/detail/1", { timeout: 1234 });
    expect(calls[0].timeout).toBe(1234);
  });

  it("should honour a per-request timeout of 0", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({ data: {} }));
    await client._http.get("api/job/detail/1", { timeout: 0 });
    expect(calls[0].timeout).toBe(0);
  });

  it.each([5000, 60000])(
    "should honour a per-request timeout of %i on uploads and downloads",
    async (timeout) => {
      const { client } = newClient();
      const calls = stubAdapter(client, () => ({ data: {} }));
      const form = new FormData();
      form.append("a", "b");
      await client._http.post("api/file/uploadfile", form, { timeout });
      await client._http.get("api/file/download/f", {
        responseType: "arraybuffer",
        timeout,
      });
      expect(calls.map((request) => request.timeout)).toEqual([
        timeout,
        timeout,
      ]);
    }
  );

  it.each([
    [undefined, 0, 60000],
    [0, 0, 0],
    [5000, 5000, 5000],
    [60000, 60000, 60000],
  ] as const)(
    "should apply the HMAC upload policy with client timeout %s",
    async (timeout, uploadTimeout, ordinaryTimeout) => {
      const client = new AlfredClient(
        config,
        { hmac: { apiKey: "a2V5", secretKey: "secret" } },
        { timeout }
      );
      const calls = stubAdapter(client, () => ({ data: { file_id: "f" } }));
      await client.files.uploadFile(uploadPayload);
      await client._http.post("api/job/create", { name: "example" });
      const [upload, normal] = calls;
      expect(Buffer.isBuffer(upload.data)).toBe(true);
      expect(upload.headers.Authorization).toMatch(/^amx /);
      expect(upload.timeout).toBe(uploadTimeout);
      expect(normal.timeout).toBe(ordinaryTimeout);
    }
  );

  it("should not apply the default timeout to a multipart upload", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({ data: { file_id: "f" } }));
    await client.files.uploadFile(uploadPayload);
    expect(calls[0].timeout).toBeFalsy();
  });

  it("should not apply the default timeout to an arraybuffer download", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({
      data: Buffer.from("abc"),
      headers: {
        "content-disposition": "attachment; filename=a.txt",
        "content-type": "text/plain",
      },
    }));
    const result = await client.files.download("f");
    expect(result.originalName).toBe("a.txt");
    expect(calls[0].timeout).toBeFalsy();
  });

  it("should apply an explicit timeout to file transfers too", async () => {
    const { client } = newClient({ timeout: 5000 });
    const calls = stubAdapter(client, (cfg) =>
      cfg.method === "get" ? jobReply : { data: { file_id: "f" } }
    );
    await client.files.uploadFile(uploadPayload);
    await client.jobs.get("1");
    expect(calls[0].timeout).toBe(5000);
    expect(calls[1].timeout).toBe(5000);
  });

  it("should disable the timeout with 0", async () => {
    const { client } = newClient({ timeout: 0 });
    const calls = stubAdapter(client, () => jobReply);
    await client.jobs.get("1");
    expect(calls[0].timeout).toBe(0);
  });
});

describe("rest: typed errors", () => {
  it("should throw NotFoundError, still an HTTPError, without the query string", async () => {
    const { client } = newClient();
    stubAdapter(client, () => ({ status: 404, statusText: "Not Found" }));
    const err = await catchError(
      client._http.get("api/job/detail/1?api_key=abc")
    );
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err).toBeInstanceOf(HTTPError);
    expect(err.status).toBe(404);
    expect(err.message).toBe("404 Not Found");
    expect(err.method).toBe("GET");
    expect(err.url).toBe("api/job/detail/1");
  });

  it("should carry Alfred's message and correlation id", async () => {
    const { client } = newClient();
    stubAdapter(client, () => ({
      status: 400,
      data: { message: "Session is closed.", correlation_id: "ABCDEF123456" },
    }));
    const err = await catchError(client.jobs.create({ sessionId: "s" } as any));
    expect(err.message).toBe("Session is closed.");
    expect(err.correlationId).toBe("ABCDEF123456");
    expect(err.data).toEqual({
      message: "Session is closed.",
      correlation_id: "ABCDEF123456",
    });
  });

  it("should decode an error body of an arraybuffer download", async () => {
    const { client } = newClient();
    stubAdapter(client, () => ({
      status: 404,
      data: Buffer.from(JSON.stringify({ message: "File not found." })),
    }));
    const err = await catchError(client.files.download("f"));
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.message).toBe("File not found.");
  });

  it("should wrap a network error in RequestError", async () => {
    const { client } = newClient({ maxRetries: 0 });
    stubAdapter(client, (cfg) => {
      throw networkError(cfg, "ECONNRESET");
    });
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RequestError);
    expect(err).not.toBeInstanceOf(TimeoutError);
    expect(err.code).toBe("ECONNRESET");
    expect(err.message).toBe(
      "Request GET api/job/detail/1 failed: connect ECONNRESET 10.0.0.1:443"
    );
    expect(err.method).toBe("GET");
    expect(err.url).toBe("api/job/detail/1");
  });

  it.each(["ECONNABORTED", "ETIMEDOUT"])(
    "should wrap %s in TimeoutError",
    async (code) => {
      const { client } = newClient({ maxRetries: 0 });
      stubAdapter(client, (cfg) => {
        throw new AxiosError("timeout of 60000ms exceeded", code, cfg, {});
      });
      const err = await catchError(client.jobs.get("1"));
      expect(err).toBeInstanceOf(TimeoutError);
      expect(err).toBeInstanceOf(RequestError);
      expect(err.code).toBe(code);
      expect(err.message).toBe(
        "Request GET api/job/detail/1 timed out: timeout of 60000ms exceeded"
      );
    }
  );

  it("should not leak the API key in thrown errors", async () => {
    const { client } = newClient({ maxRetries: 0 });
    stubAdapter(client, (cfg) => {
      if (cfg.url?.includes("network")) throw networkError(cfg, "ECONNRESET");
      return { status: 500, data: { message: "Boom" } };
    });

    for (const url of ["api/network", "api/server"]) {
      const err = await catchError(client._http.get(url));
      const text = JSON.stringify(err) + inspect(err, { depth: 6 });
      expect(text).not.toContain(API_KEY);
      expect(err.config).toBeUndefined();
      expect(err.request).toBeUndefined();
      expect(err.response).toBeUndefined();
    }
  });

  it("should not leak the bearer token or password in thrown errors", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg) => {
      if (cfg.url === "/token")
        return { data: { access_token: ACCESS_TOKEN, token_type: "bearer" } };
      if (cfg.url?.includes("network")) throw networkError(cfg, "ECONNRESET");
      return { status: 403, data: { Message: "Denied." } };
    });

    for (const url of ["api/network", "api/denied"]) {
      const err = await catchError(client._http.get(url));
      const text = JSON.stringify(err) + inspect(err, { depth: 6 });
      expect(text).not.toContain(ACCESS_TOKEN);
      expect(text).not.toContain(PASSWORD);
    }
  });
});

describe("rest: retries", () => {
  it("should retry a GET on 503 and succeed", async () => {
    const { client, sleep } = newClient();
    const calls = stubAdapter(client, (_cfg, call) =>
      call < 3 ? { status: 503 } : jobReply
    );
    const job = await client.jobs.get("1");
    expect(job.id).toBe("1");
    expect(calls).toHaveLength(3);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([500, 1000]);
  });

  it("should give up after maxRetries", async () => {
    const { client } = newClient({ maxRetries: 3 });
    const calls = stubAdapter(client, () => ({ status: 502 }));
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(ServerError);
    expect(err.status).toBe(502);
    expect(calls).toHaveLength(4);
  });

  it("should not retry when maxRetries is 0", async () => {
    const { client } = newClient({ maxRetries: 0 });
    const calls = stubAdapter(client, () => ({ status: 503 }));
    await catchError(client.jobs.get("1"));
    expect(calls).toHaveLength(1);
  });

  it.each([500, 400, 404, 409])(
    "should not retry status %i",
    async (status) => {
      const { client } = newClient();
      const calls = stubAdapter(client, () => ({ status }));
      await catchError(client.jobs.get("1"));
      expect(calls).toHaveLength(1);
    }
  );

  it("should retry a GET after a network error", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, (cfg, call) => {
      if (call === 1) throw networkError(cfg, "ECONNRESET");
      return jobReply;
    });
    await client.jobs.get("1");
    expect(calls).toHaveLength(2);
  });

  it.each(["post", "put", "patch", "delete"])(
    "should never retry %s",
    async (method) => {
      const { client } = newClient();
      const calls = stubAdapter(client, (cfg, call) => {
        if (call === 1) return { status: 503 };
        throw networkError(cfg, "ECONNRESET");
      });
      const err = await catchError(
        client._http.request({ method, url: "api/job/create", data: {} })
      );
      expect(err).toBeInstanceOf(ServerError);
      expect(calls).toHaveLength(1);

      const second = await catchError(
        client._http.request({ method, url: "api/job/create", data: {} })
      );
      expect(second).toBeInstanceOf(RequestError);
      expect(calls).toHaveLength(2);
    }
  );

  it("should honour Retry-After in seconds and expose it", async () => {
    const { client, sleep } = newClient({ maxRetries: 1 });
    stubAdapter(client, () => ({
      status: 429,
      data: "API calls quota exceeded! maximum admitted 2500 per Minute.",
      headers: { "Retry-After": "5", "X-RateLimit-Reset": "150000" },
    }));
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.retryAfter).toBe(5);
    expect(err.message).toBe(
      "API calls quota exceeded! maximum admitted 2500 per Minute."
    );
    expect(sleep.mock.calls[0][0]).toBe(5000);
  });

  it("should cap Retry-After at 30 seconds", async () => {
    const { client, sleep } = newClient({ maxRetries: 1 });
    stubAdapter(client, () => ({
      status: 503,
      headers: { "Retry-After": "120" },
    }));
    const err = await catchError(client.jobs.get("1"));
    expect(err.retryAfter).toBe(120);
    expect(sleep.mock.calls[0][0]).toBe(30000);
  });

  it("should honour Retry-After given as an HTTP date", async () => {
    const { client, sleep } = newClient({ maxRetries: 1 });
    stubAdapter(client, () => ({
      status: 429,
      headers: { "Retry-After": new Date(Date.now() + 8000).toUTCString() },
    }));
    const err = await catchError(client.jobs.get("1"));
    expect(err.retryAfter).toBeGreaterThanOrEqual(7);
    expect(err.retryAfter).toBeLessThanOrEqual(9);
    expect(sleep.mock.calls[0][0]).toBeGreaterThanOrEqual(7000);
    expect(sleep.mock.calls[0][0]).toBeLessThanOrEqual(9000);
  });

  it.each([undefined, new AbortController().signal])(
    "should wait the full delay for an uncancelled retry (%p)",
    async (signal) => {
      jest.useFakeTimers();
      try {
        const client = new AlfredClient(config, auth);
        const calls = stubAdapter(client, (_cfg, call) =>
          call === 1 ? { status: 504 } : jobReply
        );
        const promise = client._http.get("api/job/detail/1", { signal });
        await jest.advanceTimersByTimeAsync(499);
        expect(calls).toHaveLength(1);
        await jest.advanceTimersByTimeAsync(1);
        await promise;
        expect(calls).toHaveLength(2);
      } finally {
        jest.useRealTimers();
      }
    }
  );

  it.each(["before", "during"])(
    "should cancel %s the retry wait without dispatching again",
    async (when) => {
      jest.useFakeTimers();
      try {
        const controller = new AbortController();
        const client = new AlfredClient(config, auth);
        const calls = stubAdapter(client, () => ({
          status: 503,
          headers: { "Retry-After": "30" },
        }));
        if (when === "before") {
          const wait = client._sleep;
          client._sleep = (ms, cfg) => {
            controller.abort();
            return wait(ms, cfg);
          };
        }
        const result = catchError(
          client._http.get("api/job/detail/1", { signal: controller.signal })
        );
        await jest.advanceTimersByTimeAsync(0);
        controller.abort();
        const error = await result;
        expect(error).toBeInstanceOf(RequestError);
        expect(error).toMatchObject({
          code: "ERR_CANCELED",
          method: "GET",
          url: "api/job/detail/1",
        });
        expect(jest.getTimerCount()).toBe(0);
        expect(calls).toHaveLength(1);
      } finally {
        jest.useRealTimers();
      }
    }
  );
});

describe("rest: oauth", () => {
  it("should share one token request between concurrent calls", async () => {
    const client = oauthClient();
    const calls = stubAdapter(client, async (cfg) => {
      if (cfg.url === "/token") {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { data: { access_token: ACCESS_TOKEN } };
      }
      return jobReply;
    });
    await Promise.all([
      client.jobs.get("1"),
      client.jobs.get("2"),
      client.jobs.get("3"),
    ]);
    const tokenCalls = calls.filter((c) => c.url === "/token");
    expect(tokenCalls).toHaveLength(1);
    expect(tokenCalls[0].headers.Authorization).toBeUndefined();
    const apiCalls = calls.filter((c) => c.url !== "/token");
    for (const call of apiCalls)
      expect(call.headers.Authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
  });

  it("should fetch a new token and retry once on 401", async () => {
    const client = oauthClient();
    let tokens = 0;
    const calls = stubAdapter(client, (cfg) => {
      if (cfg.url === "/token") {
        tokens += 1;
        return { data: { access_token: `token-${tokens}` } };
      }
      return cfg.headers.Authorization === "Bearer token-1"
        ? { status: 401 }
        : jobReply;
    });
    await client.jobs.get("1");
    expect(tokens).toBe(2);
    expect(calls.filter((c) => c.url !== "/token")).toHaveLength(2);
  });

  it("should throw AuthenticationError when the new token is refused too", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg) =>
      cfg.url === "/token"
        ? { data: { access_token: ACCESS_TOKEN } }
        : { status: 401, headers: { "WWW-Authenticate": "Bearer" } }
    );
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.message).toBe("401 Unauthorized");
  });

  it("should retry a 401 only once, even for a GET", async () => {
    const client = oauthClient();
    const calls = stubAdapter(client, (cfg) =>
      cfg.url === "/token"
        ? { data: { access_token: ACCESS_TOKEN } }
        : { status: 401 }
    );
    await catchError(client.jobs.get("1"));
    expect(calls.filter((c) => c.url === "/token")).toHaveLength(2);
    expect(calls.filter((c) => c.url !== "/token")).toHaveLength(2);
    expect(client._sleep).not.toHaveBeenCalled();
  });

  it("should not refresh the token on 401 with an API key", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({ status: 401 }));
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(calls).toHaveLength(1);
  });

  it("should reuse the token for later calls", async () => {
    const client = oauthClient();
    const calls = stubAdapter(client, (cfg) =>
      cfg.url === "/token" ? { data: { access_token: ACCESS_TOKEN } } : jobReply
    );
    await client.jobs.get("1");
    await client.jobs.get("2");
    expect(calls.filter((c) => c.url === "/token")).toHaveLength(1);
  });

  it("should reject an empty token answer", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg) =>
      cfg.url === "/token" ? { data: "" } : { data: {} }
    );
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(ConfigurationError);
    expect(err.message).toBe(
      "Alfred did not return an access token for the username and password."
    );
  });

  it("should pass through errors that are not HTTP errors from /token", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg) => {
      if (cfg.url === "/token") throw networkError(cfg, "ECONNRESET");
      return { data: {} };
    });
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RequestError);
    expect(err.url).toBe("/token");
  });

  it("should include the server's error_description when credentials are refused", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg) =>
      cfg.url === "/token"
        ? {
            status: 400,
            data: {
              error: "invalid_grant",
              error_description: "The user name or password is incorrect.",
            },
          }
        : { data: {} }
    );
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(ConfigurationError);
    expect(err.message).toBe(
      "Alfred refused the username and password: The user name or password is incorrect."
    );
  });

  it("should keep rate limits and server errors on /token typed", async () => {
    const client = oauthClient();
    stubAdapter(client, (cfg, call) =>
      cfg.url === "/token" ? { status: call === 1 ? 429 : 500 } : { data: {} }
    );
    expect(await catchError(client.jobs.get("1"))).toBeInstanceOf(
      RateLimitError
    );
    expect(await catchError(client.jobs.get("1"))).toBeInstanceOf(ServerError);
  });

  it("should reject a token answer without access_token", async () => {
    const client = oauthClient();
    const calls = stubAdapter(client, (cfg) =>
      cfg.url === "/token" ? { data: { token_type: "bearer" } } : { data: {} }
    );
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(ConfigurationError);
    expect(calls.filter((c) => c.url !== "/token")).toHaveLength(0);
  });
});

describe("rest: construction", () => {
  const saved = process.env.ALFRED_API_KEY;
  beforeEach(() => delete process.env.ALFRED_API_KEY);
  afterAll(() => {
    if (saved !== undefined) process.env.ALFRED_API_KEY = saved;
  });

  it("should reject a client without credentials", () => {
    expect(() => new AlfredClient(config, {})).toThrow(
      new ConfigurationError(
        "You must provide at least one valid authorization property."
      )
    );
  });

  it("should accept HMAC credentials", () => {
    expect(
      () =>
        new AlfredClient(config, {
          hmac: { apiKey: "a2V5", secretKey: "secret" },
        })
    ).not.toThrow();
  });
});

describe("rest: other failures", () => {
  it("should not retry a cancelled request", async () => {
    const { client, sleep } = newClient();
    const calls = stubAdapter(client, () => ({ data: {} }));
    const controller = new AbortController();
    controller.abort();
    const err = await catchError(
      client._http.get("api/job/detail/1", { signal: controller.signal })
    );
    expect(err).toBeInstanceOf(RequestError);
    expect(err.code).toBe("ERR_CANCELED");
    expect(calls).toHaveLength(0);
    expect(sleep).not.toHaveBeenCalled();
  });

  it("should wrap an Error thrown before the request is sent", async () => {
    const { client } = newClient();
    stubAdapter(client, () => ({ data: {} }));
    client._http.interceptors.request.use(() => {
      throw new Error("bad input");
    });
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RequestError);
    expect(err.message).toBe("Request failed: bad input");
  });

  it("should wrap a thrown value that is not an Error", async () => {
    const { client } = newClient();
    stubAdapter(client, () => ({ data: {} }));
    client._http.interceptors.request.use(() => {
      throw "plain string";
    });
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RequestError);
    expect(err.message).toBe("Request failed: plain string");
  });

  it("should wrap an axios error that carries no request config", async () => {
    const { client, sleep } = newClient();
    stubAdapter(client, () => {
      throw new AxiosError("socket hang up", "ECONNRESET");
    });
    const err = await catchError(client.jobs.get("1"));
    expect(err).toBeInstanceOf(RequestError);
    expect(err.message).toBe("Request failed: socket hang up");
    expect(err.method).toBeUndefined();
    expect(err.url).toBeUndefined();
    expect(sleep).not.toHaveBeenCalled();
  });
});

describe("rest: file transfer detection", () => {
  it("should treat a standard FormData body as a file transfer", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => ({ data: {} }));
    const form = new FormData();
    form.append("session_id", "s");
    await client._http.post("api/file/uploadfile", form);
    expect(calls[0].timeout).toBeFalsy();
  });

  it("should detect form-data uploads where FormData is not defined", async () => {
    const original = (globalThis as any).FormData;
    (globalThis as any).FormData = undefined;
    try {
      const { client } = newClient();
      const calls = stubAdapter(client, () => ({ data: { file_id: "f" } }));
      await client.files.uploadFile(uploadPayload);
      await client._http.post("api/job/create", { a: 1 });
      expect(calls[0].timeout).toBeFalsy();
      expect(calls[1].timeout).toBe(60000);
    } finally {
      (globalThis as any).FormData = original;
    }
  });

  it.each(["stream", "blob"])(
    "should treat a %s response as a file transfer",
    async (responseType) => {
      const { client } = newClient();
      const calls = stubAdapter(client, () => ({ data: "" }));
      await client._http.get("api/file/download/f", {
        responseType: responseType as any,
      });
      expect(calls[0].timeout).toBeFalsy();
    }
  );
});

describe("rest: oauth refused sign-in", () => {
  it.each([400, 401])(
    "should send the credentials only once when /token answers %i",
    async (status) => {
      const client = oauthClient();
      const calls = stubAdapter(client, (cfg) =>
        cfg.url === "/token" ? { status } : { data: {} }
      );
      const err = await catchError(client.jobs.get("1"));
      expect(err).toBeInstanceOf(ConfigurationError);
      expect(calls.filter((c) => c.url === "/token")).toHaveLength(1);
      expect(calls.filter((c) => c.url !== "/token")).toHaveLength(0);
    }
  );
});

describe("rest: request origin", () => {
  it.each([
    ["API key", auth],
    ["OAuth", { oauth: { username: "test", password: "test" } }],
    ["HMAC", { hmac: { apiKey: "a2V5", secretKey: "test" } }],
  ] as const)(
    "should reject off-origin requests before %s authentication",
    async (_method, credentials) => {
      const client = new AlfredClient(config, credentials);
      const calls = stubAdapter(client, () => ({ data: {} }));
      for (const request of [
        { url: "https://other.invalid/api" },
        { url: "api", baseURL: "https://other.invalid" },
        { url: "//other.invalid/api" },
        { url: "api", baseURL: "" },
      ]) {
        await expect(client._http.request(request)).rejects.toThrow(
          new ConfigurationError(
            "The request URL must resolve to the configured Alfred origin."
          )
        );
      }
      expect(calls).toHaveLength(0);
    }
  );

  it("should allow absolute and base-relative requests on the configured origin", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => jobReply);
    await client._http.get(`${config.baseURL}:443/api`);
    await client._http.get("detail", { baseURL: `${config.baseURL}/api` });
    expect(calls).toHaveLength(2);
  });
});

describe("rest: redirects", () => {
  it.each(["request", "instance"])(
    "should reject a custom %s redirect hook before sign-in",
    async (scope) => {
      const client = oauthClient();
      const calls = stubAdapter(client, () => jobReply);
      const beforeRedirect = jest.fn();
      if (scope === "instance")
        client._http.defaults.beforeRedirect = beforeRedirect;
      const request = scope === "request" ? { beforeRedirect } : {};
      await expect(
        client._http.get("api/job/detail/1", request)
      ).rejects.toThrow(ConfigurationError);
      expect(calls).toHaveLength(0);
      expect(beforeRedirect).not.toHaveBeenCalled();
    }
  );

  it("should preserve the option to disable redirects", async () => {
    const { client } = newClient();
    const calls = stubAdapter(client, () => jobReply);
    await client._http.get("api/job/detail/1", { maxRedirects: 0 });
    expect(calls[0].maxRedirects).toBe(0);
    expect(calls[0].beforeRedirect).toEqual(expect.any(Function));
  });

  describe("isSameOrigin", () => {
    const base = "https://app.tagshelf.com/";
    it.each([
      ["the same origin", "https://app.tagshelf.com/api/x?y=1", true],
      [
        "the same origin with the default port",
        "https://APP.tagshelf.com:443/a",
        true,
      ],
      ["a relative target", "/api/other", true],
      ["a relative path", "other", true],
      ["another host", "https://evil.example.com/api/x", false],
      ["a sub-domain", "https://x.app.tagshelf.com/", false],
      ["another port", "https://app.tagshelf.com:8443/api/x", false],
      ["another scheme", "http://app.tagshelf.com/api/x", false],
    ])("should handle %s", (_name, target, expected) => {
      expect(isSameOrigin(base, target as string)).toBe(expected);
    });
  });

  describe("refuseRedirectsOutside", () => {
    const hook = refuseRedirectsOutside("http://127.0.0.1:8080/");
    it("should allow a redirect on the same origin", () => {
      expect(() => hook({ href: "http://127.0.0.1:8080/b?x=1" })).not.toThrow();
    });
    it("should refuse another origin without echoing the query string", () => {
      expect(() =>
        hook({ href: "http://127.0.0.1:9090/steal?token=abc" })
      ).toThrow(
        "the redirect to another host (http://127.0.0.1:9090/steal) was refused"
      );
    });
    it("should refuse a redirect whose target cannot be read", () => {
      for (const options of [
        {},
        { href: undefined },
        { href: "/only/a/path" },
        { href: "not a url" },
      ]) {
        expect(() => hook(options)).toThrow(
          "the redirect to another host was refused"
        );
      }
    });
  });

  describe("end to end", () => {
    let serverA: http.Server;
    let serverB: http.Server;
    let urlA: string;
    let urlB: string;
    let hitsA: string[];
    let hitsB: string[];

    const listen = (server: http.Server) =>
      new Promise<string>((resolve) =>
        server.listen(0, "127.0.0.1", () =>
          resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
        )
      );

    beforeAll(async () => {
      serverB = http.createServer((req, res) => {
        hitsB.push(`${req.method} ${req.url}`);
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ access_token: "stolen", job_id: "B" }));
      });
      serverA = http.createServer((req, res) => {
        hitsA.push(`${req.method} ${req.url}`);
        if (req.url === "/same") {
          res.statusCode = 302;
          res.setHeader("Location", "/target");
          return res.end();
        }
        if (req.url === "/target") {
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify({ job_id: "A" }));
        }
        res.statusCode = 307;
        res.setHeader("Location", `${urlB}${req.url?.slice(1)}?leak=1`);
        res.end();
      });
      urlA = await listen(serverA);
      urlB = await listen(serverB);
    });

    beforeEach(() => {
      hitsA = [];
      hitsB = [];
    });

    afterAll(async () => {
      await new Promise((resolve) => serverA.close(resolve));
      await new Promise((resolve) => serverB.close(resolve));
    });

    const local = () => Configuration.v1("staging", { baseURL: urlA });

    it("should not follow a redirect to another host with the API key", async () => {
      const client = new AlfredClient(local(), { apiKey: API_KEY });
      const err = await catchError(client._http.get("api/job/detail/1"));
      expect(err).toBeInstanceOf(RequestError);
      expect(err.message).toContain("redirect to another host");
      expect(err.message).toContain("was refused");
      expect(err.message).not.toContain("leak=1");
      expect(hitsA).toEqual(["GET /api/job/detail/1"]);
      expect(hitsB).toEqual([]);
    });

    it("should not replay the OAuth password to another host", async () => {
      const client = new AlfredClient(local(), {
        oauth: { username: "user@example.com", password: PASSWORD },
      });
      const err = await catchError(client._http.get("api/job/detail/1"));
      expect(err).toBeInstanceOf(RequestError);
      expect(err.message).toContain("redirect to another host");
      expect(hitsA).toEqual(["POST /token"]);
      expect(hitsB).toEqual([]);
    });

    it("should still follow a redirect on the same host", async () => {
      const client = new AlfredClient(local(), { apiKey: API_KEY });
      const resp = await client._http.get("same");
      expect(resp.data).toEqual({ job_id: "A" });
      expect(hitsA).toEqual(["GET /same", "GET /target"]);
      expect(hitsB).toEqual([]);
    });
  });
});

describe("rest: credentials stay private", () => {
  const HMAC_KEY = Buffer.from("SECRET-HMAC-SIGNING-KEY").toString("base64");
  const HMAC_SECRET = "SECRET-HMAC-ACCOUNT-KEY";

  const cases: [string, () => AlfredClient, string[]][] = [
    ["API key", () => new AlfredClient(config, { apiKey: API_KEY }), [API_KEY]],
    [
      "OAuth",
      () =>
        new AlfredClient(config, {
          oauth: { username: "user@example.com", password: PASSWORD },
        }),
      [PASSWORD, ACCESS_TOKEN],
    ],
    [
      "HMAC",
      () =>
        new AlfredClient(config, {
          hmac: { apiKey: HMAC_KEY, secretKey: HMAC_SECRET },
        }),
      [HMAC_KEY, HMAC_SECRET],
    ],
  ];

  it.each(cases)(
    "should not reveal %s credentials when logged or serialized",
    async (_name, make, secrets) => {
      const client = make();
      const calls = stubAdapter(client, (cfg) =>
        cfg.url === "/token"
          ? { data: { access_token: ACCESS_TOKEN } }
          : jobReply
      );
      await client.jobs.get("1");
      // A credential was really sent with the request
      const sentHeaders = JSON.stringify(calls[calls.length - 1].headers);
      expect(secrets.some((secret) => sentHeaders.includes(secret))).toBe(true);
      // Touch every domain so they hold the client
      void [client.accounts, client.sessions, client.files, client.dataPoints];

      const outputs = [
        inspect(client, { depth: 10, showHidden: true }),
        inspect(client.jobs, { depth: 10 }),
        inspect(client._http.defaults, { depth: 10 }),
        JSON.stringify(client),
        JSON.stringify(client.jobs),
      ];
      for (const output of outputs)
        for (const secret of secrets) expect(output).not.toContain(secret);
    }
  );

  it("should summarize the client when logged or serialized", () => {
    const client = new AlfredClient(config, { apiKey: API_KEY });
    void client.jobs;
    const summary = {
      baseURL: config.baseURL,
      environment: "staging",
      authMethod: "apikey",
      version: moduleInfo.version,
    };
    expect(JSON.parse(JSON.stringify(client))).toEqual(summary);
    expect(client.toJSON()).toEqual(summary);
    expect(inspect(client)).toBe(`AlfredClient ${inspect(summary)}`);
  });
});

describe("rest: ALFRED_API_KEY environment variable", () => {
  const saved = process.env.ALFRED_API_KEY;
  const ENV_KEY = "ENV-KEY-XYZ";
  beforeEach(() => {
    process.env.ALFRED_API_KEY = ENV_KEY;
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ALFRED_API_KEY;
    else process.env.ALFRED_API_KEY = saved;
  });

  const sent = async (client: AlfredClient) => {
    const calls = stubAdapter(client, (cfg) =>
      cfg.url === "/token" ? { data: { access_token: ACCESS_TOKEN } } : jobReply
    );
    await client.jobs.get("1");
    const last = calls[calls.length - 1];
    return {
      key: last.headers["X-TagshelfAPI-Key"],
      authorization: String(last.headers.Authorization ?? ""),
    };
  };

  it("should be used when no credentials are given", async () => {
    const result = await sent(new AlfredClient(config, {}));
    expect(result.key).toBe(ENV_KEY);
  });

  it("should not override an API key", async () => {
    const result = await sent(new AlfredClient(config, { apiKey: API_KEY }));
    expect(result.key).toBe(API_KEY);
  });

  it("should not override OAuth", async () => {
    const result = await sent(
      new AlfredClient(config, { oauth: { username: "u", password: "p" } })
    );
    expect(result.key).toBeUndefined();
    expect(result.authorization).toBe(`Bearer ${ACCESS_TOKEN}`);
  });

  it("should not override HMAC", async () => {
    const result = await sent(
      new AlfredClient(config, {
        hmac: { apiKey: Buffer.from("k").toString("base64"), secretKey: "s" },
      })
    );
    expect(result.key).toBeUndefined();
    expect(result.authorization.startsWith("amx s:")).toBe(true);
  });

  it("should not be used when it is empty", () => {
    process.env.ALFRED_API_KEY = "";
    expect(() => new AlfredClient(config, {})).toThrow(ConfigurationError);
  });
});
