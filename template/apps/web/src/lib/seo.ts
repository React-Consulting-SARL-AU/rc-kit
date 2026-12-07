import { SITE_ORIGIN } from "@tpl/shared/edge/origins"
import { DEFAULT_LOCALE, LOCALES, type TLocale } from "@tpl/shared/locales"

import { pagePath, type TPageId } from "@/lib/i18n"

export function absoluteUrl(path: string) {
  return new URL(path, SITE_ORIGIN).href
}

export function xDefaultUrl(page: TPageId) {
  return absoluteUrl(page === "home" ? "/" : pagePath(page, DEFAULT_LOCALE))
}

export function alternateUrls(page: TPageId) {
  return LOCALES.map((locale: TLocale) => ({
    locale,
    href: absoluteUrl(pagePath(page, locale)),
  }))
}
