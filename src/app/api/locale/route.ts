import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import { users } from "@/db/schema";
import { LOCALE_COOKIE, normalizeLocale } from "@/i18n/request";
import { getCurrentAuthContext } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";

const bodySchema = z.object({ locale: z.enum(["en", "ar"]) });

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = bodySchema.parse(json);
    const locale = normalizeLocale(parsed.locale);

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");

    const store = await cookies();
    store.set(LOCALE_COOKIE, locale, {
      httpOnly: false,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    const auth = await getCurrentAuthContext();
    if (auth) {
      await withTenantContext({ bypassRls: true }, async (tx) => {
        await tx
          .update(users)
          .set({ preferredLocale: locale, updatedAt: new Date() })
          .where(eq(users.id, auth.userId));
      });
    }

    return jsonOk({ locale, dir: locale === "ar" ? "rtl" : "ltr" });
  } catch (err) {
    return handleApiError(err);
  }
}
