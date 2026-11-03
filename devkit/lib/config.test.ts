import { describe, expect, test } from "bun:test"

import {
  defaultItemName,
  deployOrder,
  opTarget,
  parseConfig,
  type RcConfig,
  validateConfig,
} from "./config"

const VALID: RcConfig = {
  project: "contoso-immo",
  prefix: "gio",
  account: "react-consulting",
  apps: {
    admin: { path: "apps/admin" },
    web: { path: "apps/web", dependsOn: ["admin"] },
  },
  onePassword: {
    vault: "DEV - React Consulting",
    items: { dev: "contoso-immo", production: "contoso-immo-prod" },
  },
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

    expect(parseConfig(example, "rc.config.json").prefix).toBe("gio")
    expect(validateConfig(VALID)).toEqual([])
  })

  test("reports schema errors with their JSON pointer", () => {
    expect(
      validateConfig({
        ...VALID,
        prefix: "contoso",
        account: "acme",
        extra: true,
        apps: { admin: {} },
      })
    ).toEqual([
      "/prefix : « contoso » ne respecte pas ^[a-z]{3}$",
      '/account : valeur attendue parmi "react-consulting", "paperlessia"',
      "/apps/admin : propriété requise « path » absente",
      "/extra : propriété inconnue",
    ])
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

describe("opTarget", () => {
  test("reads the note of each environment from rc.config.json", () => {
    expect(opTarget(VALID, "dev", {})).toEqual({
      vault: "DEV - React Consulting",
      item: "contoso-immo",
    })
    expect(opTarget(VALID, "production", {})).toEqual({
      vault: "DEV - React Consulting",
      item: "contoso-immo-prod",
    })
  })

  test("lets OP_VAULT and OP_ITEM_<ENV> win", () => {
    expect(
      opTarget(VALID, "atlas-tours", {
        OP_VAULT: "Perso",
        OP_ITEM_ATLAS_TOURS: "atlas-note",
      })
    ).toEqual({ vault: "Perso", item: "atlas-note" })
    expect(opTarget(VALID, "dev", { OP_ITEM_DEV: "mine" }).item).toBe("mine")
  })

  test("falls back to <project>, <project>-prod and <project>-<env>", () => {
    const bare = { ...VALID, onePassword: undefined }

    expect(opTarget(bare, "staging", {})).toEqual({
      vault: "DEV - React Consulting",
      item: "contoso-immo-staging",
    })
    expect(defaultItemName("pupitre", "production")).toBe("pupitre-prod")
    expect(defaultItemName("pupitre", "dev")).toBe("pupitre")
  })
})
