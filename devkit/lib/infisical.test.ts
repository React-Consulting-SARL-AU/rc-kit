import { afterAll, describe, expect, test } from "bun:test"

import {
  MACHINE_IDENTITY_KEYS,
  type SecretsResult,
  TOKEN_FILE,
  hasLoginSession,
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

const IDENTITY = {
  INFISICAL_UNIVERSAL_AUTH_CLIENT_ID: "fake-client-id",
  INFISICAL_UNIVERSAL_AUTH_CLIENT_SECRET: "fake-client-secret",
}

function sessionHome(): string {
  return writeTree(tempDir(), {
    ".infisical/infisical-config.json": {
      loggedInUserEmail: "dev@example.com",
    },
  })
}

const PROFILE = {
  name: "dev@example.com--example-org",
  email: "dev@example.com",
  domain: "https://app.infisical.com/api",
  organizationId: "fake-org-id",
}

function profileHome(config: object): string {
  return writeTree(tempDir(), {
    ".infisical/infisical-config.json": {
      loggedInUserEmail: "",
      lastIdentifiedEmail: PROFILE.email,
      profiles: [PROFILE],
      ...config,
    },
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
    const result = readProjectSecrets(TARGET, root, { runner, env: {} })
    const exportCall = calls.find((call) => call.command[1] === "export")

    expect(result.ok).toBe(true)
    expect(exportCall?.options.env).toEqual({
      INFISICAL_TOKEN: "fake-project-token",
    })
    expect(exportCall?.command.join(" ")).not.toContain("fake-project-token")
  })

  test("keeps the login session without a token file", () => {
    const { runner, calls } = untrackedRunner()
    const result = readProjectSecrets(TARGET, tempDir(), {
      runner,
      env: {},
      home: sessionHome(),
    })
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
    const result = readProjectSecrets(TARGET, root, { runner, env: {} })
    const reason = result.ok ? "" : result.reason

    expect(reason).toContain(`jeton de ${TOKEN_FILE} refusé`)
    expect(reason).not.toContain("infisical login")
    expect(reason).not.toContain("fake-project-token")
  })

  test("reads nothing when the token file is tracked", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token" })
    const { runner, calls } = fakeRunner(() => ({ exitCode: 0 }))
    const result = readProjectSecrets(TARGET, root, { runner, env: {} })

    expect(result.ok).toBe(false)
    expect(calls.some((call) => call.command[1] === "export")).toBe(false)
  })
})

function identityRunner(
  respond: {
    login?: Partial<RunResult>
    exportFor?: (token: string | undefined) => Partial<RunResult>
  } = {}
) {
  return fakeRunner((command, options) => {
    if (command[0] === "git") {
      return { exitCode: 1 }
    }

    if (command[1] === "--version") {
      return { stdout: "0.45.4" }
    }

    if (command[1] === "login") {
      return { stdout: "fake-identity-token\n", ...respond.login }
    }

    if (command[1] === "export") {
      return (
        respond.exportFor?.(options.env?.INFISICAL_TOKEN) ?? { stdout: EXPORT }
      )
    }

    return { exitCode: 1 }
  })
}

describe("readProjectSecrets with a machine identity", () => {
  test("logs in by universal auth and exports with its token", () => {
    const { runner, calls } = identityRunner()
    const result = readProjectSecrets(TARGET, tempDir(), {
      runner,
      env: IDENTITY,
    })
    const login = calls.find((call) => call.command[1] === "login")
    const exportCall = calls.find((call) => call.command[1] === "export")

    expect(result.ok).toBe(true)
    expect(login?.command).toEqual([
      "infisical",
      "login",
      "--method=universal-auth",
      "--silent",
      "--plain",
    ])
    expect(login?.options.env).toEqual(IDENTITY)
    expect(login?.options.timeoutMs).toBeGreaterThan(0)
    expect(exportCall?.options.env).toEqual({
      INFISICAL_TOKEN: "fake-identity-token",
    })
    expect(calls.map((call) => call.command.join(" ")).join("\n")).not.toMatch(
      /fake-(client|identity)/
    )
  })

  test("keeps a working token file without logging in", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-project-token" })
    const { runner, calls } = identityRunner()
    const result = readProjectSecrets(TARGET, root, { runner, env: IDENTITY })

    expect(result.ok).toBe(true)
    expect(calls.some((call) => call.command[1] === "login")).toBe(false)
  })

  test("falls back on the identity when the token file is refused", () => {
    const root = writeTree(tempDir(), { [TOKEN_FILE]: "fake-expired-token" })
    const { runner, calls } = identityRunner({
      exportFor: (token) =>
        token === "fake-expired-token"
          ? { exitCode: 1, stderr: "401" }
          : { stdout: EXPORT },
    })
    const result = readProjectSecrets(TARGET, root, { runner, env: IDENTITY })
    const tokens = calls
      .filter((call) => call.command[1] === "export")
      .map((call) => call.options.env?.INFISICAL_TOKEN)

    expect(result.ok).toBe(true)
    expect(tokens).toEqual(["fake-expired-token", "fake-identity-token"])
  })

  test("blames the identity when Infisical refuses it, without echoing it", () => {
    const { runner, calls } = identityRunner({
      login: { exitCode: 1, stdout: "", stderr: "invalid credentials" },
    })
    const reason = reasonOf(
      readProjectSecrets(TARGET, tempDir(), { runner, env: IDENTITY })
    )

    expect(reason).toContain("identité machine")
    expect(reason).toContain("invalid credentials")
    expect(reason).not.toContain("fake-client")
    expect(calls.some((call) => call.command[1] === "export")).toBe(false)
  })

  test("ignores a half-set identity", () => {
    const { runner, calls } = identityRunner()

    readProjectSecrets(TARGET, tempDir(), {
      runner,
      env: { [MACHINE_IDENTITY_KEYS[0]]: "fake-client-id" },
      home: sessionHome(),
    })

    expect(calls.some((call) => call.command[1] === "login")).toBe(false)
  })
})

describe("readProjectSecrets without any credential", () => {
  test("never runs the export, which would wait for a browser login", () => {
    const { runner, calls } = untrackedRunner()
    const reason = reasonOf(
      readProjectSecrets(TARGET, tempDir(), {
        runner,
        env: {},
        home: tempDir(),
      })
    )

    expect(reason).toContain("aucun accès à Infisical")
    expect(reason).toContain("INFISICAL_UNIVERSAL_AUTH_CLIENT_ID")
    expect(calls.some((call) => call.command[1] === "export")).toBe(false)
  })

  test("tells to install the CLI before anything else", () => {
    const { runner } = fakeRunner((command) =>
      command[0] === "git" ? { exitCode: 1 } : { exitCode: 127 }
    )

    expect(
      reasonOf(readProjectSecrets(TARGET, tempDir(), { runner, env: IDENTITY }))
    ).toContain("brew install infisical/get-cli/infisical")
  })

  test("gives up on an export that never answers", () => {
    const { runner } = infisicalRunner({ exitCode: 1, timedOut: true })
    const reason = reasonOf(
      readProjectSecrets(TARGET, tempDir(), {
        runner,
        env: {},
        home: sessionHome(),
      })
    )

    expect(reason).toContain("n'a pas répondu")
  })
})

describe("hasLoginSession", () => {
  test("needs a logged-in user in the CLI config", () => {
    expect(hasLoginSession(tempDir())).toBe(false)
    expect(hasLoginSession(sessionHome())).toBe(true)
    expect(
      hasLoginSession(
        writeTree(tempDir(), {
          ".infisical/infisical-config.json": { loggedInUserEmail: "" },
        })
      )
    ).toBe(false)
  })

  test("accepts the active profile of CLI 0.45", () => {
    expect(hasLoginSession(profileHome({ activeProfile: PROFILE.name }))).toBe(
      true
    )
  })

  test("refuses an active profile missing from the profiles", () => {
    expect(
      hasLoginSession(profileHome({ activeProfile: "other@example.com--org" }))
    ).toBe(false)
    expect(
      hasLoginSession(
        profileHome({
          activeProfile: PROFILE.name,
          profiles: [{ ...PROFILE, email: "" }],
        })
      )
    ).toBe(false)
  })

  test("refuses an empty config", () => {
    expect(
      hasLoginSession(
        writeTree(tempDir(), { ".infisical/infisical-config.json": {} })
      )
    ).toBe(false)
  })
})
