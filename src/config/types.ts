export type Environment = "staging" | "production";

export interface AuthConfiguration {
  apiKey?: string;
  oauth?: {
    username: string;
    password: string;
    /**
     * The one-time code of an account that signs in with an authenticator
     * app. A code is valid for seconds, so pass a function that returns the
     * current code: it is called each time the client needs a new token.
     */
    otp?: string | (() => string | Promise<string>);
  };
  hmac?: {
    apiKey: string;
    secretKey: string;
  };
}

export enum AuthMethod {
  API_KEY = "apikey",
  OAUTH = "oauth",
  HMAC = "hmac",
}
