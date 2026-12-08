import { afterEach, describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const originalEnv = {
  apiPort: process.env.API_PORT,
  port: process.env.PORT,
  nodeEnv: process.env.NODE_ENV,
};

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
  } else {
    process.env[name] = value;
  }
}

describe("loadEnv port", () => {
  afterEach(() => {
    restoreEnv("API_PORT", originalEnv.apiPort);
    restoreEnv("PORT", originalEnv.port);
    restoreEnv("NODE_ENV", originalEnv.nodeEnv);
  });

  it("uses the platform PORT when API_PORT is not set", () => {
    process.env.NODE_ENV = "test";
    delete process.env.API_PORT;
    process.env.PORT = "8080";

    expect(loadEnv().port).toBe(8080);
  });

  it("prefers API_PORT when both port variables are set", () => {
    process.env.NODE_ENV = "test";
    process.env.API_PORT = "4001";
    process.env.PORT = "8080";

    expect(loadEnv().port).toBe(4001);
  });
});
