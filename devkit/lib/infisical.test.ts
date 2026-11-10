import { afterAll, describe, expect, test } from "bun:test"

import {
  type SecretsResult,
  TOKEN_FILE,
  parseSecrets,
  readProjectSecrets,
  readProjectToken,
  readSecrets,
} from "./infisical"
import { cleanupTempDirs, fakeRunner, tempDir, writeTree } from "./test-utils"
import type { RunResult } from "./process"

const TARGET = {
  projectId: "22222222-2222-4222-8222-222222222222",
  environment: "prod",
}

const EXPORT = JSON.stringify([
  { key: "BETTER_AUTH_SECRET", value: "fake-auth-secret" },
  { key: "TURNSTILE_SECRET_KEY", value: "fake-turnstile-secret" },
  { key: "WHATSAPP_ACCESS_TOKEN", value: "" },
  { key: "not a key", value: "ignored" },
  { key: "MULTILINE", value: "a\nb" },
])

function infisicalRunner(exportResult: Partial<RunResult> = {}) {
  return fakeRunner((command) => {
    if (command[1] === "--version") {
      return { stdout: "0.45.4" }
    }

    if (command[1] === "export") {
      return { stdout: EXPORT, ...exportResult }
    }

    return { exitCode: 1 }
  })
}

function reasonOf(result: SecretsResult): string {
  return result.ok ? "" : result.reason
}

describe("parseSecrets", () => {
  test("keeps one value per UPPER_SNAKE key, empty values meaning unset", () => {
    expect(parseSecrets(EXPORT)).toEqual({
      BETTER_AUTH_SECRET: "fake-auth-secret",
      TURNSTILE_SECRET_KEY: "fake-turnstile-secret",
      MULTILINE: "a\nb",
    })
  })
})

describe("readSecrets", () => {
  test("exports the project's environment as JSON, without prompting", () => {
    const { runner, calls } = infisicalRunner()
    const result = readSecrets(TARGET, runner)

    expect(result.ok).toBe(true)
    expect(calls[1]?.command).toEqual([
      "infisical",
      "export",
      "--projectId",
      "22222222-2222-4222-8222-222222222222",
      "--env",
      "prod",
      "--format",
      "json",
      "--silent",
    ])
    expect(calls[1]?.options.input).toBe("")
  })

  test("tells how to install the CLI when it is missing", () => {
    const { runner } = fakeRunner(() => ({ exitCode: 127 }))

    expect(reasonOf(readSecrets(TARGET, runner))).toContain(
      "brew install infisical/get-cli/infisical"
    )
  })

  test("tells to log in when the export is refused, without throwing", () => {
    const { runner } = infisicalRunner({
      exitCode: 1,
      stderr: "not logged in",
    })
    const reason = reasonOf(readSecrets(TARGET, runner))

    expect(reason).toContain("infisical login")
    expect(reason).toContain("not logged in")
  })

  test("reports an unreadable export instead of throwing", () => {
    const { runner } = infisicalRunner({ stdout: "not json" })

    expect(reasonOf(readSecrets(TARGET, runner))).toContain("réponse illisible")
  })
})

afterAll(cleanupTempDirs)

function untrackedRunner() {
  return fakeRunner((command) => {
    if (command[0] === "git") {
      return { exitCode: 1 }
    }

    if (command[1] === "--version") {
      return { stdout: "0.45.4" }
    }

    if (command[1] === "export") {
      return { stdout: EXPORT }
    }

    return { exitCode: 1 }
  })
}

describe("readProjectToken", () => {
  test("finds nothing without a token file", () => {
    const { runner, calls } = untrackedRunner()

    expect(readProjectToken(tempDir(), runner)).toEqual({ ok: true })
    expect(calls).toHaveLength(0)
  })

  test("reads the token without surrounding whitespace", () => {
    const root = writeTree(tempDir(), {
      [TOKEN_FILE]: "  fake-project-token\r\n",
    })
    const { runner } = untrackedRunner()

    expect(readProjectToken(root, runner)).toEqual({
      ok: true,
      token: "fake-project-token",
    })
  })

  test("refuses a token file tracked by git, without echoing it", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token" })
    const { runner } = fakeRunner(() => ({ exitCode: 0 }))
    const result = readProjectToken(root, runner)

    expect(result.ok).toBe(false)
    expect(result.ok ? "" : result.reason).toContain("suivi par git")
    expect(result.ok ? "" : result.reason).not.toContain("fake-project-token")
  })

  test("refuses an empty token file", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "\n" })
    const { runner } = untrackedRunner()
    const result = readProjectToken(root, runner)

    expect(result.ok ? "" : result.reason).toContain("est vide")
  })
})

describe("readProjectSecrets", () => {
  test("hands the project token to the CLI through INFISICAL_TOKEN", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token\n" })
    const { runner, calls } = untrackedRunner()
    const result = readProjectSecrets(TARGET, root, runner)
    const exportCall = calls.find((call) => call.command[1] === "export")

    expect(result.ok).toBe(true)
    expect(exportCall?.options.env).toEqual({
      INFISICAL_TOKEN: "fake-project-token",
    })
    expect(exportCall?.command.join(" ")).not.toContain("fake-project-token")
  })

  test("keeps the login session without a token file", () => {
    const { runner, calls } = untrackedRunner()
    const result = readProjectSecrets(TARGET, tempDir(), runner)
    const exportCall = calls.find((call) => call.command[1] === "export")

    expect(result.ok).toBe(true)
    expect(exportCall?.options.env).toBeUndefined()
  })

  test("blames the token file, not the session, when the token is refused", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token" })
    const { runner } = fakeRunner((command) => {
      if (command[0] === "git") {
        return { exitCode: 1 }
      }

      return command[1] === "export" ? { exitCode: 1, stderr: "401" } : {}
    })
    const result = readProjectSecrets(TARGET, root, runner)
    const reason = result.ok ? "" : result.reason

    expect(reason).toContain(`jeton de ${TOKEN_FILE} refusé`)
    expect(reason).not.toContain("infisical login")
    expect(reason).not.toContain("fake-project-token")
  })

  test("reads nothing when the token file is tracked", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token" })
    const { runner, calls } = fakeRunner(() => ({ exitCode: 0 }))
    const result = readProjectSecrets(TARGET, root, runner)

    expect(result.ok).toBe(false)
    expect(calls.some((call) => call.command[1] === "export")).toBe(false)
  })
})
