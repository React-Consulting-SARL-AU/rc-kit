import { describe, expect, test } from "bun:test"

import { type SecretsResult, parseSecrets, readSecrets } from "./infisical"
import { fakeRunner } from "./test-utils"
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
