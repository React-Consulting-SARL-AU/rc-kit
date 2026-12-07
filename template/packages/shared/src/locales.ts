export const LOCALES = ["fr"] as const

export type TLocale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: TLocale = "fr"

export const LOCALE_TAGS: Record<TLocale, string> = {
  fr: "fr-FR",
}

export function isLocale(value: unknown): value is TLocale {
  return LOCALES.includes(value as TLocale)
}

export function preferredLocale(acceptLanguage: string | null): TLocale {
  if (!acceptLanguage) return DEFAULT_LOCALE

  const ranked = acceptLanguage
    .split(",")
    .map((entry, order) => {
      const [tag = "", ...params] = entry.trim().split(";")
      const quality = params
        .map((param) => param.trim())
        .find((param) => param.startsWith("q="))

      return {
        language: tag.split("-")[0]?.toLowerCase(),
        order,
        quality: quality ? Number(quality.slice(2)) : 1,
      }
    })
    .filter((entry) => entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.order - b.order)

  return ranked.map((entry) => entry.language).find(isLocale) ?? DEFAULT_LOCALE
}
