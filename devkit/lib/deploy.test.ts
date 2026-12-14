import { afterAll, describe, expect, test } from "bun:test"
import { utimesSync } from "node:fs"
import { join } from "node:path"

import { assertBuiltFor, deployApp } from "./deploy"
import type { Runner } from "./process"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"
import type { Deployment } from "./wrangler"

afterAll(cleanupTempDirs)

const PRODUCTION: Deployment = {
  environment: "production",
  name: "adv-admin-prod",
  usesEnv: true,
  level: {},
}

const WRANGLER = `{
  // local
  "name": "gio-admin-local",
  "env": {
    "production": {
      "name": "gio-admin-prod",
      "d1_databases": [{ "binding": "DB", "database_name": "gio-d1-prod", "database_id": "4f0c2a7e-1111-2222-3333-444455556666" }],
    },
  },
}`

function viteApp(): string {
  return writeTree(tempDir(), {
    "wrangler.jsonc": WRANGLER,
    "package.json": { scripts: { build: "vp build" } },
  })
}

function buildWriting(
  dir: string,
  built: object,
  redirect = "../../dist/server/wrangler.json"
) {
  return fakeRunner((command) => {
    if (command.join(" ") === "bun run build") {
      writeTree(dir, {
        "dist/server/wrangler.json": built,
        ".wrangler/deploy/config.json": { configPath: redirect },
      })
    }

    return {}
  })
}

const quiet = { log: () => {} }

describe("assertBuiltFor", () => {
  test("refuses a build made for another Worker or environment", () => {
    expect(() =>
      assertBuiltFor({ name: "adv-admin-local" }, PRODUCTION)
    ).toThrow("Rien n'a été déployé")
    expect(() =>
      assertBuiltFor(
        { name: "adv-admin-prod", targetEnvironment: "staging" },
        PRODUCTION
      )
    ).toThrow("staging")
    expect(() =>
      assertBuiltFor(
        { name: "adv-admin-prod", targetEnvironment: "production" },
        PRODUCTION
      )
    ).not.toThrow()
    expect(() =>
      assertBuiltFor({ name: "adv-admin-prod" }, PRODUCTION)
    ).not.toThrow()
  })
})

describe("deployApp", () => {
  test("builds with CLOUDFLARE_ENV, checks the built Worker, then deploys the build", () => {
    const dir = viteApp()
    const { runner, calls } = buildWriting(dir, {
      name: "gio-admin-prod",
      targetEnvironment: "production",
    })
    const outcome = deployApp({
      app: "admin",
      appDir: dir,
      environment: "production",
      dryRun: false,
      runner,
      ...quiet,
    })

    expect(outcome.mode).toBe("built")
    expect(
      calls.map((call) => [call.command.join(" "), call.options.env])
    ).toEqual([
      ["bun run build", { CLOUDFLARE_ENV: "production" }],
      ["bun x wrangler deploy", undefined],
    ])
  })

  test("never deploys a local build", () => {
    const dir = viteApp()
    const { runner, calls } = buildWriting(dir, { name: "gio-admin-local" })

    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: false,
        runner,
        ...quiet,
      })
    ).toThrow("gio-admin-local")
    expect(calls).toHaveLength(1)
  })

  test("never deploys a stale build output", () => {
    const dir = viteApp()

    writeTree(dir, { "dist/server/wrangler.json": { name: "gio-admin-prod" } })
    utimesSync(
      join(dir, "dist/server/wrangler.json"),
      new Date(2020, 0, 1),
      new Date(2020, 0, 1)
    )

    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: false,
        runner: fakeRunner(() => ({})).runner,
        ...quiet,
      })
    ).toThrow("build précédent")
  })

  test("refuses a deploy redirect that points elsewhere", () => {
    const dir = viteApp()
    const { runner } = buildWriting(
      dir,
      { name: "gio-admin-prod" },
      "../../wrangler.jsonc"
    )

    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: false,
        runner,
        ...quiet,
      })
    ).toThrow("ne pointe pas")
  })

  test("deploys a plain Worker from its wrangler.jsonc with --env", () => {
    const dir = writeTree(tempDir(), { "wrangler.jsonc": WRANGLER })
    const { runner, calls } = fakeRunner(() => ({}))
    const outcome = deployApp({
      app: "admin",
      appDir: dir,
      environment: "production",
      dryRun: true,
      runner,
      ...quiet,
    })

    expect(outcome.mode).toBe("source")
    expect(calls.map((call) => call.command)).toEqual([
      [
        "bun",
        "x",
        "wrangler",
        "deploy",
        "--config",
        join(dir, "wrangler.jsonc"),
        "--env",
        "production",
        "--dry-run",
      ],
    ])
  })

  test("gives wrangler deploy the shared Cloudflare credentials, not the build", () => {
    const dir = writeTree(tempDir(), {
      "wrangler.jsonc":
        '{ "account_id": "account-1", "env": { "production": { "name": "gio-admin-prod" } } }',
      "package.json": { scripts: { build: "vp build" } },
    })
    const { runner, calls } = fakeRunner(() => ({}))
    const accounts: (string | undefined)[] = []

    deployApp({
      app: "admin",
      appDir: dir,
      environment: "production",
      dryRun: true,
      runner,
      auth: (accountId) => {
        accounts.push(accountId)

        return { CLOUDFLARE_API_TOKEN: "shared" }
      },
      ...quiet,
    })

    expect(accounts).toEqual(["account-1"])
    expect(calls.map((call) => call.options.env)).toEqual([
      { CLOUDFLARE_ENV: "production" },
      { CLOUDFLARE_API_TOKEN: "shared" },
    ])
  })

  test("deploys the top level of a config without env, without CLOUDFLARE_ENV", () => {
    const dir = writeTree(tempDir(), {
      "wrangler.jsonc": '{ "name": "adv-web-prod" }',
      "package.json": { scripts: { build: "astro build" } },
    })
    const { runner, calls } = fakeRunner(() => ({}))

    deployApp({
      app: "web",
      appDir: dir,
      environment: "production",
      dryRun: false,
      runner,
      ...quiet,
    })

    expect(
      calls.map((call) => [call.command.join(" "), call.options.env])
    ).toEqual([
      ["bun run build", undefined],
      [
        `bun x wrangler deploy --config ${join(dir, "wrangler.jsonc")}`,
        undefined,
      ],
    ])
  })

  test("refuses placeholder ids unless it is a dry run, and unknown environments", () => {
    const dir = writeTree(tempDir(), {
      "wrangler.jsonc": WRANGLER.replace(
        "4f0c2a7e-1111-2222-3333-444455556666",
        "00000000-0000-0000-0000-000000000000"
      ),
    })
    const runner: Runner = fakeRunner(() => ({})).runner

    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: false,
        runner,
        ...quiet,
      })
    ).toThrow("factices")
    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: true,
        runner,
        ...quiet,
      })
    ).not.toThrow()
    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "staging",
        dryRun: true,
        runner,
        ...quiet,
      })
    ).toThrow("pas d'environnement « staging » (environnements : production)")
  })

  test("stops when the build fails", () => {
    const dir = viteApp()
    const { runner, calls } = fakeRunner(() => ({ exitCode: 1 }))

    expect(() =>
      deployApp({
        app: "admin",
        appDir: dir,
        environment: "production",
        dryRun: false,
        runner,
        ...quiet,
      })
    ).toThrow("bun run build")
    expect(calls).toHaveLength(1)
  })
})
