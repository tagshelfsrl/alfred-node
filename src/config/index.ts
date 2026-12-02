import { Environment } from "../enums";

export interface ClientConfiguration {
  baseURL: string;
  realTimeURL: string;
  version: number;
  environment: Environment;
}

export interface ClientConfigurationOverrides {
  baseURL?: string;
  realTimeURL?: string;
}

export class Configuration {
  static default(env: Environment): ClientConfiguration {
    return this.v1(env);
  }

  static v1(
    env: Environment,
    overrides?: ClientConfigurationOverrides
  ): ClientConfiguration {
    if (env === Environment.Staging) {
      return {
        baseURL: overrides?.baseURL
          ? overrides.baseURL
          : "https://staging.tagshelf.com",
        realTimeURL: overrides?.realTimeURL
          ? overrides.realTimeURL
          : "https://sockets.tagshelf.dev",
        version: 1,
        environment: Environment.Staging,
      };
    }

    return {
      baseURL: overrides?.baseURL
        ? overrides.baseURL
        : "https://app.tagshelf.com",
      realTimeURL: overrides?.realTimeURL
        ? overrides.realTimeURL
        : "https://sockets.tagshelf.io",
      version: 1,
      environment: Environment.Production,
    };
  }
}
