export type SupportedCurrency = "EGP" | "SAR" | "AED" | "USD";
export type Locale = "en" | "ar";

export function formatMoneyMinor(
  amountMinor: number,
  currency: SupportedCurrency = "EGP",
  locale: Locale = "en"
): string {
  const major = amountMinor / 100;
  // Always enforce Western Arabic digits (0-9) for commercial & SKU clarity in both EN and AR.
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-EG";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency,
    minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}

export function formatNumber(value: number, locale: Locale = "en"): string {
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  return new Intl.NumberFormat(intlLocale).format(value);
}

export function formatDate(
  dateInput: Date | string | number | null | undefined,
  locale: Locale = "en"
): string {
  if (!dateInput) return "—";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatDateTime(
  dateInput: Date | string | number | null | undefined,
  locale: Locale = "en"
): string {
  if (!dateInput) return "—";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "—";
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatBytes(bytes: number | null | undefined, locale: Locale = "en"): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${formatNumber(Number(val.toFixed(2)), locale)} ${units[idx]}`;
}

export function pickLocalized<T extends string | null | undefined>(
  locale: Locale,
  en: T,
  ar: T
): string {
  if (locale === "ar") {
    return (ar || en || "") as string;
  }
  return (en || ar || "") as string;
}
