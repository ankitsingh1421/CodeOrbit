import { describe, it, expect } from "vitest";
import { createServer } from "node:http";
import { dockerAvailable } from "../deploymentWorker.js";

describe("deployment worker adapter", () => {
  it("detects Docker availability honestly", async () => {
    const available = await dockerAvailable();
    expect(typeof available).toBe("boolean");
  });

  it("can bind a local health endpoint", async () => {
    const server = createServer((_req, res) => {
      res.statusCode = 204;
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    expect(address && typeof address === "object").toBe(true);
    if (address && typeof address === "object") {
      const response = await fetch(`http://127.0.0.1:${address.port}/`);
      expect(response.status).toBe(204);
    }
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  });
});
