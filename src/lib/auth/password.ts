import crypto from "node:crypto";
import { argon2idAsync } from "@noble/hashes/argon2";

const ARGON_CONFIG = {
  m: 19_456, // 19 MiB (OWASP baseline)
  t: 2,
  p: 1,
  dkLen: 32,
};

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 10) {
    throw new Error("Password must be at least 10 characters long.");
  }
  const salt = crypto.randomBytes(16);
  const derived = await argon2idAsync(
    new TextEncoder().encode(password),
    salt,
    ARGON_CONFIG
  );
  const saltB64 = Buffer.from(salt).toString("base64");
  const hashB64 = Buffer.from(derived).toString("base64");
  return `$argon2id$v=19$m=${ARGON_CONFIG.m},t=${ARGON_CONFIG.t},p=${ARGON_CONFIG.p}$${saltB64}$${hashB64}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const parts = storedHash.split("$");
    // ["", "argon2id", "v=19", "m=...,t=...,p=...", saltB64, hashB64]
    if (parts.length !== 6 || parts[1] !== "argon2id") {
      return false;
    }
    const paramPairs = Object.fromEntries(
      parts[3].split(",").map((kv) => {
        const [k, v] = kv.split("=");
        return [k, Number(v)];
      })
    );
    const m = paramPairs.m;
    const t = paramPairs.t;
    const p = paramPairs.p;
    if (!Number.isFinite(m) || !Number.isFinite(t) || !Number.isFinite(p)) {
      return false;
    }
    const salt = Buffer.from(parts[4], "base64");
    const expected = Buffer.from(parts[5], "base64");
    const actual = await argon2idAsync(new TextEncoder().encode(password), salt, {
      m,
      t,
      p,
      dkLen: expected.length,
    });
    const actualBuf = Buffer.from(actual);
    if (actualBuf.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(actualBuf, expected);
  } catch {
    return false;
  }
}
