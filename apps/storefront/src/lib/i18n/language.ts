export const LANGUAGE_COOKIE = "aztrade_lang"

export const STOREFRONT_LANGUAGES = ["he", "en", "ar"] as const

export type StorefrontLanguage = (typeof STOREFRONT_LANGUAGES)[number]

export const parseStorefrontLanguage = (
  value: string | undefined | null
): StorefrontLanguage => {
  if (value === "en" || value === "ar" || value === "he") return value
  return "he"
}

export const isRtlLanguage = (language: StorefrontLanguage) => language !== "en"

export const htmlLanguage = (language: StorefrontLanguage) => {
  if (language === "en") return "en"
  if (language === "ar") return "ar"
  return "he-IL"
}

export const moneyLocale = (language: StorefrontLanguage) => {
  if (language === "en") return "en-US"
  if (language === "ar") return "ar"
  return "he-IL"
}
