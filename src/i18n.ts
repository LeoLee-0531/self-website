// English lives at "/" and Traditional Chinese at "/zh/". Every text is written
// once per language, side by side, so neither can be forgotten.

export const languages = {
  en: { href: "/", tag: "en", label: "English", short: "EN" },
  zh: { href: "/zh/", tag: "zh-Hant-TW", label: "中文", short: "中" },
};

export type Locale = keyof typeof languages;
export type Localized<T = string> = Record<Locale, T>;

/** `const { t, language, other } = useLocale(Astro.currentLocale)` */
export function useLocale(current: string | undefined) {
  const locale: Locale = current === "zh" ? "zh" : "en";
  return {
    t: <T>(text: Localized<T>) => text[locale],
    language: languages[locale],
    other: languages[locale === "zh" ? "en" : "zh"],
  };
}
