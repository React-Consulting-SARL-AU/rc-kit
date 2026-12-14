import { describe, expect, test } from "bun:test"

import {
  listDeployedSecrets,
  parseSecretList,
  routeSecrets,
  secretPayload,
  unroutedFields,
  wranglerTargetArgs,
} from "./secrets"
import { fakeRunner } from "./test-utils"
import type { Deployment } from "./wrangler"

const SECRETS = {
  BETTER_AUTH_SECRET: "a",
  TURNSTILE_SECRET_KEY: "b",
  WHATSAPP_ACCESS_TOKEN: "c",
  SITE_BUILD_API_TOKEN: "d",
}

function deployment(required: string[], usesEnv = true): Deployment {
  return {
    environment: "production",
    name: "adv-admin-prod",
    usesEnv,
    level: { name: "adv-admin-prod", secrets: { required } },
  }
}

describe("routeSecrets", () => {
  test("sends the required keys plus the optional ones Infisical fills", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET", "TURNSTILE_SECRET_KEY"]),
      optionalSecrets: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_APP_SECRET"],
      values: SECRETS,
    })

    expect(route).toEqual({
      app: "admin",
      worker: "adv-admin-prod",
      required: ["BETTER_AUTH_SECRET", "TURNSTILE_SECRET_KEY"],
      optional: ["WHATSAPP_ACCESS_TOKEN"],
      missing: [],
      keys: [
        "BETTER_AUTH_SECRET",
        "TURNSTILE_SECRET_KEY",
        "WHATSAPP_ACCESS_TOKEN",
      ],
    })
    expect(secretPayload(route, SECRETS, ["OLD_KEY"])).toEqual({
      BETTER_AUTH_SECRET: "a",
      TURNSTILE_SECRET_KEY: "b",
      WHATSAPP_ACCESS_TOKEN: "c",
      OLD_KEY: null,
    })
  })

  test("reports a required key Infisical leaves empty", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET", "RESEND_KEY"]),
      values: SECRETS,
    })

    expect(route.missing).toEqual(["RESEND_KEY"])
  })

  test("lists the Infisical secrets no Worker receives", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET"]),
      values: SECRETS,
    })

    expect(unroutedFields(SECRETS, [route], ["WHATSAPP_ACCESS_TOKEN"])).toEqual(
      ["TURNSTILE_SECRET_KEY", "SITE_BUILD_API_TOKEN"]
    )
  })

  test("never reports a CLI_ key as unrouted", () => {
    expect(
      unroutedFields({ CLI_CLOUDFLARE_TOKEN: "t", STRAY_KEY: "s" }, [])
    ).toEqual(["STRAY_KEY"])
  })
})

describe("wrangler helpers", () => {
  test("targets the source config, and the env when the Worker lives in one", () => {
    expect(wranglerTargetArgs("/p/wrangler.jsonc", deployment([]))).toEqual([
      "--config",
      "/p/wrangler.jsonc",
      "--env",
      "production",
    ])
    expect(
      wranglerTargetArgs("/p/wrangler.jsonc", deployment([], false))
    ).toEqual(["--config", "/p/wrangler.jsonc"])
  })

  test("reads the JSON of wrangler secret list, banner included", () => {
    expect(
      parseSecretList(
        '⛅️ wrangler 4.0\n[{"name":"A","type":"secret_text"},{"name":"B"}]'
      )
    ).toEqual(["A", "B"])
    expect(parseSecretList("not logged in")).toBeNull()
  })

  test("lists deployed secrets with the given wrangler credentials", () => {
    const { runner, calls } = fakeRunner(() => ({ stdout: '[{"name":"A"}]' }))

    expect(
      listDeployedSecrets({
        appDir: "/p",
        configPath: "/p/wrangler.jsonc",
        deployment: deployment([]),
        runner,
        env: { CLOUDFLARE_API_TOKEN: "shared" },
      })
    ).toEqual(["A"])
    expect(calls[0]?.options.env).toEqual({ CLOUDFLARE_API_TOKEN: "shared" })
  })
})
