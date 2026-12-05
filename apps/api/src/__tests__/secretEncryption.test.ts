import { describe, it, expect } from "vitest";
import { encryptSecret, decryptSecret } from "../services/secretEncryption.js";

describe("secret encryption", () => {
  it("encrypts and decrypts values with authenticated encryption", () => {
    const key = Buffer.alloc(32, 4).toString("base64");
    const encrypted = encryptSecret("postgres://example/db", key);

    expect(encrypted.ciphertext).not.toContain("postgres");
    expect(decryptSecret(encrypted.ciphertext, encrypted.iv, encrypted.tag, key)).toBe(
      "postgres://example/db",
    );
  });

  it("rejects ciphertext tampering", () => {
    const key = Buffer.alloc(32, 9).toString("base64");
    const encrypted = encryptSecret("secret", key);
    expect(() =>
      decryptSecret(`${encrypted.ciphertext.slice(0, -2)}AA`, encrypted.iv, encrypted.tag, key),
    ).toThrow();
  });

  it("rejects a key that is not exactly 32 bytes", () => {
    expect(() => encryptSecret("secret", Buffer.alloc(16).toString("base64"))).toThrow(
      "32 bytes",
    );
  });
});
