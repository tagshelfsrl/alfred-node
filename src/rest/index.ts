import crypto from "crypto";
import { inspect } from "util";
import axios, { AxiosInstance, isAxiosError } from "axios";

import { Jobs } from "./jobs";
import { Files } from "./files";
import { Accounts } from "./accounts";
import { Sessions } from "./sessions";
import { DataPoints } from "./datapoints";
import { Classifications } from "./classifications";
import { Tags } from "./tags";
import { Search } from "./search";
import { Sources } from "./sources";
import { Env } from "../utils/env";
import { ClientConfiguration } from "../config";
import { ConfigurationError, HTTPError } from "../errors";
import {
  ClientOptions,
  DEFAULT_TIMEOUT_MS,
  RetryableRequestConfig,
  TransportSettings,
  assertRequestOrigin,
  isFileTransfer,
  isRetryable,
  refuseRedirectsOutside,
  resolveOptions,
  retryDelay,
  sleep,
  toAlfredError,
} from "./http";
import { AuthConfiguration, AuthMethod } from "../config/types";
import { buildHmacHeader, finalizeBody } from "./hmac";

// eslint-disable-next-line
const moduleInfo = require("../../package.json");

export * from "../errors";
export type { ClientOptions } from "./http";

// The answer of `POST /token`, with the names the API sends.
interface TokenResponse {
  access_token?: string;
  token_type: string;
  expires_in: number;
  userName: string;
}

type OAuthCredentials = NonNullable<AuthConfiguration["oauth"]>;

/** What logging or serializing a client shows: never any credential. */
export interface AlfredClientSummary {
  baseURL: string;
  environment: string;
  authMethod: AuthMethod;
  version: string;
}

export class AlfredClient {
  _http: AxiosInstance;
  private authMethod!: AuthMethod;
  // Credentials and tokens live in ECMAScript private fields or closures only, so logging or
  // serializing the client (or a domain, which holds the client) cannot reveal them.
  #accessToken?: string;
  #tokenRequest?: Promise<string>;
  private configuration: ClientConfiguration;
  /** Waits between retries; replaceable in tests. */
  _sleep = sleep;
  private transport: TransportSettings;

  // Domains
  private _accounts?: Accounts;
  private _sessions?: Sessions;
  private _dataPoints?: DataPoints;
  private _jobs?: Jobs;
  private _files?: Files;
  private _classifications?: Classifications;
  private _tags?: Tags;
  private _search?: Search;
  private _sources?: Sources;

  /**
   * @param configuration - Environment configuration.
   * @param auth - Credentials: API key, OAuth or HMAC, used in that order of precedence. When
   * none is given, the `ALFRED_API_KEY` environment variable is used as the API key.
   * @param options - Optional timeout and retry settings.
   * @throws {ConfigurationError} When no usable credentials are given or an option is invalid.
   */
  constructor(
    configuration: ClientConfiguration,
    auth: AuthConfiguration,
    options?: ClientOptions
  ) {
    this.configuration = configuration;
    this.transport = resolveOptions(options);
    const { baseURL } = configuration;
    const redirectGuard = refuseRedirectsOutside(baseURL);

    // Create default axios instance
    this._http = axios.create({
      baseURL,
      headers: {
        "Content-Type": "application/json",
        "User-Agent": `alfred-node/${moduleInfo.version}`,
      },
    });

    this._http.defaults.timeout = this.transport.timeout;

    // Answers are handed over exactly as Alfred sent them: no key is renamed.
    this._http.interceptors.response.use(undefined, (err) =>
      this.handleResponseError(err)
    );

    // Precedence: API key, then OAuth, then HMAC; the environment only when none was given
    if (auth.apiKey) this.authWithApiKey(auth.apiKey);
    else if (auth.oauth) this.authWithOAuth(auth.oauth);
    else if (auth.hmac)
      this.authWithHmac(auth.hmac.apiKey, auth.hmac.secretKey);
    else {
      const envKey = Env.castStringValue("ALFRED_API_KEY");
      if (envKey) this.authWithApiKey(envKey);
    }

    if (!this.authMethod)
      throw new ConfigurationError(
        "You must provide at least one valid authorization property."
      );

    // Axios runs this last-registered interceptor before HMAC serializes the body.
    this._http.interceptors.request.use((config) => {
      assertRequestOrigin(
        baseURL,
        this._http.getUri({ ...config, params: null })
      );
      if (
        config.beforeRedirect !== undefined &&
        config.beforeRedirect !== redirectGuard
      )
        throw new ConfigurationError(
          "Custom beforeRedirect hooks are not supported; the SDK enforces same-origin redirects."
        );
      config.beforeRedirect = redirectGuard;
      config.timeout ??= isFileTransfer(config) ? 0 : DEFAULT_TIMEOUT_MS;
      return config;
    });
  }

  /**
   * Sends the API key in the X-TagshelfAPI-Key header of every request. The key is set per
   * request, never in the instance defaults, so it cannot be read back from the client.
   * @param {string} apiKey - The API key used for authentication.
   */
  private authWithApiKey(apiKey: string) {
    this._http.interceptors.request.use((config) => {
      config.headers["X-TagshelfAPI-Key"] = apiKey;
      return config;
    });

    this.authMethod = AuthMethod.API_KEY;
  }

  /**
   * Handles authentication using OAuth by obtaining an access token and
   * setting it in the HTTP headers.
   * @param credentials - The username, the password and, for accounts that sign in with an
   * authenticator app, the one-time code or a function that returns it.
   */
  private authWithOAuth(credentials: OAuthCredentials) {
    this._http.interceptors.request.use(async (config) => {
      if (config.url === "/token") return config;

      // Get access token, sharing one token request between concurrent calls
      if (!this.#accessToken)
        this.#accessToken = await this.fetchAccessToken(credentials);

      config.headers.Authorization = `Bearer ${this.#accessToken}`;
      return config;
    });

    // Set auth method
    this.authMethod = AuthMethod.OAUTH;
  }

  /**
   * Signs every request the way the API verifies it. The `Authorization`
   * header is `amx <secretKey>:<signature>:<nonce>:<timestamp>`.
   * @param {string} apiKey - The signing key (base64). It is used to compute the
   * signature and is never sent.
   * @param {string} secretKey - Identifies your account to the API. It travels
   * in the `Authorization` header.
   */
  private authWithHmac(apiKey: string, secretKey: string) {
    this._http.interceptors.request.use((config) => {
      // The address exactly as axios's HTTP adapter requests it. The adapter
      // joins baseURL and url, lets the URL standard normalise the path, and
      // then appends params with its own serializer, which (unlike the URL
      // standard) leaves characters such as `'` as they are. Signing
      // `new URL(getUri(config)).href` would sign `%27` while `'` is sent.
      const joined = new URL(
        this._http.getUri({ ...config, params: undefined })
      );
      const url =
        joined.origin +
        this._http.getUri({
          ...config,
          baseURL: "",
          url: joined.pathname + joined.search,
        });
      // The bytes exactly as they will be sent
      const body = finalizeBody(config);

      config.headers.Authorization = buildHmacHeader(
        apiKey,
        secretKey,
        config.method as string,
        url,
        body,
        crypto.randomUUID(),
        Math.floor(Date.now() / 1000)
      );

      return config;
    });

    // Set auth method
    this.authMethod = AuthMethod.HMAC;
  }

  /**
   * Get access token.
   * @param credentials - The username, the password and the optional one-time code.
   */
  private async getToken({ username, password, otp }: OAuthCredentials) {
    try {
      const payload: Record<string, string> = {
        grant_type: "password",
        username,
        password,
      };
      // A function is asked for a fresh code each time a token is needed.
      const code = typeof otp === "function" ? await otp() : otp;
      if (code) payload.otp = String(code);
      const params = new URLSearchParams(payload);

      // The client's default content type is JSON; this body is a form.
      const resp = await this._http.post<TokenResponse>("/token", params, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      });
      if (!resp.data || !resp.data.access_token)
        throw new ConfigurationError(
          "Alfred did not return an access token for the username and password."
        );
      return resp.data;
    } catch (err) {
      // Refused credentials are configuration errors; rate limits and server errors are not
      if (
        err instanceof HTTPError &&
        err.status >= 400 &&
        err.status < 500 &&
        err.status !== 429
      )
        throw new ConfigurationError(
          `Alfred refused the username and password: ${err.message}`
        );

      throw err;
    }
  }

  /**
   * Returns a new access token, reusing the token request already in flight if there is one.
   */
  private async fetchAccessToken(credentials: OAuthCredentials) {
    if (!this.#tokenRequest)
      this.#tokenRequest = this.getToken(credentials).then(
        (token) => token.access_token as string
      );

    const request = this.#tokenRequest;
    try {
      return await request;
    } finally {
      if (this.#tokenRequest === request) this.#tokenRequest = undefined;
    }
  }

  /**
   * Handles a failed request: renews an expired OAuth token, retries reads that failed for a
   * temporary reason, and otherwise throws the matching AlfredError.
   */
  private async handleResponseError(err: unknown) {
    if (isAxiosError(err) && err.config) {
      const config = err.config as RetryableRequestConfig;

      // When using OAuth, retry an API request once with a new token to handle expirations.
      // A 401 from /token itself means the credentials were refused: never send them again.
      if (
        !config._retry &&
        err.response?.status === 401 &&
        this.authMethod === AuthMethod.OAUTH &&
        config.url !== "/token"
      ) {
        config._retry = true;
        this.#accessToken = "";
        return this._http(config);
      }

      // Retry reads that failed for a temporary reason
      const attempt = config._retryCount ?? 0;
      if (attempt < this.transport.maxRetries && isRetryable(err, config)) {
        config._retryCount = attempt + 1;
        await this._sleep(retryDelay(err, attempt), config);
        return this._http(config);
      }
    }

    throw toAlfredError(err);
  }

  /**
   * Returns the version of the package.
   */
  version() {
    return moduleInfo.version;
  }

  /**
   * A safe summary of the client for JSON serialization: no credentials.
   */
  toJSON(): AlfredClientSummary {
    return {
      baseURL: this.configuration.baseURL,
      environment: this.configuration.environment,
      authMethod: this.authMethod,
      version: this.version(),
    };
  }

  /**
   * What `util.inspect` and `console.log` show: the same safe summary as {@link toJSON}.
   */
  [inspect.custom]() {
    return `AlfredClient ${inspect(this.toJSON())}`;
  }

  get accounts(): Accounts {
    if (!this._accounts) this._accounts = new Accounts(this);
    return this._accounts;
  }

  get sessions(): Sessions {
    if (!this._sessions) this._sessions = new Sessions(this);
    return this._sessions;
  }

  get jobs(): Jobs {
    if (!this._jobs) this._jobs = new Jobs(this);
    return this._jobs;
  }
  get dataPoints(): DataPoints {
    if (!this._dataPoints) this._dataPoints = new DataPoints(this);
    return this._dataPoints;
  }

  get files(): Files {
    if (!this._files) this._files = new Files(this);
    return this._files;
  }

  get classifications(): Classifications {
    if (!this._classifications)
      this._classifications = new Classifications(this);
    return this._classifications;
  }

  /** Document types, which the API calls tags. */
  get tags(): Tags {
    if (!this._tags) this._tags = new Tags(this);
    return this._tags;
  }

  get search(): Search {
    if (!this._search) this._search = new Search(this);
    return this._search;
  }

  /** Remote sources: named storage locations jobs can read files from. */
  get sources(): Sources {
    if (!this._sources) this._sources = new Sources(this);
    return this._sources;
  }
}
