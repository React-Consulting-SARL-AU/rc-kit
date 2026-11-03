export const LOCALES = ["fr"] as const

export type TLocale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: TLocale = "fr"

export const LOCALE_TAGS: Record<TLocale, string> = {
  fr: "fr-FR",
}

export function isLocale(value: unknown): value is TLocale {
  return LOCALES.includes(value as TLocale)
}
