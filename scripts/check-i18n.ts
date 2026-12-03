import fs from "node:fs";
import path from "node:path";

const LOCALES_DIR = path.resolve(process.cwd(), "src/locales");
const NAMESPACES = ["common.json", "public.json", "admin.json", "portal.json"];

function collectLeafPaths(obj: unknown, prefix = ""): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof obj === "string") {
    result.set(prefix, obj);
    return result;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      const sub = collectLeafPaths(item, `${prefix}[${idx}]`);
      sub.forEach((v, k) => result.set(k, v));
    });
    return result;
  }
  if (obj && typeof obj === "object") {
    for (const [key, val] of Object.entries(obj as Record<string, unknown>)) {
      const next = prefix ? `${prefix}.${key}` : key;
      const sub = collectLeafPaths(val, next);
      sub.forEach((v, k) => result.set(k, v));
    }
  }
  return result;
}

export function auditLocales(): { ok: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const ns of NAMESPACES) {
    const enPath = path.join(LOCALES_DIR, "en", ns);
    const arPath = path.join(LOCALES_DIR, "ar", ns);
    if (!fs.existsSync(enPath) || !fs.existsSync(arPath)) {
      errors.push(`Missing namespace file: ${ns}`);
      continue;
    }

    const enJson = JSON.parse(fs.readFileSync(enPath, "utf8"));
    const arJson = JSON.parse(fs.readFileSync(arPath, "utf8"));
    const enLeaves = collectLeafPaths(enJson);
    const arLeaves = collectLeafPaths(arJson);

    for (const [k, v] of enLeaves.entries()) {
      if (!arLeaves.has(k)) {
        errors.push(`[${ns}] Missing Arabic key: ${k}`);
      } else if (!arLeaves.get(k)?.trim()) {
        errors.push(`[${ns}] Empty Arabic translation: ${k}`);
      }
      if (!v.trim()) {
        errors.push(`[${ns}] Empty English translation: ${k}`);
      }
    }

    for (const k of arLeaves.keys()) {
      if (!enLeaves.has(k)) {
        errors.push(`[${ns}] Extra Arabic key missing in English: ${k}`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}

if (require.main === module) {
  const res = auditLocales();
  if (!res.ok) {
    console.error("i18n parity check FAILED:\n" + res.errors.join("\n"));
    process.exit(1);
  }
  console.log("i18n parity check PASSED: 100% EN/AR symmetry across all namespaces.");
}
