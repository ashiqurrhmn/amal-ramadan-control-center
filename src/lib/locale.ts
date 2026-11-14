import type { Locale } from "@/features/ramadan-admin/contracts";

export const LOCALES: readonly Locale[] = ["en", "bn", "ur", "ar"];

export const LOCALE_LABEL: Record<Locale, string> = {
  en: "English",
  bn: "Bengali",
  ur: "Urdu",
  ar: "Arabic",
};

/** Urdu and Arabic are written from right to left. */
export function isRtl(locale: Locale): boolean {
  return locale === "ur" || locale === "ar";
}

export function localeFontClass(locale: Locale): string {
  switch (locale) {
    case "bn":
      return "text-bengali";
    case "ur":
      return "text-urdu";
    case "ar":
      return "text-arabic-ui";
    default:
      return "";
  }
}

/** Direction and font class for an input or textarea in the given language. */
export function localeTextProps(locale: Locale): { dir: "rtl" | "ltr"; className: string } {
  return { dir: isRtl(locale) ? "rtl" : "ltr", className: localeFontClass(locale) };
}
