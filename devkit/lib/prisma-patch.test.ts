import { afterAll, describe, expect, test } from "bun:test"

import { checkPrismaRuntimePatch } from "./prisma-patch"
import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

function project(runtime: string): string {
  return writeTree(tempDir(), {
    "packages/db/package.json": { name: "db" },
    "packages/db/node_modules/@prisma/client/package.json": {
      name: "@prisma/client",
    },
    "packages/db/node_modules/@prisma/client/runtime/wasm-compiler-edge.mjs":
      runtime,
  })
}

const PATCH = { markers: ["LazyGraphNodes", "globalThis.Buffer"] }

describe("checkPrismaRuntimePatch", () => {
  test("accepts a runtime that carries every marker", () => {
    const result = checkPrismaRuntimePatch(
      project("class LazyGraphNodes {} const b = globalThis.Buffer"),
      { runtimePatch: PATCH }
    )

    expect(result.ok).toBe(true)
  })

  test("names the missing marker and the hint", () => {
    const result = checkPrismaRuntimePatch(
      project("const b = globalThis.Buffer"),
      {
        runtimePatch: { ...PATCH, hint: "voir docs/deps.md" },
      }
    )

    expect(result.ok).toBe(false)
    expect(result.message).toContain("`LazyGraphNodes`")
    expect(result.message).not.toContain("`globalThis.Buffer`")
    expect(result.message).toContain("voir docs/deps.md")
  })

  test("asks for the markers when the config has none", () => {
    expect(() => checkPrismaRuntimePatch(project(""), {})).toThrow(
      "prisma.runtimePatch.markers"
    )
  })
})
