import { describe, expect, test } from "bun:test"

import {
  parseSecretList,
  routeSecrets,
  secretPayload,
  unroutedFields,
  wranglerTargetArgs,
} from "./secrets"
import type { Deployment } from "./wrangler"

const NOTE = {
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
  test("sends the required keys plus the optional ones the note fills", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET", "TURNSTILE_SECRET_KEY"]),
      optionalSecrets: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_APP_SECRET"],
      note: NOTE,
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
    expect(secretPayload(route, NOTE, ["OLD_KEY"])).toEqual({
      BETTER_AUTH_SECRET: "a",
      TURNSTILE_SECRET_KEY: "b",
      WHATSAPP_ACCESS_TOKEN: "c",
      OLD_KEY: null,
    })
  })

  test("reports a required key the note leaves empty", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET", "RESEND_KEY"]),
      note: NOTE,
    })

    expect(route.missing).toEqual(["RESEND_KEY"])
  })

  test("lists the note fields no Worker receives", () => {
    const route = routeSecrets({
      app: "admin",
      deployment: deployment(["BETTER_AUTH_SECRET"]),
      note: NOTE,
    })

    expect(unroutedFields(NOTE, [route], ["WHATSAPP_ACCESS_TOKEN"])).toEqual([
      "TURNSTILE_SECRET_KEY",
      "SITE_BUILD_API_TOKEN",
    ])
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
})
