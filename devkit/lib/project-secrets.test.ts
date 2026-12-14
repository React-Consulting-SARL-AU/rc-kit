import { afterAll, afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"

import {
  clearProjectSecretsCache,
  projectSecret,
  projectSecrets,
} from "./project-secrets"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"

afterAll(cleanupTempDirs)
afterEach(clearProjectSecretsCache)

const PROJECT_ID = "22222222-2222-4222-8222-222222222222"

const IDENTITY = {
  INFISICAL_UNIVERSAL_AUTH_CLIENT_ID: "fake-client-id",
  INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET: "fake-client-secret",
}

function project(envAliases?: Record<string, string>): string {
  return writeTree(tempDir(), {
    "rc.config.json": {
      project: "fabrikam-motors",
      prefix: "adv",
      account: "contoso",
      apps: { admin: { path: "apps/admin" } },
      envAliases,
      infisical: { projectId: PROJECT_ID },
    },
    "apps/admin/package.json": "{}",
  })
}

function infisicalRunner(exportResult: { exitCode?: number } = {}) {
  return fakeRunner((command) => {
    if (command[0] === "git") {
      return { exitCode: 1 }
    }

    if (command[1] === "login") {
      return { stdout: "fake-identity-token" }
    }

    if (command[1] === "export") {
      return {
        stdout: JSON.stringify([{ key: "DATABASE_URL", value: "fake-url" }]),
        ...exportResult,
      }
    }

    return {}
  })
}

describe("projectSecrets", () => {
  test("finds the project from a sub-folder and maps production to prod", () => {
    const root = project()
    const { runner, calls } = infisicalRunner()
    const values = projectSecrets("production", {
      cwd: join(root, "apps/admin"),
      env: IDENTITY,
      runner,
    })
    const exportCall = calls.find((call) => call.command[1] === "export")

    expect(values).toEqual({ DATABASE_URL: "fake-url" })
    expect(exportCall?.command.slice(2, 6)).toEqual([
      "--projectId",
      PROJECT_ID,
      "--env",
      "prod",
    ])
  })

  test("reads Infisical once per environment", () => {
    const root = project()
    const { runner, calls } = infisicalRunner()

    projectSecret("DATABASE_URL", "dev", { cwd: root, env: IDENTITY, runner })
    projectSecret("OTHER", "dev", { cwd: root, env: IDENTITY, runner })

    expect(calls.filter((call) => call.command[1] === "export")).toHaveLength(1)
  })

  test("adds each alias of envAliases with its source value", () => {
    const { runner } = infisicalRunner()

    expect(
      projectSecrets("dev", {
        cwd: project({ PUBLIC_DATABASE_URL: "DATABASE_URL" }),
        env: IDENTITY,
        runner,
      })
    ).toEqual({ DATABASE_URL: "fake-url", PUBLIC_DATABASE_URL: "fake-url" })
  })

  test("returns undefined for a key Infisical does not hold", () => {
    const { runner } = infisicalRunner()

    expect(
      projectSecret("MISSING", "dev", { cwd: project(), env: IDENTITY, runner })
    ).toBeUndefined()
  })

  test("throws the reason when Infisical cannot be read", () => {
    const { runner } = infisicalRunner({ exitCode: 1 })

    expect(() =>
      projectSecrets("dev", { cwd: project(), env: IDENTITY, runner })
    ).toThrow("Infisical : impossible de lire")
  })
})
