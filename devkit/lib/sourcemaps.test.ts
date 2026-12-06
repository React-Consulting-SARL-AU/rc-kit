import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"

import {
  planSourcemaps,
  removeSourceMaps,
  sentryCliCommands,
} from "./sourcemaps"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const SENTRY = { org: "acme", projects: { admin: "gfa-admin" } }

describe("planSourcemaps", () => {
  test("uploads under the build commit when a token is set", () => {
    const plan = planSourcemaps({
      sentry: SENTRY,
      app: "admin",
      release: "abc123",
      env: { SENTRY_AUTH_TOKEN: "x" },
    })

    expect(plan).toEqual({
      action: "upload",
      project: "gfa-admin",
      release: "abc123",
      url: "https://de.sentry.io/",
    })
    expect(
      plan.action === "upload" && sentryCliCommands(plan, "acme", ["dist"])
    ).toEqual([
      ["sourcemaps", "inject", "dist"],
      [
        "sourcemaps",
        "upload",
        "--org",
        "acme",
        "--project",
        "gfa-admin",
        "--release",
        "abc123",
        "dist",
      ],
    ])
  })

  test("skips locally and fails in Workers Builds without a token", () => {
    const input = { sentry: SENTRY, app: "admin", release: "abc123" }

    expect(planSourcemaps({ ...input, env: {} }).action).toBe("skip")
    expect(planSourcemaps({ ...input, env: { WORKERS_CI: "1" } }).action).toBe(
      "fail"
    )
  })

  test("fails for an app without a Sentry project or without a release", () => {
    expect(
      planSourcemaps({ sentry: SENTRY, app: "web", release: "a", env: {} })
        .action
    ).toBe("fail")
    expect(
      planSourcemaps({
        sentry: SENTRY,
        app: "admin",
        release: null,
        env: { SENTRY_AUTH_TOKEN: "x" },
      }).action
    ).toBe("fail")
  })
})

describe("removeSourceMaps", () => {
  test("deletes every .map file below the directory", () => {
    const dir = writeTree(tempDir(), {
      "a.js": "",
      "a.js.map": "",
      "assets/b.js.map": "",
    })

    expect(removeSourceMaps(dir)).toBe(2)
    expect(existsSync(join(dir, "a.js"))).toBe(true)
    expect(existsSync(join(dir, "assets/b.js.map"))).toBe(false)
  })
})
