import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export type SupportedLocale = "en" | "ar";
export const LOCALE_COOKIE = "esh_locale";

export function normalizeLocale(value: string | undefined | null): SupportedLocale {
  return value === "ar" ? "ar" : "en";
}

export async function loadLocaleMessages(locale: SupportedLocale) {
  const [common, pub, admin, portal] = await Promise.all([
    import(`@/locales/${locale}/common.json`),
    import(`@/locales/${locale}/public.json`),
    import(`@/locales/${locale}/admin.json`),
    import(`@/locales/${locale}/portal.json`),
  ]);

  return {
    common: common.default,
    public: pub.default,
    admin: admin.default,
    portal: portal.default,
  };
}

export default getRequestConfig(async () => {
  const store = await cookies();
  const locale = normalizeLocale(store.get(LOCALE_COOKIE)?.value);
  return {
    locale,
    messages: await loadLocaleMessages(locale),
  };
});
