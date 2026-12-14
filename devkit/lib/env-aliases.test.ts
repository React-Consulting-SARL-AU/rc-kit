import { describe, expect, test } from "bun:test"

import { aliasedKeys, withEnvAliases } from "./env-aliases"

describe("withEnvAliases", () => {
  test("copies the source value under each alias", () => {
    expect(
      withEnvAliases(
        { TURNSTILE_SITE_KEY: "0x4site" },
        {
          PUBLIC_TURNSTILE_SITE_KEY: "TURNSTILE_SITE_KEY",
          VITE_TURNSTILE_SITE_KEY: "TURNSTILE_SITE_KEY",
        }
      )
    ).toEqual({
      PUBLIC_TURNSTILE_SITE_KEY: "0x4site",
      TURNSTILE_SITE_KEY: "0x4site",
      VITE_TURNSTILE_SITE_KEY: "0x4site",
    })
  })

  test("the source wins over a stale alias left in Infisical", () => {
    expect(
      withEnvAliases(
        { TURNSTILE_SITE_KEY: "new", VITE_TURNSTILE_SITE_KEY: "old" },
        { VITE_TURNSTILE_SITE_KEY: "TURNSTILE_SITE_KEY" }
      ).VITE_TURNSTILE_SITE_KEY
    ).toBe("new")
  })

  test("skips an alias whose source is absent", () => {
    expect(
      withEnvAliases({}, { VITE_TURNSTILE_SITE_KEY: "TURNSTILE_SITE_KEY" })
    ).toEqual({})
  })

  test("lists aliases and their sources", () => {
    expect(aliasedKeys({ VITE_X: "X" })).toEqual(["VITE_X", "X"])
    expect(aliasedKeys(undefined)).toEqual([])
  })
})
