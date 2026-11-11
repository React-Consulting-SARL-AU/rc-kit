import { describe, expect, test } from "bun:test"

import { type DevConfig, type RcConfig, validateConfig } from "./config"
import {
  closureOf,
  defaultDevSelection,
  devCompanions,
  devLaunchPlan,
  devTargetNames,
  resolveDevSelection,
} from "./dev"

const DEV: DevConfig = {
  targets: {
    site: { path: "apps/site", label: "Vitrine" },
    app: {
      path: "apps/app",
      label: "Application",
      companions: ["api", "gateway"],
    },
    api: { path: "apps/api", label: "API", companions: ["realtime"] },
    realtime: { path: "apps/realtime", label: "Temps réel" },
    gateway: { path: "tools/gateway", label: "Passerelle" },
  },
  presets: {
    web: ["site", "app", "api", "realtime", "gateway"],
    core: ["app", "api", "realtime", "gateway"],
  },
  defaultPreset: "core",
  bootstrap: ["bun", "scripts/bootstrap.ts"],
}

const COMPANIONS = devCompanions(DEV)

function withDev(dev: DevConfig): RcConfig {
  return {
    project: "demo",
    prefix: "dmo",
    account: "react-consulting",
    apps: { api: { path: "apps/api" } },
    infisical: { projectId: "22222222-2222-4222-8222-222222222222" },
    dev,
  }
}

describe("dev selection", () => {
  test("resolves presets and target names, keeping the configured order", () => {
    expect(resolveDevSelection(DEV, ["api", "site"]).targets).toEqual([
      "site",
      "api",
    ])
    expect(resolveDevSelection(DEV, ["core"]).targets).toEqual([
      "app",
      "api",
      "realtime",
      "gateway",
    ])
  })

  test("reports the unknown tokens", () => {
    expect(resolveDevSelection(DEV, ["app", "nope"])).toEqual({
      targets: ["app"],
      unknown: ["nope"],
    })
  })

  test("starts the default preset outside a terminal, or every target without one", () => {
    expect(defaultDevSelection(DEV)).toEqual([
      "app",
      "api",
      "realtime",
      "gateway",
    ])
    expect(defaultDevSelection({ ...DEV, defaultPreset: undefined })).toEqual(
      devTargetNames(DEV)
    )
  })
})

describe("dev closure", () => {
  test("adds the companions transitively, in configured order", () => {
    expect(closureOf(devTargetNames(DEV), COMPANIONS, ["app"])).toEqual([
      "app",
      "api",
      "realtime",
      "gateway",
    ])
    expect(closureOf(devTargetNames(DEV), COMPANIONS, ["site"])).toEqual([
      "site",
    ])
  })

  test("survives a companion cycle", () => {
    const cyclic = { a: ["b"], b: ["a"] }

    expect(closureOf(["a", "b"], cyclic, ["a"])).toEqual(["a", "b"])
  })
})

describe("dev config validation", () => {
  test("accepts a coherent dev block", () => {
    expect(validateConfig(withDev(DEV))).toEqual([])
  })

  test("rejects unknown companions, preset members, default preset and name clashes", () => {
    const errors = validateConfig(
      withDev({
        targets: {
          app: { path: "apps/app", label: "App", companions: ["ghost"] },
        },
        presets: { app: ["app", "phantom"] },
        defaultPreset: "missing",
      })
    )

    expect(errors).toEqual([
      "/dev/targets/app/companions : cible inconnue « ghost »",
      "/dev/presets/app : même nom qu'une cible",
      "/dev/presets/app : cible inconnue « phantom »",
      "/dev/defaultPreset : préréglage inconnu « missing »",
    ])
  })

  test("rejects a target without a label", () => {
    const errors = validateConfig(
      withDev({
        targets: { app: { path: "apps/app" } },
      } as unknown as DevConfig)
    )

    expect(errors.length).toBeGreaterThan(0)
  })

  test("rejects an unknown host, a self host and a hosted host", () => {
    const errors = validateConfig(
      withDev({
        targets: {
          realtime: { path: "apps/realtime", label: "Temps réel" },
          jobs: { path: "apps/jobs", label: "Tâches", host: "realtime" },
          mail: { path: "apps/mail", label: "Courrier", host: "jobs" },
          ghost: { path: "apps/ghost", label: "Fantôme", host: "nowhere" },
          self: { path: "apps/self", label: "Soi", host: "self" },
        },
      })
    )

    expect(errors).toEqual([
      "/dev/targets/mail/host : « jobs » est elle-même hébergée",
      "/dev/targets/ghost/host : cible inconnue « nowhere »",
      "/dev/targets/self/host : une cible ne s'héberge pas elle-même",
    ])
  })
})

describe("hosted targets", () => {
  const HOSTED: DevConfig = {
    targets: {
      api: { path: "apps/api", label: "API", companions: ["realtime"] },
      realtime: { path: "apps/realtime", label: "Temps réel" },
      jobs: { path: "apps/jobs", label: "Tâches", host: "realtime" },
      mail: { path: "apps/mail", label: "Courrier", host: "realtime" },
    },
  }

  test("a hosted target brings its host into the closure", () => {
    expect(
      closureOf(devTargetNames(HOSTED), devCompanions(HOSTED), ["jobs"])
    ).toEqual(["realtime", "jobs"])
  })

  test("the host is launched and the hosted targets travel to it", () => {
    const closure = closureOf(devTargetNames(HOSTED), devCompanions(HOSTED), [
      "api",
      "jobs",
      "mail",
    ])

    expect(devLaunchPlan(HOSTED, closure)).toEqual({
      hosted: ["jobs", "mail"],
      launched: ["api", "realtime"],
    })
  })

  test("without hosted targets the host runs alone", () => {
    const closure = closureOf(devTargetNames(HOSTED), devCompanions(HOSTED), [
      "api",
    ])

    expect(devLaunchPlan(HOSTED, closure)).toEqual({
      hosted: [],
      launched: ["api", "realtime"],
    })
  })
})
