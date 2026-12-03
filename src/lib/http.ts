import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/session";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown
) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(details ? { details } : {}) } },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return jsonError(err.status, err.code, err.message);
  }
  if (err instanceof ZodError) {
    return jsonError(400, "VALIDATION_ERROR", "Invalid request payload.", err.flatten());
  }
  if (err instanceof Error) {
    return jsonError(400, "OPERATION_FAILED", err.message);
  }
  return jsonError(500, "INTERNAL_ERROR", "An unexpected server error occurred.");
}
