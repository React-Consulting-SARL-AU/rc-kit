import { describe, expect, test } from "bun:test"

import { declaredBuildSecrets, planBuildVariables } from "./build-variables"
import { type RcConfig, validateConfig } from "./config"
import { cloudflareToken, pushBuildVariables } from "./push-build-variables"
import type { WorkerBuilds } from "./workers-builds"

const CONFIG: RcConfig = {
  project: "acme",
  prefix: "acm",
  account: "react-consulting",
  infisical: { projectId: "00000000-0000-0000-0000-000000000000" },
  build: {
    vars: { SKIP_DEPENDENCY_INSTALL: "1", MODE: "shared" },
    secrets: ["SENTRY_AUTH_TOKEN"],
  },
  apps: {
    api: {
      path: "apps/api",
      build: { vars: { MODE: "api" }, secrets: ["MIGRATE_DATABASE_URL"] },
    },
    web: { path: "apps/web" },
  },
}

describe("planBuildVariables", () => {
  test("adds the variables of the app to the shared ones, the app winning", () => {
    expect(
      planBuildVariables(CONFIG, "api", {
        SENTRY_AUTH_TOKEN: "sentry",
        MIGRATE_DATABASE_URL: "postgres",
        OTHER: "ignored",
      })
    ).toEqual({
      variables: {
        SKIP_DEPENDENCY_INSTALL: { value: "1", is_secret: false },
        MODE: { value: "api", is_secret: false },
        SENTRY_AUTH_TOKEN: { value: "sentry", is_secret: true },
        MIGRATE_DATABASE_URL: { value: "postgres", is_secret: true },
      },
      missing: [],
    })
  })

  test("keeps the secret of one app away from the others", () => {
    const plan = planBuildVariables(CONFIG, "web", { SENTRY_AUTH_TOKEN: "s" })

    expect(Object.keys(plan.variables)).not.toContain("MIGRATE_DATABASE_URL")
    expect(plan.variables.MODE?.value).toBe("shared")
  })

  test("reports a secret Infisical leaves empty", () => {
    expect(
      planBuildVariables(CONFIG, "api", { SENTRY_AUTH_TOKEN: "s" }).missing
    ).toEqual(["MIGRATE_DATABASE_URL"])
  })

  test("writes a public key read from Infisical in clear, and reports it when empty", () => {
    const config: RcConfig = {
      ...CONFIG,
      apps: {
        web: {
          path: "apps/web",
          build: { public: ["PUBLIC_TURNSTILE_SITE_KEY"] },
        },
      },
    }

    expect(
      planBuildVariables(config, "web", {
        SENTRY_AUTH_TOKEN: "s",
        PUBLIC_TURNSTILE_SITE_KEY: "0x4site",
      }).variables.PUBLIC_TURNSTILE_SITE_KEY
    ).toEqual({ value: "0x4site", is_secret: false })
    expect(
      planBuildVariables(config, "web", { SENTRY_AUTH_TOKEN: "s" }).missing
    ).toEqual(["PUBLIC_TURNSTILE_SITE_KEY"])
    expect(validateConfig(config)).toEqual([])
  })

  test("plans nothing without a build key", () => {
    expect(
      planBuildVariables({ ...CONFIG, build: undefined }, "web", {})
    ).toEqual({ variables: {}, missing: [] })
  })
})

describe("configuration", () => {
  test("accepts the build keys and names the declared secrets", () => {
    expect(validateConfig(CONFIG)).toEqual([])
    expect(declaredBuildSecrets(CONFIG)).toEqual([
      "SENTRY_AUTH_TOKEN",
      "MIGRATE_DATABASE_URL",
    ])
  })

  test("refuses an unknown build key", () => {
    expect(validateConfig({ ...CONFIG, build: { variables: {} } })).not.toEqual(
      []
    )
  })
})

describe("pushBuildVariables", () => {
  const variables = { SENTRY_AUTH_TOKEN: { value: "s", is_secret: true } }

  test("writes production only, and names the variables it does not manage", async () => {
    const scopes: unknown[] = []
    const builds: WorkerBuilds = {
      write: async (_worker, _variables, written) => {
        scopes.push(written)

        return ["SENTRY_AUTH_TOKEN", "BY_HAND"]
      },
    }

    expect(
      await pushBuildVariables(
        [{ worker: "acm-api-prod", accountId: "acc", variables }],
        () => builds
      )
    ).toEqual([{ worker: "acm-api-prod", unmanaged: ["BY_HAND"], error: null }])
    expect(scopes).toEqual([["production"]])
  })

  test("goes on with the next Worker after a failure", async () => {
    const results = await pushBuildVariables(
      ["acm-api-prod", "acm-web-prod"].map((worker) => ({
        worker,
        accountId: "acc",
        variables,
      })),
      () => ({
        write: async (worker) => {
          if (worker === "acm-api-prod") {
            throw new Error("refusé")
          }

          return []
        },
      })
    )

    expect(results.map(({ error }) => error)).toEqual(["refusé", null])
  })
})

describe("cloudflareToken", () => {
  test("prefers CLOUDFLARE_API_TOKEN, then CLI_CLOUDFLARE_TOKEN from Infisical", () => {
    expect(
      cloudflareToken(
        { CLOUDFLARE_API_TOKEN: "from-env" },
        { CLI_CLOUDFLARE_TOKEN: "from-infisical" }
      )
    ).toBe("from-env")
    expect(
      cloudflareToken({}, { CLI_CLOUDFLARE_TOKEN: "from-infisical" })
    ).toBe("from-infisical")
    expect(cloudflareToken({ CLOUDFLARE_API_TOKEN: " " }, {})).toBeUndefined()
  })
})
