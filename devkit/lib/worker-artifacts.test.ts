import { afterAll, describe, expect, test } from "bun:test"
import path from "node:path"

import { cleanupTempDirs, tempDir, writeTree } from "./test-utils"
import {
  artifactErrors,
  collectSensitiveValues,
  scanArtifacts,
  WORKER_ENTRY_BUDGET,
  workerModules,
  workerOutputDirs,
} from "./worker-artifacts"

afterAll(cleanupTempDirs)

describe("collectSensitiveValues", () => {
  test("reads sensitive keys from the environment and env files, ignoring public ones", () => {
    const cwd = writeTree(tempDir(), {
      ".env.local":
        "R2_SECRET_ACCESS_KEY=from-file-secret\nPUBLIC_TOKEN=public-value-1\n",
    })

    const values = collectSensitiveValues(cwd, {
      BETTER_AUTH_SECRET: "from-env-secret",
      HARMLESS: "from-env-harmless",
      SHORT_TOKEN: "short",
      VITE_API_TOKEN: "vite-public-value",
    })

    expect([...values.keys()].toSorted()).toEqual([
      "BETTER_AUTH_SECRET",
      "R2_SECRET_ACCESS_KEY",
    ])
  })
})

describe("workerOutputDirs", () => {
  test("finds a Vite-style output folder through its wrangler.json", () => {
    const cwd = writeTree(tempDir(), {
      "dist/api/wrangler.json": { main: "index.js" },
      "dist/api/index.js": "export default {}",
    })

    expect(workerOutputDirs(cwd)).toEqual([
      {
        dir: path.join(cwd, "dist", "api"),
        entry: path.join(cwd, "dist", "api", "index.js"),
      },
    ])
  })

  test("finds a wrangler --outdir bundle through its default entry", () => {
    const cwd = writeTree(tempDir(), { "dist/worker.js": "export default {}" })

    expect(workerOutputDirs(cwd)).toEqual([
      {
        dir: path.join(cwd, "dist"),
        entry: path.join(cwd, "dist", "worker.js"),
      },
    ])
  })

  test("scans only the folders it is given", () => {
    const cwd = writeTree(tempDir(), {
      "dist/worker.js": "export default {}",
      "build/worker.js": "export default {}",
    })

    expect(workerOutputDirs(cwd, ["build"]).map(({ dir }) => dir)).toEqual([
      path.join(cwd, "build"),
    ])
  })
})

describe("scanArtifacts", () => {
  test("passes a clean bundle and reports its size", () => {
    const cwd = writeTree(tempDir(), { "dist/worker.js": "export default {}" })
    const scan = scanArtifacts(cwd, {})

    expect(artifactErrors(scan)).toEqual([])
    expect(scan.summaries).toHaveLength(1)
  })

  test("finds a secret value written into an artifact", () => {
    const cwd = writeTree(tempDir(), {
      "dist/worker.js": 'const key = "super-secret-value"',
    })
    const scan = scanArtifacts(cwd, { SESSION_SECRET: "super-secret-value" })

    expect(scan.findings).toEqual([
      { file: path.join(cwd, "dist", "worker.js"), key: "SESSION_SECRET" },
    ])
    expect(artifactErrors(scan)[0]).toContain("SESSION_SECRET")
  })

  test("refuses an entry over its budget", () => {
    const cwd = writeTree(tempDir(), {
      "dist/worker.js": "a".repeat(WORKER_ENTRY_BUDGET + 1),
    })

    expect(scanArtifacts(cwd, {}).sizeErrors).toHaveLength(1)
  })

  test("refuses a source map in the public client folder", () => {
    const cwd = writeTree(tempDir(), {
      "dist/client/assets/app.js.map": "{}",
      "dist/server/wrangler.json": { main: "index.js" },
      "dist/server/index.js": "export default {}",
    })

    expect(scanArtifacts(cwd, {}).sourceMapErrors).toHaveLength(1)
  })

  test("refuses a Worker module that references React without binding it", () => {
    const cwd = writeTree(tempDir(), {
      "dist/server/wrangler.json": { main: "index.js" },
      "dist/server/index.js":
        "export const view = () => React.createElement('a')",
    })

    expect(scanArtifacts(cwd, {}).reactErrors).toHaveLength(1)
  })
})

describe("workerModules", () => {
  test("lists the JavaScript modules of a folder, nested ones included", () => {
    const cwd = writeTree(tempDir(), {
      "dist/index.js": "",
      "dist/chunks/a.mjs": "",
      "dist/chunks/b.cjs": "",
      "dist/index.js.map": "",
    })

    expect(workerModules(path.join(cwd, "dist")).toSorted()).toEqual([
      path.join(cwd, "dist", "chunks", "a.mjs"),
      path.join(cwd, "dist", "chunks", "b.cjs"),
      path.join(cwd, "dist", "index.js"),
    ])
  })
})
