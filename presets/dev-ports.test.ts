import { describe, expect, test } from "bun:test"
import {
  devPortsOf,
  originOf,
  portOf,
  portRangeOf,
  processDevEnv,
  pupitreEnvOf,
  pupitrePublicHosts,
  pupitreRouteOrigin,
  pupitreRoutePort,
} from "./dev-ports.js"

const WORKERS_LAYOUT = {
  servers: [
    "site",
    "appGateway",
    "app",
    "api",
    "realtime",
    "jobs",
    "mail",
    "pos",
  ],
  routes: { site: "site", appGateway: "app", pos: "pos" },
  defaults: 3000,
} as const

const SHARED_GATEWAY_LAYOUT = {
  servers: ["siteGateway", "appGateway", "site", "app", "api"],
  routes: { appGateway: { label: "app", whenMissing: "main" } },
  defaults: 3000,
} as const

const DUO_LAYOUT = {
  servers: ["web", "admin"],
  routes: { web: "web", admin: "admin" },
  defaults: { web: 4321, admin: 3000 },
} as const

describe("devPortsOf", () => {
  test("off Pupitre, a base port gives consecutive ports", () => {
    expect(devPortsOf(WORKERS_LAYOUT, {})).toEqual({
      site: 3000,
      appGateway: 3001,
      app: 3002,
      api: 3003,
      realtime: 3004,
      jobs: 3005,
      mail: 3006,
      pos: 3007,
    })
  })

  test("off Pupitre, explicit defaults are kept as they are", () => {
    expect(devPortsOf(DUO_LAYOUT, {})).toEqual({ web: 4321, admin: 3000 })
  })

  test("on Pupitre, routes take their port and the others the free ports of the range", () => {
    const ports = devPortsOf(WORKERS_LAYOUT, {
      PUPITRE_PORT: "3210",
      PUPITRE_PORT_RANGE: "3210-3219",
      PUPITRE_ROUTE_SITE_PORT: "3210",
      PUPITRE_ROUTE_APP_PORT: "3211",
      PUPITRE_ROUTE_POS_PORT: "3217",
    })

    expect(ports).toEqual({
      site: 3210,
      appGateway: 3211,
      app: 3212,
      api: 3213,
      realtime: 3214,
      jobs: 3215,
      mail: 3216,
      pos: 3217,
    })
  })

  test("the first server takes the main port when it has no route", () => {
    const ports = devPortsOf(DUO_LAYOUT, {
      PUPITRE_PORT: "3300",
      PUPITRE_PORT_RANGE: "3300-3309",
    })

    expect(ports).toEqual({ web: 3300, admin: 3301 })
  })

  test("a route missing with whenMissing main shares the main port", () => {
    expect(devPortsOf(SHARED_GATEWAY_LAYOUT, {})).toEqual({
      siteGateway: 3000,
      appGateway: 3000,
      site: 3001,
      app: 3002,
      api: 3003,
    })

    expect(
      devPortsOf(SHARED_GATEWAY_LAYOUT, {
        PUPITRE_PORT: "3100",
        PUPITRE_PORT_RANGE: "3100-3119",
        PUPITRE_ROUTE_APP_PORT: "3101",
      })
    ).toEqual({
      siteGateway: 3100,
      appGateway: 3101,
      site: 3102,
      app: 3103,
      api: 3104,
    })
  })

  test("without a range, ports follow the main port", () => {
    expect(devPortsOf(DUO_LAYOUT, { PUPITRE_PORT: "3400" })).toEqual({
      web: 3400,
      admin: 3401,
    })
  })

  test("a range too small names the span to ask for", () => {
    expect(() =>
      devPortsOf(WORKERS_LAYOUT, {
        PUPITRE_PORT: "3200",
        PUPITRE_PORT_RANGE: "3200-3203",
      })
    ).toThrow("Élargis la plage à 8 ports")
  })

  test("a range given alone starts at its first port", () => {
    expect(devPortsOf(DUO_LAYOUT, { PUPITRE_PORT_RANGE: "3500-3509" })).toEqual(
      { web: 3500, admin: 3501 }
    )
  })

  test("a malformed range is refused", () => {
    expect(() =>
      devPortsOf(DUO_LAYOUT, { PUPITRE_PORT_RANGE: "3500" })
    ).toThrow("<premier>-<dernier>")
  })

  test("an invalid main port means off Pupitre", () => {
    expect(devPortsOf(DUO_LAYOUT, { PUPITRE_PORT: "80" })).toEqual({
      web: 4321,
      admin: 3000,
    })
  })
})

describe("Pupitre variables", () => {
  test("ports and origins are validated", () => {
    expect(portOf("3000")).toBe(3000)
    expect(portOf("80")).toBeUndefined()
    expect(portOf("abc")).toBeUndefined()
    expect(originOf("https://a.example.dev/path")).toBe("https://a.example.dev")
    expect(originOf("nope")).toBeUndefined()
    expect(portRangeOf("3000-3002")).toEqual([3000, 3001, 3002])
    expect(portRangeOf("3000")).toBeUndefined()
  })

  test("route labels become variable names", () => {
    const env = {
      PUPITRE_ROUTE_APP_V2_PORT: "3105",
      PUPITRE_ROUTE_APP_V2_URL: "https://app-v2.example.dev/",
    }

    expect(pupitreRoutePort(env, "app-v2")).toBe(3105)
    expect(pupitreRouteOrigin(env, "app-v2")).toBe("https://app-v2.example.dev")
  })

  test("only PUPITRE_ variables are injected", () => {
    expect(
      pupitreEnvOf({ PUPITRE_PORT: "3000", PUPITRE_URL: "", SECRET: "x" })
    ).toEqual({ PUPITRE_PORT: "3000" })
  })

  test("public hosts leave the local ones out", () => {
    expect(
      pupitrePublicHosts({
        PUPITRE_URL: "https://site.example.dev",
        PUPITRE_LOCAL_URL: "http://127.0.0.1:3000",
        PUPITRE_ROUTE_APP_URL: "https://app.example.dev",
        PUPITRE_ROUTE_WEB_URL: "http://site.localhost:3000",
      })
    ).toEqual(["app.example.dev", "site.example.dev"])
  })

  test("an injected environment comes before process.env", () => {
    expect(processDevEnv({ PUPITRE_PORT: "1" })).toEqual({ PUPITRE_PORT: "1" })
    expect(processDevEnv({})).toBe(process.env)
  })
})
