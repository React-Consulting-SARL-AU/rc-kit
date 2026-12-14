import { describe, expect, test } from "bun:test"

import {
  deployOrder,
  infisicalEnvironment,
  infisicalTarget,
  parseConfig,
  type RcConfig,
  validateConfig,
} from "./config"

const VALID: RcConfig = {
  project: "contoso-immo",
  prefix: "gio",
  account: "contoso",
  apps: {
    admin: { path: "apps/admin" },
    web: { path: "apps/web", dependsOn: ["admin"] },
  },
  infisical: { projectId: "11111111-1111-4111-8111-111111111111" },
  devEnvFiles: [
    { path: "apps/admin/.dev.vars" },
    { path: "apps/web/.env", include: ["PUBLIC_*"] },
  ],
  naming: { legacy: [] },
}

describe("validateConfig", () => {
  test("accepts the example of docs/rc-config.md", async () => {
    const doc = await Bun.file(
      new URL("../../docs/rc-config.md", import.meta.url)
    ).text()
    const example = doc.match(/```jsonc\n([\s\S]*?)```/)?.[1] ?? ""

    expect(parseConfig(example, "rc.config.json").prefix).toBe("ctm")
    expect(validateConfig(VALID)).toEqual([])
  })

  test("reports schema errors with their JSON pointer", () => {
    expect(
      validateConfig({
        ...VALID,
        prefix: "contoso",
        account: "Acme Co",
        extra: true,
        apps: { admin: {} },
      })
    ).toEqual([
      "/prefix : « contoso » ne respecte pas ^[a-z]{3}$",
      "/account : « Acme Co » ne respecte pas ^[a-z][a-z0-9-]*$",
      "/apps/admin : propriété requise « path » absente",
      "/extra : propriété inconnue",
    ])
  })

  test("checks the database block against its provider", () => {
    const production = { projectId: "little-river-1", projectName: "contoso" }

    expect(
      validateConfig({
        ...VALID,
        database: { provider: "neon", neon: { production } },
      })
    ).toEqual([])
    expect(
      validateConfig({ ...VALID, database: { provider: "neon" } })
    ).toEqual(["/database/neon : requis avec provider neon"])
    expect(
      validateConfig({
        ...VALID,
        database: {
          provider: "neon",
          neon: { production, devProjectName: "contoso" },
        },
      })
    ).toEqual([
      "/database/neon/devProjectName : la base de dev doit être un autre projet que la production",
    ])
    expect(
      validateConfig({
        ...VALID,
        database: { provider: "d1", d1: { app: "api", binding: "DB" } },
      })
    ).toEqual(["/database/d1/app : app inconnue « api »"])
  })

  test("validates the prisma and i18n keys", () => {
    expect(
      validateConfig({
        ...VALID,
        prisma: {
          stamp: "src/generated/.stamp",
          runtimePatch: { markers: ["LazyGraphNodes"] },
        },
        i18n: {
          locales: ["en", "fr"],
          outputs: [{ path: "src/web", exclude: ["api"] }],
          extraSources: [{ directory: "kit/messages", namespace: "emails" }],
        },
      })
    ).toEqual([])
    expect(
      validateConfig({ ...VALID, prisma: { runtimePatch: { markers: [] } } })
    ).toEqual([
      "/prisma/runtimePatch/markers : au moins 1 élément(s) attendu(s)",
    ])
    expect(
      validateConfig({ ...VALID, i18n: { locales: ["en"], outputs: [] } })
    ).toEqual(["/i18n/outputs : au moins 1 élément(s) attendu(s)"])
    expect(validateConfig({ ...VALID, i18n: { locales: ["en"] } })).toEqual([
      "/i18n : propriété requise « outputs » absente",
    ])
  })

  test("validates envAliases names and sources", () => {
    expect(
      validateConfig({
        ...VALID,
        envAliases: { VITE_TURNSTILE_SITE_KEY: "TURNSTILE_SITE_KEY" },
      })
    ).toEqual([])
    expect(
      validateConfig({
        ...VALID,
        envAliases: { VITE_TURNSTILE_SITE_KEY: "turnstile" },
      })
    ).toHaveLength(1)
  })

  test("refuses an unknown or circular dependsOn", () => {
    expect(
      validateConfig({
        ...VALID,
        apps: { web: { path: "w", dependsOn: ["api"] } },
      })
    ).toEqual(["/apps/web/dependsOn : app inconnue « api »"])
    expect(
      validateConfig({
        ...VALID,
        apps: {
          a: { path: "a", dependsOn: ["b"] },
          b: { path: "b", dependsOn: ["a"] },
        },
      })
    ).toEqual(["/apps : dépendance circulaire a → b → a"])
  })

  test("requires an Infisical project id and refuses unknown keys", () => {
    expect(validateConfig({ ...VALID, infisical: {} })).toEqual([
      "/infisical : propriété requise « projectId » absente",
    ])
    expect(
      validateConfig({ ...VALID, infisical: { projectId: "gio" } })
    ).toEqual([
      expect.stringContaining("/infisical/projectId : « gio » ne respecte pas"),
    ])
    expect(validateConfig({ ...VALID, vault: {} })).toEqual([
      "/vault : propriété inconnue",
    ])
  })

  test("reports invalid JSON", () => {
    expect(() => parseConfig("{ nope", "rc.config.json")).toThrow(
      "n'est pas un JSON valide"
    )
  })
})

describe("deployOrder", () => {
  test("deploys dependencies first", () => {
    const apps = {
      app: { path: "a", dependsOn: ["api"] },
      api: { path: "b", dependsOn: ["mail", "realtime"] },
      mail: { path: "c", dependsOn: ["realtime"] },
      realtime: { path: "d" },
      site: { path: "e" },
    }

    expect(deployOrder(apps, Object.keys(apps))).toEqual([
      "realtime",
      "mail",
      "api",
      "app",
      "site",
    ])
  })
})

describe("infisicalEnvironment", () => {
  test("maps dev to dev, production to prod, and any other key to itself", () => {
    expect(infisicalEnvironment(VALID, "dev", {})).toBe("dev")
    expect(infisicalEnvironment(VALID, "production", {})).toBe("prod")
    expect(infisicalEnvironment(VALID, "staging", {})).toBe("staging")
    expect(infisicalEnvironment(VALID, "atlas-tours", {})).toBe("atlas-tours")
  })

  test("reads the mapping of rc.config.json before the defaults", () => {
    const mapped: RcConfig = {
      ...VALID,
      infisical: {
        projectId: VALID.infisical.projectId,
        environments: {
          production: "contoso-live",
          "atlas-tours": "tours-prod",
        },
      },
    }

    expect(infisicalEnvironment(mapped, "production", {})).toBe("contoso-live")
    expect(infisicalEnvironment(mapped, "atlas-tours", {})).toBe("tours-prod")
    expect(infisicalEnvironment(mapped, "dev", {})).toBe("dev")
  })

  test("lets INFISICAL_ENV_<ENV> win over the mapping", () => {
    expect(
      infisicalEnvironment(VALID, "production", {
        INFISICAL_ENV_PRODUCTION: "prod-perso",
      })
    ).toBe("prod-perso")
    expect(
      infisicalEnvironment(VALID, "atlas-tours", {
        INFISICAL_ENV_ATLAS_TOURS: "tours-perso",
      })
    ).toBe("tours-perso")
  })
})

describe("infisicalTarget", () => {
  test("pairs the project id of rc.config.json with the mapped environment", () => {
    expect(infisicalTarget(VALID, "production", {})).toEqual({
      projectId: "11111111-1111-4111-8111-111111111111",
      environment: "prod",
    })
  })

  test("lets INFISICAL_PROJECT_ID win over rc.config.json", () => {
    expect(
      infisicalTarget(VALID, "dev", {
        INFISICAL_PROJECT_ID: "33333333-3333-4333-8333-333333333333",
      })
    ).toEqual({
      projectId: "33333333-3333-4333-8333-333333333333",
      environment: "dev",
    })
  })
})
