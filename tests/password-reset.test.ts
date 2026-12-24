import { describe, expect, it } from "vitest";
import { createPasswordResetToken, hashPasswordResetToken } from "@/lib/password-reset";

describe("password reset tokens", () => {
  it("creates high-entropy URL-safe tokens", () => {
    const token = createPasswordResetToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(createPasswordResetToken()).not.toBe(token);
  });

  it("stores a deterministic SHA-256 digest rather than the raw token", () => {
    const token = createPasswordResetToken();
    const digest = hashPasswordResetToken(token);
    expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(digest).not.toBe(token);
    expect(hashPasswordResetToken(token)).toBe(digest);
  });
});
