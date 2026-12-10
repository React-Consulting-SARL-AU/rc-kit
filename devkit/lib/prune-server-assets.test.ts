import { afterAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"

import { pruneWorkerServerAssets } from "./prune-server-assets"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

function build(): string {
  return writeTree(tempDir(), {
    "dist/server/.dev.vars": "SECRET=value",
    "dist/server/assets/font.woff2": "font",
    "dist/server/assets/only-server.woff2": "font",
    "dist/server/assets/chunk.js": "export {}",
    "dist/client/assets/font.woff2": "font",
  })
}

describe("pruneWorkerServerAssets", () => {
  test("removes the dev vars and the fonts the client already serves", async () => {
    const cwd = build()

    expect(await pruneWorkerServerAssets({ cwd })).toEqual({
      devVarsRemoved: true,
      assetsRemoved: 1,
    })
    expect(existsSync(join(cwd, "dist/server/.dev.vars"))).toBe(false)
    expect(existsSync(join(cwd, "dist/server/assets/font.woff2"))).toBe(false)
    expect(existsSync(join(cwd, "dist/server/assets/only-server.woff2"))).toBe(
      true
    )
    expect(existsSync(join(cwd, "dist/server/assets/chunk.js"))).toBe(true)
  })

  test("keeps the dev vars on request", async () => {
    const cwd = build()

    expect(await pruneWorkerServerAssets({ cwd, keepDevVars: true })).toEqual({
      devVarsRemoved: false,
      assetsRemoved: 1,
    })
    expect(existsSync(join(cwd, "dist/server/.dev.vars"))).toBe(true)
  })

  test("does nothing without a build", async () => {
    expect(await pruneWorkerServerAssets({ cwd: tempDir() })).toEqual({
      devVarsRemoved: false,
      assetsRemoved: 0,
    })
  })
})
