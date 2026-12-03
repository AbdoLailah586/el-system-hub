import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/crypto/encryption";
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from "@/lib/auth/totp";
import { hasPermission } from "@/lib/auth/rbac";

const TEST_HEX_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("Security, Argon2id, AES-256-GCM, 2FA TOTP & RBAC", () => {
  it("hashes and verifies passwords with Argon2id and rejects mismatches", async () => {
    const hash = await hashPassword("Sup3rS3cur3!Pass");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword("Sup3rS3cur3!Pass", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword1", hash)).toBe(false);
    expect(await verifyPassword("Sup3rS3cur3!Pass", "$bcrypt$invalid")).toBe(false);
  });

  it("encrypts and decrypts secrets with AES-256-GCM and detects tampering", () => {
    const plain = "napi_live_secret_token_987654321";
    const cipher = encryptSecret(plain, TEST_HEX_KEY);
    expect(cipher).not.toContain(plain);
    expect(decryptSecret(cipher, TEST_HEX_KEY)).toBe(plain);

    const parts = cipher.split(":");
    parts[3] = parts[3].slice(0, -2) + "AA";
    expect(() => decryptSecret(parts.join(":"), TEST_HEX_KEY)).toThrow();
    expect(maskSecret(plain)).toBe("nap••••••••4321");
  });

  it("generates and verifies RFC 6238 TOTP codes across drift window", () => {
    const secret = generateTotpSecret();
    const now = 1_760_000_000_000;
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, code, now + 30_000)).toBe(true);
    expect(verifyTotpCode(secret, "000000", now + 120_000)).toBe(false);

    const uri = buildOtpAuthUri({ email: "admin@elsystemhub.com", secret });
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain("el%20system%20hub");
    expect(generateRecoveryCodes(8)).toHaveLength(8);
  });

  it("checks RBAC permissions cleanly", () => {
    expect(hasPermission(["clients.read", "billing.write"], "billing.write")).toBe(true);
    expect(hasPermission(["clients.read"], "secrets.manage")).toBe(false);
  });
});
