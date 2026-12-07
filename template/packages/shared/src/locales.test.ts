import { describe, expect, test } from "bun:test"
import { DEFAULT_LOCALE, preferredLocale } from "./locales"

describe("preferredLocale", () => {
  test("falls back to the default locale without a header", () => {
    expect(preferredLocale(null)).toBe(DEFAULT_LOCALE)
  })

  test("keeps a supported language from the header", () => {
    expect(preferredLocale("fr-MA,fr;q=0.9")).toBe("fr")
  })

  test("ignores unsupported and refused languages", () => {
    expect(preferredLocale("xx-YY,fr;q=0")).toBe(DEFAULT_LOCALE)
  })
})
