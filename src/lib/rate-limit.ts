const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  const existing = buckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    const next = { count: 1, resetAt: now + params.windowMs };
    buckets.set(params.key, next);
    return { allowed: true, remaining: params.maxRequests - 1, resetAt: next.resetAt };
  }
  if (existing.count >= params.maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.maxRequests - existing.count),
    resetAt: existing.resetAt,
  };
}

export async function verifyTurnstileToken(params: {
  token?: string;
  ip?: string;
}): Promise<{ ok: boolean; skipped: boolean; reason?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { ok: true, skipped: true };
  }
  if (!params.token) {
    return { ok: false, skipped: false, reason: "Missing spam verification token." };
  }
  try {
    const body = new URLSearchParams({
      secret,
      response: params.token,
      ...(params.ip ? { remoteip: params.ip } : {}),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return { ok: Boolean(data.success), skipped: false };
  } catch {
    return { ok: false, skipped: false, reason: "Turnstile verification network error." };
  }
}
