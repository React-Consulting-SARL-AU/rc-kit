import { DEFAULT_LOCALE, isLocale, type TLocale } from "@tpl/shared/locales"

export const PAGE_IDS = ["home"] as const

export type TPageId = (typeof PAGE_IDS)[number]

const PAGE_PATHS: Record<TPageId, Record<TLocale, string>> = {
  home: { fr: "/fr/" },
}

export function pagePath(page: TPageId, locale: TLocale) {
  return PAGE_PATHS[page][locale]
}

export function localeFromPath(pathname: string): TLocale {
  const segment = pathname.split("/")[1]

  return isLocale(segment) ? segment : DEFAULT_LOCALE
}
