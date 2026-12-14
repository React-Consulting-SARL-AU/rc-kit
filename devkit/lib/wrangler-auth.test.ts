import { describe, expect, test } from "bun:test"

import type { CliAccess } from "./cli-access"
import {
  cloudflareApiToken,
  wranglerAuth,
  wranglerAuthEnv,
} from "./wrangler-auth"

function countingAccess(values: Record<string, string>) {
  const keys: string[] = []
  const access: CliAccess = (key) => {
    keys.push(key)

    const value = values[key]

    return value ? { ok: true, value } : { ok: false, reason: `${key} absent` }
  }

  return { access, keys }
}

describe("cloudflareApiToken", () => {
  test("prefers CLOUDFLARE_API_TOKEN, then CLI_CLOUDFLARE_TOKEN from the reader", () => {
    const { access, keys } = countingAccess({
      CLI_CLOUDFLARE_TOKEN: "from-shared",
    })

    expect(
      cloudflareApiToken(access, { CLOUDFLARE_API_TOKEN: "from-env" })
    ).toEqual({ ok: true, value: "from-env" })
    expect(keys).toEqual([])
    expect(cloudflareApiToken(access, { CLOUDFLARE_API_TOKEN: " " })).toEqual({
      ok: true,
      value: "from-shared",
    })
  })
})

describe("wranglerAuthEnv", () => {
  test("passes the shared token and the target account to wrangler", () => {
    const { access } = countingAccess({ CLI_CLOUDFLARE_TOKEN: "from-shared" })

    expect(wranglerAuthEnv(access, "account-1", {})).toEqual({
      CLOUDFLARE_API_TOKEN: "from-shared",
      CLOUDFLARE_ACCOUNT_ID: "account-1",
    })
    expect(wranglerAuthEnv(access, undefined, {})).toEqual({
      CLOUDFLARE_API_TOKEN: "from-shared",
    })
  })

  test("keeps a token and an account already in the environment", () => {
    const { access, keys } = countingAccess({
      CLI_CLOUDFLARE_TOKEN: "from-shared",
    })

    expect(
      wranglerAuthEnv(access, "account-1", { CLOUDFLARE_API_TOKEN: "mine" })
    ).toEqual({})
    expect(keys).toEqual([])
    expect(
      wranglerAuthEnv(access, "account-1", { CLOUDFLARE_ACCOUNT_ID: "mine" })
    ).toEqual({ CLOUDFLARE_API_TOKEN: "from-shared" })
  })

  test("leaves wrangler on its own login when the token can't be read", () => {
    const { access } = countingAccess({})

    expect(wranglerAuthEnv(access, "account-1", {})).toEqual({})
  })

  test("shares one reader between call sites with their own account", () => {
    const { access, keys } = countingAccess({
      CLI_CLOUDFLARE_TOKEN: "from-shared",
    })
    const auth = wranglerAuth(access, {})

    expect(auth("a")).toMatchObject({ CLOUDFLARE_ACCOUNT_ID: "a" })
    expect(auth("b")).toMatchObject({ CLOUDFLARE_ACCOUNT_ID: "b" })
    expect(keys).toEqual(["CLI_CLOUDFLARE_TOKEN", "CLI_CLOUDFLARE_TOKEN"])
  })
})
