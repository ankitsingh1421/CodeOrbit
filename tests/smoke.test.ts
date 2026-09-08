import { describe, expect, it } from "vitest";

/**
 * Phase 1 smoke test.
 *
 * This does not test any CodeOrbit logic yet (there isn't any) — it exists
 * to prove that `npm run test` is wired up correctly across the monorepo
 * before we start building real functionality in Phase 2 onward.
 */
describe("project setup", () => {
  it("runs tests via Vitest", () => {
    expect(1 + 1).toBe(2);
  });
});
