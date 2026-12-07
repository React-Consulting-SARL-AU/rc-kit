import { afterAll, describe, expect, test } from "bun:test"
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import type { LoadedConfig } from "./config"
import { syncDevSecrets } from "./dev-secrets"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)

const PROJECT_ID = "22222222-2222-4222-8222-222222222222"

const EXPORT = JSON.stringify([
  { key: "TURNSTILE_SECRET_KEY", value: "fake-turnstile-secret" },
  { key: "PUBLIC_TURNSTILE_SITE_KEY", value: "fake-turnstile-site" },
  { key: "WHATSAPP_ACCESS_TOKEN", value: "" },
  { key: "not a key", value: "ignored" },
  { key: "MULTILINE", value: "a\nb" },
])

function infisicalRunner(secrets = EXPORT) {
  return fakeRunner((command) => {
    if (command[1] === "--version") {
      return { stdout: "0.45.4" }
    }

    if (command[1] === "export") {
      return { stdout: secrets }
    }

    return { exitCode: 1 }
  })
}

const SESSION_HOME = writeTree(tempDir(), {
  ".infisical/infisical-config.json": { loggedInUserEmail: "dev@example.com" },
})

function project(
  devEnvFiles: NonNullable<LoadedConfig["config"]["devEnvFiles"]>
): LoadedConfig {
  const root = writeTree(tempDir(), {
    "apps/admin/.dev.vars": "# local\nTURNSTILE_SECRET_KEY=old\nMINE=kept\n",
    "apps/web/package.json": "{}",
  })

  return {
    root,
    configPath: join(root, "rc.config.json"),
    config: {
      project: "fabrikam-motors",
      prefix: "adv",
      account: "contoso",
      apps: { admin: { path: "apps/admin" } },
      infisical: { projectId: PROJECT_ID },
      devEnvFiles,
    },
  }
}

describe("syncDevSecrets", () => {
  test("merges the dev environment into each file, filtered, and generates machine secrets", () => {
    const loaded = project([
      {
        path: "apps/admin/.dev.vars",
        exclude: ["PUBLIC_*"],
        generate: ["BETTER_AUTH_SECRET"],
      },
      { path: "apps/web/.env", include: ["PUBLIC_*"] },
      { path: "apps/missing/.env" },
    ])
    const lines: string[] = []
    const results = syncDevSecrets({
      loaded,
      runner: infisicalRunner().runner,
      env: {},
      home: SESSION_HOME,
      log: (line) => lines.push(line),
      generateSecret: () => "generated",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toBe(
      '# local\nTURNSTILE_SECRET_KEY="fake-turnstile-secret"\nMINE=kept\nBETTER_AUTH_SECRET="generated"\n'
    )
    expect(readFileSync(join(loaded.root, "apps/web/.env"), "utf8")).toBe(
      'PUBLIC_TURNSTILE_SITE_KEY="fake-turnstile-site"\n'
    )
    expect(
      results.map((result) => [result.path, result.synced, result.generated])
    ).toEqual([
      ["apps/admin/.dev.vars", 1, 1],
      ["apps/web/.env", 1, 0],
    ])
    expect(lines.join("\n")).toContain("MULTILINE ignorée")
    expect(lines.join("\n")).toContain("apps/missing/.env ignoré")
  })

  test("never regenerates a machine secret that already has a value", () => {
    const loaded = project([
      { path: "apps/admin/.dev.vars", generate: ["MINE"] },
    ])

    syncDevSecrets({
      loaded,
      runner: infisicalRunner().runner,
      env: {},
      home: SESSION_HOME,
      log: () => {},
      generateSecret: () => "new",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toContain("MINE=kept")
  })

  test("leaves the files alone without the Infisical CLI, but still generates", () => {
    const loaded = project([
      { path: "apps/admin/.dev.vars", generate: ["BETTER_AUTH_SECRET"] },
      { path: "apps/web/.env" },
    ])
    const lines: string[] = []

    syncDevSecrets({
      loaded,
      runner: fakeRunner(() => ({ exitCode: 127 })).runner,
      env: {},
      log: (line) => lines.push(line),
      generateSecret: () => "generated",
    })

    expect(
      readFileSync(join(loaded.root, "apps/admin/.dev.vars"), "utf8")
    ).toBe(
      '# local\nTURNSTILE_SECRET_KEY=old\nMINE=kept\nBETTER_AUTH_SECRET="generated"\n'
    )
    expect(() => readFileSync(join(loaded.root, "apps/web/.env"))).toThrow()
    expect(lines[0]).toContain("introuvable")
  })

  test("reads the dev environment, overridable per machine", () => {
    const loaded = project([{ path: "apps/admin/.dev.vars" }])
    const { runner, calls } = infisicalRunner()

    writeFileSync(join(loaded.root, "apps/admin/.dev.vars"), "")
    syncDevSecrets({
      loaded,
      runner,
      env: { INFISICAL_PROJECT_ID: "33333333-3333-4333-8333-333333333333" },
      home: SESSION_HOME,
      log: () => {},
    })

    expect(calls[1]?.command.slice(2, 6)).toEqual([
      "--projectId",
      "33333333-3333-4333-8333-333333333333",
      "--env",
      "dev",
    ])
  })
})
